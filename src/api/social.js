import { api } from "./client.js";
// Notifications, can ask for the unread ones only.
export const listNotifications = (page = 0, size = 20, unreadOnly = false) =>
  api(`/me/notifications?page=${page}&size=${size}${unreadOnly ? "&unreadOnly=true" : ""}`);
// Marks one notification as read.
export const markNotificationRead = (id) => api(`/me/notifications/${id}/read`, { method: "POST" });
// Marks all as read.
export const markAllNotificationsRead = () => api("/me/notifications/read-all", { method: "POST" });
// Chats of the user.
export const listConversations = (page = 0, size = 50) => api(`/me/conversations?page=${page}&size=${size}`);
// Starts a chat or opens the one that already exists.
export const openConversation = (body) => api("/me/conversations", { method: "POST", body });
// Messages inside a chat.
export const listMessages = (id, page = 0, size = 100) =>
  api(`/me/conversations/${id}/messages?page=${page}&size=${size}`);
// Sends a message.
// The same clientMessageId and text can be sent again after a timeout. The backend then returns the first message.
export const sendMessage = (id, body, clientMessageId) =>
  api(`/me/conversations/${id}/messages`, { method: "POST", body: clientMessageId ? { body, clientMessageId } : { body } });
// Closes a chat for both people. Doing it twice is fine.
export const closeConversation = (id) => api(`/me/conversations/${id}/close`, { method: "POST" });
// Marks the messages in a chat as read.
export const markConversationRead = (id) => api(`/me/conversations/${id}/read`, { method: "POST" });
// Reports a user.
export const createReport = (body) => api("/me/reports", { method: "POST", body });
// Blocks a user.
export const blockAccount = (blockedAccountId, reasonCategory) =>
  api("/me/blocks", { method: "POST", body: { blockedAccountId, reasonCategory: reasonCategory || null } });
