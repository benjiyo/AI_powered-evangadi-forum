import { apiClient } from '../core/api.client.js';

export const ragService = {
  /**
   * Lists all uploaded documents for the authenticated user.
   */
  async listDocuments() {
    const response = await apiClient.get('/api/rag/documents');
    return response.data;
  },

  /**
   * Uploads a PDF document.
   */
  async uploadPdf(file) {
    const formData = new FormData();
    formData.append('file', file);

    const response = await apiClient.post('/api/rag/documents', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },

  /**
   * Deletes a document by ID.
   */
  async deleteDocument(documentId) {
    const response = await apiClient.delete(`/api/rag/documents/${documentId}`);
    return response.data;
  },

  /**
   * Fetches metadata for a single document.
   */
  async getDocumentMeta(documentId) {
    const response = await apiClient.get(`/api/rag/documents/${documentId}`);
    return response.data;
  },

  /**
   * Performs semantic search within a document.
   */
  async searchInDocument(documentId, query, k = 5) {
    const response = await apiClient.get(
      `/api/rag/documents/${documentId}/search`,
      { params: { query, k } }
    );
    return response.data;
  },

  /**
   * Asks an AI question grounded in document excerpts.
   */
  async queryDocument(documentId, query) {
    const response = await apiClient.post(
      `/api/rag/documents/${documentId}/query`,
      { query }
    );
    return response.data;
  },

  /**
   * Queries across all ready PDF documents owned by the user.
   */
  async queryAllDocuments(query, k = 6) {
    const response = await apiClient.post('/api/rag/documents/query-all', {
      query,
      k,
    });
    return response.data;
  },

  /**
   * Fetches the PDF blob and creates an object URL for inline preview.
   */
  async fetchPdfObjectUrl(documentId) {
    const response = await apiClient.get(
      `/api/rag/documents/${documentId}/file`,
      { responseType: 'blob' }
    );
    return URL.createObjectURL(response.data);
  },
};
