import { apiClient } from '../core/api.client.js';

export const adminService = {
  async getStats() {
    const res = await apiClient.get('/api/admin/stats');
    return res.data.data;
  },

  async listUsers(search = '') {
    const res = await apiClient.get('/api/admin/users', {
      params: search ? { search } : {},
    });
    return res.data.data || [];
  },

  async updateUser(userId, payload) {
    const res = await apiClient.patch(`/api/admin/users/${userId}`, payload);
    return res.data.data;
  },

  async deleteUser(userId) {
    const res = await apiClient.delete(`/api/admin/users/${userId}`);
    return res.data.data;
  },
};
