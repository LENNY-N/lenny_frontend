import { api } from "./client.js";
export const listNotifications = (page = 0, size = 20, unreadOnly = false) =>
  api(`/me/notifications?page=${page}&size=${size}${unreadOnly ? "&unreadOnly=true" : ""}`);
export const markNotificationRead = (id) => api(`/me/notifications/${id}/read`, { method: "POST" });
export const markAllNotificationsRead = () => api("/me/notifications/read-all", { method: "POST" });
export const listConversations = (page = 0, size = 50) => api(`/me/conversations?page=${page}&size=${size}`);
export const openConversation = (body) => api("/me/conversations", { method: "POST", body });
export const listMessages = (id, page = 0, size = 100) =>
  api(`/me/conversations/${id}/messages?page=${page}&size=${size}`);
export const sendMessage = (id, body) => api(`/me/conversations/${id}/messages`, { method: "POST", body: { body } });
export const markConversationRead = (id) => api(`/me/conversations/${id}/read`, { method: "POST" });
export const createReport = (body) => api("/me/reports", { method: "POST", body });
export const blockAccount = (blockedAccountId, reasonCategory) =>
  api("/me/blocks", { method: "POST", body: { blockedAccountId, reasonCategory: reasonCategory || null } });
