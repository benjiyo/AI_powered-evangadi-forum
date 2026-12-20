import { apiClient } from '../core/api.client.js';

export const questionService = {
  /**
   * Fetches questions list with optional search query and 'mine' filter.
   */
  async getQuestions(params = {}) {
    const queryParams = new URLSearchParams();
    if (params.search) queryParams.set('search', params.search);
    if (params.mine) queryParams.set('mine', 'true');

    const qs = queryParams.toString();
    const url = `/api/questions${qs ? `?${qs}` : ''}`;
    const response = await apiClient.get(url);
    return response.data;
  },

  /**
   * Performs hybrid (vector + lexical RRF) or pure semantic similarity search.
   */
  async searchQuestionsSemantic(query, k = 5, threshold = 0.75, mode = 'hybrid') {
    const response = await apiClient.get('/api/questions/search', {
      params: { query, k, threshold, mode },
    });
    return response.data;
  },

  /**
   * Retrieves single question details and its answers by questionHash.
   */
  async getSingleQuestion(questionHash) {
    const response = await apiClient.get(`/api/questions/${questionHash}`);
    return response.data;
  },

  /**
   * Finds related questions similar to a given question hash.
   */
  async getSimilarQuestions(questionHash, k = 5, threshold = 0.75) {
    const response = await apiClient.get(
      `/api/questions/${questionHash}/similar`,
      { params: { k, threshold } }
    );
    return response.data;
  },

  /**
   * Creates a new question.
   */
  async createQuestion({ title, content }) {
    const response = await apiClient.post('/api/questions', { title, content });
    return response.data;
  },

  /**
   * Requests real-time AI drafting tips for a question.
   */
  async generateQuestionDraftCoach({ title, content }) {
    const response = await apiClient.post('/api/questions/draft-coach', {
      title,
      content,
    });
    return response.data;
  },

  /**
   * Evaluates draft answer fit against a question.
   */
  async assessAnswerFit(questionHash, answerText) {
    const response = await apiClient.post(
      `/api/questions/${questionHash}/answer-fit`,
      { answerText }
    );
    return response.data;
  },

  /**
   * Extracts AI-suggested technical topic tags for a question draft.
   */
  async extractQuestionTags({ title, content }) {
    const response = await apiClient.post('/api/questions/ai-tags', {
      title,
      content,
    });
    return response.data;
  },

  /**
   * Generates an AI summary of a question thread and its community answers.
   */
  async getQuestionSummary(questionHash) {
    const response = await apiClient.get(
      `/api/questions/${questionHash}/ai-summary`
    );
    return response.data;
  },
};
