import api from "../../../lib/axios";

export const chatAPI = {
  getConversations: ()             => api.get("/chat/conversations"),
  startConversation: (data)        => api.post("/chat/conversations", data),
  getMessages: (id, params)        => api.get(`/chat/conversations/${id}/messages`, { params }),
  sendMessage: (id, data)          => api.post(`/chat/conversations/${id}/messages`, data),
  getUnreadCount: ()               => api.get("/chat/unread-count"),
};
