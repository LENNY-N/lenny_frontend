import { api } from "./client.js";
// Notification and language settings of the logged in user.
export const getPreferences = () => api("/me/preferences");
// Saves the settings (PUT replaces the old ones).
export const savePreferences = (body) => api("/me/preferences", { method: "PUT", body });
// Support cases the user opened, one page at a time.
export const listSupportCases = (page = 0, size = 50) => api(`/me/support-cases?page=${page}&size=${size}`);

// Opens a new support case or dispute.
export const createSupportCase = (body) => api("/me/support-cases", { method: "POST", body });
