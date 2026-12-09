// Return destinations must stay inside this application, including after decoding.
export function safeReturnPath(value) {
  if (typeof value !== "string" || !value.startsWith("/") || value === "/") return null;
  try {
    const decoded = decodeURIComponent(value);
    if (/^\/\//.test(decoded) || /[\\\x00-\x20\x7f]/.test(decoded)) return null;
    const url = new URL(value, "https://lenny.invalid");
    return url.origin === "https://lenny.invalid" ? url.pathname + url.search + url.hash : null;
  } catch { return null; }
}
export function safeHttpUrl(value) {
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}
