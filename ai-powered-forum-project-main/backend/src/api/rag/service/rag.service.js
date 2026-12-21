import fs from 'fs';
import path from 'path';
import { safeExecute } from '../../../../db/config.js';
import {
  generateTextEmbedding,
  cosineSimilarity,
  computeLexicalScore,
  reciprocalRankFusion,
  mapWithConcurrency,
} from '../../question/service/vector.service.js';
import { GoogleGenAI } from '@google/genai';
import {
  BadRequestError,
  NotFoundError,
} from '../../../utils/errors/index.js';




let pdfParseModule = null;
const getPdfParse = async () => {
  if (!pdfParseModule) {
    try {
      pdfParseModule = await import('pdf-parse');
    } catch (e) {
      console.warn('pdf-parse import warning:', e.message);
    }
  }
  return pdfParseModule;
};

const extractTextFromPdfBuffer = async fileBuffer => {
  const pdfModule = await getPdfParse();
  const PDFParseClass = pdfModule?.PDFParse || pdfModule?.default?.PDFParse;

  if (typeof PDFParseClass === 'function') {
    const parser = new PDFParseClass({ data: fileBuffer });
    try {
      const parsed = await parser.getText();
      return parsed?.text || '';
    } finally {
      await parser.destroy().catch(() => {});
    }
  }

  const legacyParser =
    typeof pdfModule === 'function'
      ? pdfModule
      : typeof pdfModule?.default === 'function'
        ? pdfModule.default
        : null;

  if (legacyParser) {
    const parsed = await legacyParser(fileBuffer);
    return parsed?.text || '';
  }

  throw new Error('PDF parser module is unavailable');
};

const getGenAIClient = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'your_gemini_api_key_here') {
    return null;
  }
  try {
    return new GoogleGenAI({ apiKey });
  } catch (error) {
    console.warn('Failed to initialize GoogleGenAI client in RAG:', error.message);
    return null;
  }
};

/**
 * Asserts that the document exists and belongs to the given user.
 */
export const assertOwnedDocument = async (documentId, userId) => {
  const sql = `
    SELECT 
      document_id,
      user_id,
      title,
      mime_type,
      storage_path,
      byte_size,
      status,
      error_message,
      created_at,
      updated_at
    FROM documents
    WHERE document_id = ? AND user_id = ?
    LIMIT 1
  `;
  const rows = await safeExecute(sql, [documentId, userId]);
  if (!rows || rows.length === 0) {
    throw new NotFoundError('Document not found');
  }
  return rows[0];
};

/**
 * Uploads, parses, chunks, and embeds a RAG PDF document.
 */
export const createDocumentFromUploadService = async ({ file, userId }) => {
  if (!file) {
    throw new BadRequestError('PDF file is required.');
  }

  const relativeStoragePath = path.relative(process.cwd(), file.path);

  // 1. Initial record
  const insertDocSql = `
    INSERT INTO documents (user_id, title, mime_type, storage_path, byte_size, status)
    VALUES (?, ?, ?, ?, ?, 'processing')
  `;
  const result = await safeExecute(insertDocSql, [
    userId,
    file.originalname,
    file.mimetype || 'application/pdf',
    relativeStoragePath,
    file.size,
  ]);
  const documentId = result.insertId;

  try {
    // 2. Parse PDF
    const fileBuffer = await fs.promises.readFile(file.path);
    const extractedText = await extractTextFromPdfBuffer(fileBuffer);

    const cleanedText = extractedText.replace(/\r\n/g, '\n').trim();

    // 3. Chunking
    const chunkSize = parseInt(process.env.RAG_CHUNK_CHARS, 10) || 900;
    const overlap = parseInt(process.env.RAG_CHUNK_OVERLAP, 10) || 120;
    const maxChunks =
      parseInt(process.env.RAG_MAX_CHUNKS_PER_DOC, 10) || 1000;

    const chunks = [];
    if (cleanedText.length > 0) {
      let start = 0;
      let chunkIndex = 0;
      while (start < cleanedText.length && chunkIndex < maxChunks) {
        const end = Math.min(start + chunkSize, cleanedText.length);
        const chunkContent = cleanedText.slice(start, end).trim();
        if (chunkContent.length > 0) {
          chunks.push({
            chunkIndex,
            content: chunkContent,
          });
          chunkIndex++;
        }
        if (end >= cleanedText.length) break;
        start += Math.max(1, chunkSize - overlap);
      }
    } else {
      // Empty or unextractable text fallback chunk
      chunks.push({
        chunkIndex: 0,
        content: `Document: ${file.originalname}`,
      });
    }

    // 4. Store Chunks and generate Embeddings with bounded concurrency (5x faster ingestion)
    await mapWithConcurrency(chunks, 5, async chunk => {
      const insertChunkSql = `
        INSERT INTO document_chunks (document_id, chunk_index, content)
        VALUES (?, ?, ?)
      `;
      const chunkResult = await safeExecute(insertChunkSql, [
        documentId,
        chunk.chunkIndex,
        chunk.content,
      ]);
      const chunkId = chunkResult.insertId;

      const { vector, status } = await generateTextEmbedding(
        chunk.content,
        'RETRIEVAL_DOCUMENT'
      );

      const insertVectorSql = `
        INSERT INTO document_chunk_vectors (chunk_id, source_text, embedding, status)
        VALUES (?, ?, ?, ?)
      `;
      await safeExecute(insertVectorSql, [
        chunkId,
        chunk.content,
        JSON.stringify(vector),
        status,
      ]);
    });

    // 5. Update document status to ready
    const updateDocSql = `
      UPDATE documents
      SET status = 'ready'
      WHERE document_id = ?
    `;
    await safeExecute(updateDocSql, [documentId]);

    const finalDoc = await assertOwnedDocument(documentId, userId);
    return finalDoc;
  } catch (error) {
    console.error('Error processing RAG document:', error);
    try {
      await safeExecute(
        'UPDATE documents SET status = ?, error_message = ? WHERE document_id = ?',
        ['failed', error.message, documentId]
      );
    } catch (e) {
      // Ignore secondary update error
    }
    throw error;
  }
};

