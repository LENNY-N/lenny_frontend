import { api } from "./client.js";
// Reviews the user got.
export const listMyReviews = (page = 0, size = 20) => api(`/me/reviews?page=${page}&size=${size}`);
