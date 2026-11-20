import { useEffect, useState } from "react";
const KEY = "lenny-verification";
const STATUSES = ["approved", "pending", "rejected"];
const listeners = new Set();
function read() {
  try {
    const v = localStorage.getItem(KEY);
    return STATUSES.includes(v) ? v : "approved";
  } catch (e) {
    return "approved";
  }
}
export function setVerification(value) {
  try {
    localStorage.setItem(KEY, value);
  } catch (e) {}
  listeners.forEach((fn) => fn(value));
}
export default function useVerification() {
  const [status, setStatus] = useState(read);
  useEffect(() => {
    listeners.add(setStatus);
    return () => listeners.delete(setStatus);
  }, []);
  return [status, setVerification];
}
