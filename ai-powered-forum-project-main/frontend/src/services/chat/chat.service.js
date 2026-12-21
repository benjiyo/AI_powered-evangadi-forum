import { apiClient } from '../core/api.client.js';

export const chatService = {
  async listRooms() {
    const res = await apiClient.get('/api/chat/rooms');
    return res.data.data || [];
  },

  async createRoom({ name, description }) {
    const res = await apiClient.post('/api/chat/rooms', { name, description });
    return res.data.data;
  },

  async getMessages(roomId) {
    const res = await apiClient.get(`/api/chat/rooms/${roomId}/messages`);
    return {
      room: res.data.room,
      messages: res.data.data || [],
    };
  },

  async sendMessage(roomId, content) {
    const res = await apiClient.post(`/api/chat/rooms/${roomId}/messages`, {
      content,
    });
    return res.data.data;
  },
};
