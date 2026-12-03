// Shows a time like 14:30 or 14:30:00 as 2:30 PM. Empty or unknown text is returned as it is.
export const clock = (t) => {
  if (!t) return "";
  const m = /^(\d{1,2}):(\d{2})/.exec(String(t));
  if (!m) return String(t);
  const h = Number(m[1]);
  return `${h % 12 || 12}:${m[2]} ${h >= 12 ? "PM" : "AM"}`;
};
