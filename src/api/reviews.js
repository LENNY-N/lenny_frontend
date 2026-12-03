import { api } from "./client.js";
// Reviews the user got.
export const listMyReviews = (page = 0, size = 20) => api(`/me/reviews?page=${page}&size=${size}`);
// Reviews about a customer. A provider may read them when there is an invitation or booking with that customer.
export const listCustomerReviews = (customerId, page = 0, size = 10) =>
  api(`/customers/${encodeURIComponent(customerId)}/reviews?page=${page}&size=${size}`);
