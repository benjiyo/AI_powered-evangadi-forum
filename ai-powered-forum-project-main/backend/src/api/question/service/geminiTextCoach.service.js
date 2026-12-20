import { GoogleGenAI } from '@google/genai';

const getGenAIClient = () => {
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

/**
 * Clean and parse JSON response from Gemini model output.
 */
const parseGeminiJson = (text, fallback) => {
  try {
    const cleaned = text
      .replace(/```json/gi, '')
      .replace(/```/g, '')
      .trim();
    return JSON.parse(cleaned);
  } catch (err) {
    return fallback;
  }
};

/**
 * Heuristic fallback for question draft coaching.
 */
const fallbackQuestionTips = (title = '', content = '') => {
  const tips = [];
  const combined = `${title} ${content}`.toLowerCase();

  if (!content.includes('```')) {
    tips.push('Consider adding a fenced code snippet (using ```) showing minimal reproducible code.');
  }
  if (!combined.includes('error') && !combined.includes('exception') && !combined.includes('fail')) {
    tips.push('Include the exact error message or terminal stack trace if applicable.');
  }
  if (!combined.includes('expected') && !combined.includes('tried')) {
    tips.push('Specify what you expected to happen versus what actually happened, and what solutions you tried.');
  }
  if (title.length < 15) {
    tips.push('Make the title more descriptive by including the technology and specific issue.');
  }
  if (tips.length === 0) {
    tips.push('Your question looks clear and well-structured! Ensure code snippets are clean before publishing.');
  }
  return tips;
};

/**
 * Generates coaching tips for question drafts.
 */
export const generateQuestionDraftCoachService = async ({ title = '', content }) => {
  const ai = getGenAIClient();
  const textModel = process.env.GEMINI_TEXT_MODEL || 'gemini-2.5-flash-lite';

  if (!ai) {
    return {
      tips: fallbackQuestionTips(title, content),
    };
  }

  const prompt = `You are an expert programming forum coach for learners and developers.
Review the following forum question draft. Provide 2-4 concise, highly practical, constructive tips to help the author improve clarity, reproducibility, and get faster answers.

Title: ${title || '(No title provided)'}
Content:
${content}

Respond strictly with valid JSON without markdown wrapping:
{
  "tips": ["tip 1", "tip 2", "tip 3"]
}`;

  try {
    const response = await ai.models.generateContent({
      model: textModel,
      contents: prompt,
    });

    const responseText = response.text || '';
    const parsed = parseGeminiJson(responseText, null);
    if (parsed && Array.isArray(parsed.tips) && parsed.tips.length > 0) {
      return { tips: parsed.tips };
    }
    return { tips: fallbackQuestionTips(title, content) };
  } catch (error) {
    console.warn('Gemini generateContent error in draft coach:', error.message);
    return { tips: fallbackQuestionTips(title, content) };
  }
};

/**
 * Heuristic fallback for answer fit evaluation.
 */
const fallbackAnswerFit = (questionTitle = '', questionContent = '', answerText = '') => {
  const qWords = `${questionTitle} ${questionContent}`.toLowerCase().match(/\b[a-z]{3,}\b/g) || [];
  const aWords = answerText.toLowerCase().match(/\b[a-z]{3,}\b/g) || [];

  const commonWords = qWords.filter(w => aWords.includes(w));
  const uniqueCommon = new Set(commonWords);

  if (uniqueCommon.size >= 5 && answerText.length >= 80) {
    return {
      level: 'strong',
      note: 'Your answer directly addresses the terminology and concepts mentioned in the question.',
    };
  } else if (uniqueCommon.size >= 2 || answerText.length >= 40) {
    return {
      level: 'partial',
      note: 'Your answer is somewhat relevant. Consider adding concrete steps or code examples to make it stronger.',
    };
  } else {
    return {
      level: 'weak',
      note: 'The draft answer appears vague or doesn’t clearly reference the problem described in the question.',
    };
  }
};

/**
 * Assesses how well an answer addresses a question.
 */
export const assessAnswerAgainstQuestionService = async ({
  questionTitle,
  questionContent,
  answerText,
}) => {
  const ai = getGenAIClient();
  const textModel = process.env.GEMINI_TEXT_MODEL || 'gemini-2.5-flash-lite';

  if (!ai) {
    return fallbackAnswerFit(questionTitle, questionContent, answerText);
  }

  const prompt = `You are a technical forum evaluator.
Evaluate how well the following draft answer addresses the user's question.
Determine the fit level as exactly one of: "strong", "partial", or "weak".
Provide a helpful, encouraging 1-2 sentence note explaining the score.

Question Title: ${questionTitle}
Question Content:
${questionContent}

Draft Answer:
${answerText}

Respond strictly with valid JSON without markdown wrapping:
{
  "level": "strong" | "partial" | "weak",
  "note": "explanation note"
}`;

  try {
    const response = await ai.models.generateContent({
      model: textModel,
      contents: prompt,
    });

    const responseText = response.text || '';
    const parsed = parseGeminiJson(responseText, null);
    if (parsed && ['strong', 'partial', 'weak'].includes(parsed.level) && parsed.note) {
      return {
        level: parsed.level,
        note: parsed.note,
      };
    }
    return fallbackAnswerFit(questionTitle, questionContent, answerText);
  } catch (error) {
    console.warn('Gemini generateContent error in answer fit:', error.message);
    return fallbackAnswerFit(questionTitle, questionContent, answerText);
  }
};

// Known technical topic keywords for deterministic offline auto-tagging
const TECH_TAG_DICTIONARY = [
  'react', 'nodejs', 'express', 'javascript', 'typescript', 'mysql', 'mariadb',
  'sql', 'jwt', 'authentication', 'oauth', 'cors', 'vite', 'css', 'html',
  'api', 'rest', 'graphql', 'docker', 'git', 'python', 'rag', 'gemini',
  'embeddings', 'pdf', 'async', 'promises', 'hooks', 'router', 'axios',
  'validation', 'security', 'performance', 'database', 'deployment',
];

const fallbackExtractTags = (title = '', content = '') => {
  const combined = `${title} ${content}`.toLowerCase();
  const matched = [];

  for (const tag of TECH_TAG_DICTIONARY) {
    const regex = new RegExp(`\\b${tag}\\b`, 'i');
    if (regex.test(combined)) {
      matched.push(tag);
    }
    if (matched.length >= 5) break;
  }

  if (matched.length === 0) {
    matched.push('programming', 'debugging');
  }
  return matched;
};

/**
 * Extracts 2-5 concise technical topic tags from a question title and content.
 */
export const extractQuestionTagsService = async ({ title = '', content = '' }) => {
  const ai = getGenAIClient();
  const textModel = process.env.GEMINI_TEXT_MODEL || 'gemini-2.5-flash-lite';

  if (!ai) {
    return {
      tags: fallbackExtractTags(title, content),
      source: 'heuristic',
    };
  }

  const prompt = `Extract 2 to 5 concise, lowercase, single-word or hyphenated technical tags for this developer forum question.

Title: ${title}
Content: ${content.slice(0, 1000)}

Respond strictly with valid JSON without markdown wrapping:
{
  "tags": ["tag1", "tag2", "tag3"]
}`;

  try {
    const response = await ai.models.generateContent({
      model: textModel,
      contents: prompt,
    });
    const parsed = parseGeminiJson(response.text || '', null);
    if (parsed && Array.isArray(parsed.tags) && parsed.tags.length > 0) {
      const cleanTags = parsed.tags
        .map(t => String(t).toLowerCase().trim().replace(/[^a-z0-9-]/g, ''))
        .filter(Boolean)
        .slice(0, 5);
      if (cleanTags.length > 0) {
        return { tags: cleanTags, source: 'gemini' };
      }
    }
    return { tags: fallbackExtractTags(title, content), source: 'heuristic' };
  } catch (error) {
    console.warn('Gemini tag extraction error:', error.message);
    return { tags: fallbackExtractTags(title, content), source: 'heuristic' };
  }
};

// In-memory cache for thread summaries keyed by `${questionHash}:${answerCount}`
const threadSummaryCache = new Map();

const fallbackThreadSummary = (question, answers = []) => {
  const snippet = (question.content || '').replace(/\s+/g, ' ').trim().slice(0, 180);
  if (answers.length === 0) {
    return {
      summary: `This thread asks about "${question.title}". ${snippet}${snippet.length >= 180 ? '...' : ''}`,
      consensusSolution: 'No community answers have been posted yet. Be the first to contribute!',
      keyTakeaways: [
        'Review the problem description and any included code snippets.',
        'Check related questions in the sidebar or search uploaded RAG documents.',
      ],
      source: 'heuristic',
    };
  }

  const topAnswerSnippet = (answers[0].content || '')
    .replace(/```[\s\S]*?```/g, '[code snippet]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 220);

  return {
    summary: `Discussion around "${question.title}" with ${answers.length} community ${answers.length === 1 ? 'response' : 'responses'}.`,
    consensusSolution: `${topAnswerSnippet}${topAnswerSnippet.length >= 220 ? '...' : ''}`,
    keyTakeaways: [
      `${answers.length} ${answers.length === 1 ? 'solution has' : 'solutions have'} been proposed by community members.`,
      'Verify code snippets against your local environment and dependencies.',
    ],
    source: 'heuristic',
  };
};

/**
 * Summarizes a question and its community answers into a concise executive digest.
 */
export const summarizeQuestionThreadService = async ({ question, answers = [] }) => {
  const cacheKey = `${question.questionHash}:${answers.length}`;
  const cached = threadSummaryCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return { ...cached.data, cached: true };
  }

  const ai = getGenAIClient();
  const textModel = process.env.GEMINI_TEXT_MODEL || 'gemini-2.5-flash-lite';

  if (!ai) {
    const data = fallbackThreadSummary(question, answers);
    threadSummaryCache.set(cacheKey, {
      data,
      expiresAt: Date.now() + 15 * 60 * 1000,
    });
    return { ...data, cached: false };
  }

  const answersBlock =
    answers.length > 0
      ? answers
          .slice(0, 10)
          .map(
            (a, i) =>
              `Answer ${i + 1} (by ${a.author?.firstName || 'User'}):\n${a.content.slice(0, 600)}`
          )
          .join('\n\n')
      : 'No answers posted yet.';

  const prompt = `You are a senior software engineering technical editor.
Summarize this developer forum thread clearly and concisely.

Question Title: ${question.title}
Question Content:
${(question.content || '').slice(0, 1000)}

Community Answers:
${answersBlock}

Respond strictly with valid JSON without markdown wrapping:
{
  "summary": "1-2 sentence overview of the problem",
  "consensusSolution": "1-3 sentence synthesis of the best solution or current status",
  "keyTakeaways": ["takeaway 1", "takeaway 2", "takeaway 3"]
}`;

  try {
    const response = await ai.models.generateContent({
      model: textModel,
      contents: prompt,
    });
    const parsed = parseGeminiJson(response.text || '', null);
    if (
      parsed &&
      typeof parsed.summary === 'string' &&
      typeof parsed.consensusSolution === 'string' &&
      Array.isArray(parsed.keyTakeaways)
    ) {
      const data = {
        summary: parsed.summary,
        consensusSolution: parsed.consensusSolution,
        keyTakeaways: parsed.keyTakeaways.slice(0, 4),
        source: 'gemini',
      };
      threadSummaryCache.set(cacheKey, {
        data,
        expiresAt: Date.now() + 15 * 60 * 1000,
      });
      return { ...data, cached: false };
    }
    return { ...fallbackThreadSummary(question, answers), cached: false };
  } catch (error) {
    console.warn('Gemini thread summary error:', error.message);
    return { ...fallbackThreadSummary(question, answers), cached: false };
  }
};