/**
 * Lists all documents uploaded by the authenticated user.
 */
export const listDocumentsForUserService = async userId => {
  const sql = `
    SELECT 
      document_id,
      title,
      mime_type,
      byte_size,
      status,
      error_message,
      created_at,
      updated_at
    FROM documents
    WHERE user_id = ?
    ORDER BY created_at DESC
  `;
  const rows = await safeExecute(sql, [userId]);
  return rows.map(r => ({
    document_id: r.document_id,
    title: r.title,
    mime_type: r.mime_type,
    byte_size: Number(r.byte_size),
    status: r.status,
    error_message: r.error_message,
    created_at: r.created_at,
    updated_at: r.updated_at,
  }));
};

/**
 * Fetches single document metadata.
 */
export const getDocumentMetaService = async ({ documentId, userId }) => {
  const doc = await assertOwnedDocument(documentId, userId);
  return {
    document_id: doc.document_id,
    title: doc.title,
    mime_type: doc.mime_type,
    byte_size: Number(doc.byte_size),
    status: doc.status,
    error_message: doc.error_message,
    created_at: doc.created_at,
    updated_at: doc.updated_at,
    user_id: doc.user_id,
    storage_path: doc.storage_path,
  };
};

/**
 * Returns absolute file path on disk for streaming PDF.
 */
export const getDocumentFileService = async ({ documentId, userId }) => {
  const doc = await assertOwnedDocument(documentId, userId);
  const absolutePath = path.isAbsolute(doc.storage_path)
    ? doc.storage_path
    : path.join(process.cwd(), doc.storage_path);

  if (!fs.existsSync(absolutePath)) {
    throw new NotFoundError('PDF file not found on disk.');
  }

  return {
    filePath: absolutePath,
    title: doc.title,
    mimeType: doc.mime_type,
  };
};

/**
 * Deletes document, file on disk, and cascades DB chunks/vectors.
 */
export const deleteDocumentService = async ({ documentId, userId }) => {
  const doc = await assertOwnedDocument(documentId, userId);

  const absolutePath = path.isAbsolute(doc.storage_path)
    ? doc.storage_path
    : path.join(process.cwd(), doc.storage_path);

  if (fs.existsSync(absolutePath)) {
    try {
      await fs.promises.unlink(absolutePath);
    } catch (e) {
      console.warn('Could not delete PDF file from disk:', e.message);
    }
  }

  const deleteSql = 'DELETE FROM documents WHERE document_id = ?';
  await safeExecute(deleteSql, [documentId]);

  return { id: documentId };
};

/**
 * Performs semantic search over chunks in a specific document.
 */
