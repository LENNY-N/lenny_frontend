import { useEffect, useState } from "react";
// Verification status of the user, saved in the browser.
const KEY = "lenny-verification";
// The three values we accept.
const STATUSES = ["approved", "pending", "rejected"];
const listeners = new Set();
// Reads the saved status.
function read() {
  try {
    const v = localStorage.getItem(KEY);
    return STATUSES.includes(v) ? v : "approved";
  } catch (e) {
    return "approved";
  }
}
// Saves the status and updates the components that show it.
export function setVerification(value) {
  try {
    localStorage.setItem(KEY, value);
  } catch (e) {}
  listeners.forEach((fn) => fn(value));
}
// Hook that gives the status and the setter.
export default function useVerification() {
  const [status, setStatus] = useState(read);
  useEffect(() => {
    listeners.add(setStatus);
    return () => listeners.delete(setStatus);
  }, []);
  return [status, setVerification];
}
