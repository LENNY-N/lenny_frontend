// The international format, for example +251912345678.
const E164 = /^\+[1-9][0-9]{7,14}$/;
// Changes an Ethiopian number like 0912345678 to +251912345678. Gives null if the number is not valid.
export function toE164(raw) {
  const v = String(raw || "").replace(/[\s()-]/g, "");
  if (!v) return "";
  if (v.startsWith("+")) return E164.test(v) ? v : null;
  const local = v.replace(/^(00251|251|0)/, "");
  return /^[79]\d{8}$/.test(local) ? "+251" + local : null;
}