export const searchInDocumentService = async ({
  documentId,
  query,
  k = 5,
  userId,
}) => {
  const doc = await assertOwnedDocument(documentId, userId);
  const numK = Math.max(1, Math.min(20, parseInt(k, 10) || 5));
  const minThreshold = parseFloat(process.env.RAG_SEARCH_THRESHOLD) || 0.45;

  if (doc.status !== 'ready') {
    return {
      query,
      results: [],
    };
  }

  const { vector: queryVector } = await generateTextEmbedding(
    query,
    'RETRIEVAL_QUERY'
  );

  const chunksSql = `
    SELECT 
      dc.chunk_id,
      dc.chunk_index,
      dc.content,
      dcv.embedding
    FROM document_chunks dc
    JOIN document_chunk_vectors dcv ON dc.chunk_id = dcv.chunk_id
    WHERE dc.document_id = ? AND dcv.status = 'ready'
  `;
  const chunkRows = await safeExecute(chunksSql, [documentId]);

  const queryFloat = new Float32Array(queryVector);
  const vectorRanked = [];
  const lexicalRanked = [];
  const detailsMap = new Map();

  for (const row of chunkRows) {
    const rawEmb =
      typeof row.embedding === 'string'
        ? JSON.parse(row.embedding)
        : row.embedding;
    const vScore = cosineSimilarity(queryFloat, rawEmb);
    const lScore = computeLexicalScore(query, row.content);
    detailsMap.set(row.chunk_id, {
      chunkId: row.chunk_id,
      chunkIndex: row.chunk_index,
      excerpt: row.content,
      vScore,
      lScore,
    });
    vectorRanked.push({ id: row.chunk_id, vScore });
    if (lScore > 0.1) {
      lexicalRanked.push({ id: row.chunk_id, lScore });
    }
  }

  vectorRanked.sort((a, b) => b.vScore - a.vScore);
  lexicalRanked.sort((a, b) => b.lScore - a.lScore);

  const rrfScores = reciprocalRankFusion([vectorRanked, lexicalRanked], 60);
  const maxRrf = 2 / 61;

  const scored = [];
  for (const [chunkId, rrf] of rrfScores.entries()) {
    const d = detailsMap.get(chunkId);
    const combinedScore = Math.max(d.vScore, 0.65 * d.vScore + 0.35 * d.lScore, Math.min(1, rrf / maxRrf));
    if (combinedScore >= minThreshold || d.lScore >= 0.35 || chunkRows.length <= numK) {
      scored.push({
        chunkId: d.chunkId,
        chunkIndex: d.chunkIndex,
        score: combinedScore,
        excerpt: d.excerpt,
      });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  const topHits = scored.slice(0, numK).map(h => ({
    chunkId: h.chunkId,
    chunkIndex: h.chunkIndex,
    score: Number(h.score.toFixed(4)),
    excerpt: h.excerpt,
  }));

  return {
    query,
    results: topHits,
  };
};

/**
 * Answers questions grounded in retrieved document chunks.
 */
export const queryDocumentService = async ({ documentId, query, userId }) => {
  const searchResult = await searchInDocumentService({
    documentId,
    query,
    k: 5,
    userId,
  });

  const topHits = searchResult.results || [];
  if (topHits.length === 0) {
    return {
      answer:
        'No sufficiently relevant passages were found in this document to answer your question.',
      citations: [],
      chunksUsed: [],
    };
  }

  const citations = topHits.map((h, i) => ({
    ref: i + 1,
    chunkIndex: h.chunkIndex,
  }));
  const chunksUsed = topHits.map(h => h.chunkId);

  const contextBlocks = topHits
    .map(
      (h, i) =>
        `[Passage ${i + 1} | Chunk Index ${h.chunkIndex}]:\n${h.excerpt}`
    )
    .join('\n\n---\n\n');

  const ai = getGenAIClient();
  const textModel = process.env.GEMINI_TEXT_MODEL || 'gemini-2.5-flash-lite';

  if (!ai) {
    // Helpful grounded fallback summary when running offline
    return {
      answer: `Based on excerpt [1]:\n\n${topHits[0].excerpt.slice(0, 350)}...\n\n*(AI answer generation is in offline mode)*`,
      citations,
      chunksUsed,
    };
  }

  const prompt = `You are an AI teaching assistant.
Answer the user's question accurately and strictly based on the provided document excerpts.
Do not fabricate information not supported by these excerpts.
Where appropriate, reference the passage citations (e.g. [1], [2]) corresponding to the excerpts used. Format code in fenced blocks.

Document Excerpts:
${contextBlocks}

User Question:
${query}

Answer:`;

  try {
    const response = await ai.models.generateContent({
      model: textModel,
      contents: prompt,
    });
    const answer = response.text || 'Unable to generate an answer.';
    return {
      answer,
      citations,
      chunksUsed,
    };
  } catch (err) {
    console.warn('Gemini generateContent error in RAG query:', err.message);
    return {
      answer: `Relevant passage [1]:\n\n${topHits[0].excerpt.slice(0, 400)}...`,
      citations,
      chunksUsed,
    };
  }
};

/**
 * Cross-Document RAG Q&A: searches across ALL ready PDFs owned by the user
 * using Hybrid RRF and synthesizes a grounded answer with document-attributed citations.
 */
export const queryAllDocumentsService = async ({ userId, query, k = 6 }) => {
  const numK = Math.max(1, Math.min(12, parseInt(k, 10) || 6));
  const minThreshold = parseFloat(process.env.RAG_SEARCH_THRESHOLD) || 0.45;

  const sql = `
    SELECT
      dc.chunk_id,
      dc.chunk_index,
      dc.content,
      d.document_id,
      d.title AS document_title,
      dcv.embedding
    FROM documents d
    JOIN document_chunks dc ON dc.document_id = d.document_id
    JOIN document_chunk_vectors dcv ON dcv.chunk_id = dc.chunk_id
    WHERE d.user_id = ? AND d.status = 'ready' AND dcv.status = 'ready'
  `;
  const rows = await safeExecute(sql, [userId]);

  if (!rows || rows.length === 0) {
    return {
      answer: 'No processed PDF documents are available yet. Upload a PDF first to ask questions across your knowledge base.',
      citations: [],
      chunksUsed: [],
      documentsSearched: 0,
    };
  }

  const docIds = new Set(rows.map(r => r.document_id));
  const { vector: queryVector } = await generateTextEmbedding(
    query,
    'RETRIEVAL_QUERY'
  );
  const queryFloat = new Float32Array(queryVector);

  const vectorRanked = [];
  const lexicalRanked = [];
  const detailsMap = new Map();

  for (const row of rows) {
    const rawEmb =
      typeof row.embedding === 'string'
        ? JSON.parse(row.embedding)
        : row.embedding;
    const vScore = cosineSimilarity(queryFloat, rawEmb);
    const lScore = computeLexicalScore(query, row.content);
    detailsMap.set(row.chunk_id, {
      chunkId: row.chunk_id,
      chunkIndex: row.chunk_index,
      documentId: row.document_id,
      documentTitle: row.document_title,
      excerpt: row.content,
      vScore,
      lScore,
    });
    vectorRanked.push({ id: row.chunk_id, vScore });
    if (lScore > 0.1) {
      lexicalRanked.push({ id: row.chunk_id, lScore });
    }
  }

  vectorRanked.sort((a, b) => b.vScore - a.vScore);
  lexicalRanked.sort((a, b) => b.lScore - a.lScore);

  const rrfScores = reciprocalRankFusion([vectorRanked, lexicalRanked], 60);
  const maxRrf = 2 / 61;

  const scored = [];
  for (const [chunkId, rrf] of rrfScores.entries()) {
    const d = detailsMap.get(chunkId);
    const combinedScore = Math.max(
      d.vScore,
      0.65 * d.vScore + 0.35 * d.lScore,
      Math.min(1, rrf / maxRrf)
    );
    if (combinedScore >= minThreshold || d.lScore >= 0.3 || rows.length <= numK) {
      scored.push({ ...d, score: combinedScore });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  const topHits = scored.slice(0, numK);

  if (topHits.length === 0) {
    return {
      answer: 'No relevant passages were found across your uploaded PDFs for this query.',
      citations: [],
      chunksUsed: [],
      documentsSearched: docIds.size,
    };
  }

  const citations = topHits.map((h, i) => ({
    ref: i + 1,
    documentId: h.documentId,
    documentTitle: h.documentTitle,
    chunkIndex: h.chunkIndex,
    score: Number(h.score.toFixed(4)),
  }));
  const chunksUsed = topHits.map(h => h.chunkId);

  const contextBlocks = topHits
    .map(
      (h, i) =>
        `[Passage ${i + 1} | Document: "${h.documentTitle}" | Chunk ${h.chunkIndex}]:\n${h.excerpt}`
    )
    .join('\n\n---\n\n');

  const ai = getGenAIClient();
  const textModel = process.env.GEMINI_TEXT_MODEL || 'gemini-2.5-flash-lite';

  if (!ai) {
    return {
      answer: `Based on "${topHits[0].documentTitle}" [1]:\n\n${topHits[0].excerpt.slice(0, 380)}...\n\n*(Cross-document AI synthesis is in offline mode)*`,
      citations,
      chunksUsed,
      documentsSearched: docIds.size,
    };
  }

  const prompt = `You are an AI research assistant synthesizing answers across multiple PDF documents.
Answer the user's question accurately and strictly using the provided excerpts.
Cite sources inline using [1], [2], etc. Do not invent facts outside the provided context. Format code in fenced blocks.

Excerpts:
${contextBlocks}

User Question:
${query}

Answer:`;

  try {
    const response = await ai.models.generateContent({
      model: textModel,
      contents: prompt,
    });
    return {
      answer: response.text || 'Unable to generate a cross-document answer.',
      citations,
      chunksUsed,
      documentsSearched: docIds.size,
    };
  } catch (err) {
    console.warn('Gemini generateContent error in cross-document RAG query:', err.message);
    return {
      answer: `Relevant passage from "${topHits[0].documentTitle}" [1]:\n\n${topHits[0].excerpt.slice(0, 400)}...`,
      citations,
      chunksUsed,
      documentsSearched: docIds.size,
    };
  }
};
