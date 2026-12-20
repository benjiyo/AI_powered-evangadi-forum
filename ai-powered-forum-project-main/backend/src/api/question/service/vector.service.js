import crypto from 'crypto';
import { GoogleGenAI } from '@google/genai';

const EMBEDDING_DIMS = 768;
const CACHE_MAX_ENTRIES = 1000;
const CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes

// LRU-like embedding cache: key -> { vector: Float32Array, expiresAt: number }
const embeddingCache = new Map();
const cacheStats = {
  hits: 0,
  misses: 0,
};

// In-memory vector index for fast repeated semantic searches
const questionVectorIndex = {
  vectors: null, // Map<questionId, Float32Array>
  lastLoadedAt: 0,
};

export const invalidateQuestionVectorIndex = () => {
  questionVectorIndex.vectors = null;
  questionVectorIndex.lastLoadedAt = 0;
};

export const getQuestionVectorIndex = () => questionVectorIndex;

export const getVectorCacheStats = () => ({
  embeddingCacheSize: embeddingCache.size,
  embeddingCacheHits: cacheStats.hits,
  embeddingCacheMisses: cacheStats.misses,
  questionIndexLoaded: Boolean(questionVectorIndex.vectors),
  questionIndexSize: questionVectorIndex.vectors?.size || 0,
});

/**
 * Lazily initialize the Google Gemini AI client if an API key is present.
 */
export const getGenAIClient = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'your_gemini_api_key_here') {
    return null;
  }
  try {
    return new GoogleGenAI({ apiKey });
  } catch (error) {
    console.warn('Failed to initialize GoogleGenAI client:', error.message);
    return null;
  }
};

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for',
  'of', 'with', 'by', 'from', 'is', 'are', 'was', 'were', 'be', 'been',
  'how', 'what', 'why', 'when', 'where', 'which', 'who', 'can', 'could',
  'do', 'does', 'did', 'have', 'has', 'had', 'this', 'that', 'these',
  'those', 'it', 'its', 'my', 'your', 'our', 'i', 'we', 'you', 'they',
]);

// Synonym clusters so offline fallback embeddings capture semantic relatedness
const SYNONYM_CLUSTERS = [
  ['auth', 'authentication', 'login', 'signin', 'signup', 'register', 'jwt', 'token', 'session', 'password', 'bcrypt'],
  ['react', 'frontend', 'jsx', 'component', 'hook', 'usestate', 'useeffect', 'vite', 'dom', 'ui'],
  ['express', 'node', 'nodejs', 'backend', 'server', 'api', 'route', 'router', 'middleware', 'endpoint'],
  ['mysql', 'mariadb', 'sql', 'database', 'db', 'table', 'query', 'pool', 'schema', 'join'],
  ['error', 'exception', 'bug', 'crash', 'fail', 'failed', 'issue', 'debug', 'stacktrace', 'fix'],
  ['rag', 'pdf', 'document', 'chunk', 'embedding', 'vector', 'semantic', 'cosine', 'similarity', 'search'],
  ['deploy', 'production', 'docker', 'cors', 'env', 'config', 'security', 'ratelimit'],
];

const SYNONYM_MAP = new Map();
SYNONYM_CLUSTERS.forEach((cluster, idx) => {
  const clusterToken = `__cluster_${idx}__`;
  cluster.forEach(word => SYNONYM_MAP.set(word, clusterToken));
});

/**
 * Deterministic FNV-1a 32-bit hash for feature hashing.
 */
const fnv1a = str => {
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
};

/**
 * Tokenizes text into normalized, stopword-filtered terms.
 */
export const tokenizeText = text => {
  return (text || '')
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, ' ')
    .split(/\s+/)
    .filter(t => t.length >= 2 && !STOP_WORDS.has(t));
};

/**
 * High-quality deterministic text embedding fallback (768-dim) for offline dev & tests.
 * Combines word unigrams, word bigrams, semantic synonym clusters, and character trigrams.
 *
 * @param {string} text - The input text to embed
 * @returns {number[]} 768-element unit-normalized floating point array
 */
export const generateFallbackEmbedding = text => {
  const vector = new Float32Array(EMBEDDING_DIMS);
  const tokens = tokenizeText(text);

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    // Word unigram (strong weight)
    vector[fnv1a(`w:${token}`) % EMBEDDING_DIMS] += 2.0;

    // Semantic cluster signal
    const cluster = SYNONYM_MAP.get(token);
    if (cluster) {
      vector[fnv1a(`c:${cluster}`) % EMBEDDING_DIMS] += 1.6;
    }

    // Word bigram
    if (i > 0) {
      vector[fnv1a(`b:${tokens[i - 1]}_${token}`) % EMBEDDING_DIMS] += 1.5;
    }

    // Character trigrams for morphological / typo resilience
    if (token.length >= 3) {
      for (let j = 0; j <= token.length - 3; j++) {
        const tri = token.slice(j, j + 3);
        vector[fnv1a(`t:${tri}`) % EMBEDDING_DIMS] += 0.5;
      }
    }
  }

  // L2-normalize to unit length
  let normSq = 0;
  for (let i = 0; i < EMBEDDING_DIMS; i++) {
    normSq += vector[i] * vector[i];
  }
  const norm = Math.sqrt(normSq);
  if (norm > 0) {
    for (let i = 0; i < EMBEDDING_DIMS; i++) {
      vector[i] /= norm;
    }
  }
  return Array.from(vector);
};

