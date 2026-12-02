import { api } from "./client.js";
// Asks for a reset code. "contact" is { email } or { phone }. The backend always answers the same, so it never tells if the account exists.
export const forgotPassword = (contact) => api("/auth/password/forgot", { method: "POST", body: contact });
// Sets a new password with the code that was sent.
export const resetPassword = (contact, code, newPassword) =>
  api("/auth/password/reset", { method: "POST", body: { ...contact, code, newPassword } });
// Signed in user asks for a code to change the password. "channel" is EMAIL or PHONE.
export const requestPasswordCode = (channel) => api("/me/password/otp", { method: "POST", body: { channel } });
// Signed in user changes the password with that code.
export const changePassword = (channel, code, newPassword) =>
  api("/me/password/change", { method: "POST", body: { channel, code, newPassword } });
