import { api } from "./client.js";
export const getPreferences = () => api("/me/preferences");
export const savePreferences = (body) => api("/me/preferences", { method: "PUT", body });
export const listSupportCases = (page = 0, size = 50) => api(`/me/support-cases?page=${page}&size=${size}`);

export const createSupportCase = (body) => api("/me/support-cases", { method: "POST", body });
