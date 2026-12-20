import { apiClient } from '../core/api.client.js';

export const answerService = {
  /**
   * Posts an answer to a question.
   */
  async postAnswer(questionId, content) {
    const response = await apiClient.post('/api/answers', {
      questionId,
      content,
    });
    return response.data;
  },
};