/**
 * Computes cosine similarity between two numeric vectors (Array or Float32Array).
 *
 * @param {number[]|Float32Array} vecA
 * @param {number[]|Float32Array} vecB
 * @returns {number} Similarity score in [-1, 1]
 */
export const cosineSimilarity = (vecA, vecB) => {
  if (!vecA || !vecB || vecA.length !== vecB.length || vecA.length === 0) {
    return 0;
  }
  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < vecA.length; i++) {
    const a = vecA[i];
    const b = vecB[i];
    dot += a * b;
    normA += a * a;
    normB += b * b;
  }

  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  if (denom === 0) return 0;
  return dot / denom;
};

/**
 * Computes normalized lexical keyword match score in [0, 1] between query and document text.
 */
export const computeLexicalScore = (query, documentText) => {
  const queryTokens = tokenizeText(query);
  if (queryTokens.length === 0) return 0;

  const docLower = (documentText || '').toLowerCase();
  const docTokens = new Set(tokenizeText(documentText));

  let matched = 0;
  for (const qt of queryTokens) {
    if (docTokens.has(qt)) {
      matched += 1.0;
    } else if (docLower.includes(qt)) {
      matched += 0.6;
    }
  }

  // Exact phrase bonus
  const normalizedQuery = query.toLowerCase().trim();
  const phraseBonus =
    normalizedQuery.length >= 4 && docLower.includes(normalizedQuery) ? 0.25 : 0;

  return Math.min(1, matched / queryTokens.length + phraseBonus);
};

/**
 * Reciprocal Rank Fusion (RRF) for combining multiple ranked result lists.
 *
 * @param {Array<Array<{id: string|number}>>} rankedLists
 * @param {number} k - RRF smoothing constant (default 60)
 * @returns {Map<string|number, number>} Map of item ID -> fused RRF score
 */
export const reciprocalRankFusion = (rankedLists, k = 60) => {
  const scores = new Map();
  for (const list of rankedLists) {
    list.forEach((item, index) => {
      const rank = index + 1;
      const prev = scores.get(item.id) || 0;
      scores.set(item.id, prev + 1 / (k + rank));
    });
  }
  return scores;
};

/**
 * Generates vector embedding for given text via Gemini API or fallback, with LRU caching.
 *
 * @param {string} text
 * @param {string} taskType - 'RETRIEVAL_DOCUMENT' or 'RETRIEVAL_QUERY'
 * @returns {Promise<{vector: number[], status: 'ready' | 'failed', cached?: boolean}>}
 */
export const generateTextEmbedding = async (
  text,
  taskType = 'RETRIEVAL_DOCUMENT'
) => {
  const normalizedInput = (text || '').trim();
  const cacheKey = `${taskType}:${crypto
    .createHash('sha1')
    .update(normalizedInput)
    .digest('hex')}`;

  const cached = embeddingCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    cacheStats.hits += 1;
    // Refresh LRU order
    embeddingCache.delete(cacheKey);
    embeddingCache.set(cacheKey, cached);
    return {
      vector: Array.from(cached.vector),
      status: 'ready',
      cached: true,
    };
  }
  cacheStats.misses += 1;

  const setCache = vec => {
    if (embeddingCache.size >= CACHE_MAX_ENTRIES) {
      const oldestKey = embeddingCache.keys().next().value;
      if (oldestKey !== undefined) embeddingCache.delete(oldestKey);
    }
    embeddingCache.set(cacheKey, {
      vector: new Float32Array(vec),
      expiresAt: Date.now() + CACHE_TTL_MS,
    });
  };

  const ai = getGenAIClient();
  const embeddingModel =
    process.env.GEMINI_EMBEDDING_MODEL || 'gemini-embedding-001';

  if (!ai) {
    const vec = generateFallbackEmbedding(normalizedInput);
    setCache(vec);
    return { vector: vec, status: 'ready', cached: false };
  }

  try {
    const response = await ai.models.embedContent({
      model: embeddingModel,
      contents: normalizedInput,
      config: { taskType },
    });

    const values = response.embedding?.values;
    if (Array.isArray(values) && values.length > 0) {
      setCache(values);
      return { vector: values, status: 'ready', cached: false };
    }
    const fallback = generateFallbackEmbedding(normalizedInput);
    setCache(fallback);
    return { vector: fallback, status: 'ready', cached: false };
  } catch (error) {
    console.warn(
      'Gemini embedding generation failed, using fallback:',
      error.message
    );
    const fallback = generateFallbackEmbedding(normalizedInput);
    setCache(fallback);
    return { vector: fallback, status: 'ready', cached: false };
  }
};

/**
 * Executes an async mapper over items with bounded concurrency.
 */
export const mapWithConcurrency = async (items, concurrency, mapper) => {
  const results = new Array(items.length);
  let nextIndex = 0;

  const worker = async () => {
    while (nextIndex < items.length) {
      const idx = nextIndex++;
      results[idx] = await mapper(items[idx], idx);
    }
  };

  const workerCount = Math.min(Math.max(1, concurrency), items.length || 1);
  await Promise.all(Array.from({ length: workerCount }, () => worker()));
  return results;
};

export default {
  generateTextEmbedding,
  generateFallbackEmbedding,
  cosineSimilarity,
  computeLexicalScore,
  reciprocalRankFusion,
  mapWithConcurrency,
  getGenAIClient,
  getVectorCacheStats,
  invalidateQuestionVectorIndex,
  getQuestionVectorIndex,
};
