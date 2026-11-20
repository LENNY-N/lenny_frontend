import { useEffect, useState } from "react";
import { DICT } from "../data/translations.js";
import { AM } from "../data/am.js";
const KEY = "lenny-language";
const listeners = new Set();
function read() {
  try {
    return localStorage.getItem(KEY) === "am" ? "am" : "en";
  } catch (e) {
    return "en";
  }
}
let current = read();
if (typeof document !== "undefined") document.documentElement.lang = current;
function setLanguage(next) {
  current = next === "am" ? "am" : "en";
  try {
    localStorage.setItem(KEY, current);
  } catch (e) {}
  if (typeof document !== "undefined") document.documentElement.lang = current;
  listeners.forEach((fn) => fn(current));
}
export default function useLanguage() {
  const [lang, set] = useState(current);
  useEffect(() => {
    listeners.add(set);
    set(current);
    return () => listeners.delete(set);
  }, []);
  return [lang, setLanguage];
}
export function useT() {
  const [lang] = useLanguage();
  const one = (key) => (lang === "am" && (DICT.am[key] || AM[key])) || DICT.en[key] || key;
  const pick = (key) => {
    const hit = one(key);
    if (hit !== key || lang !== "am" || typeof key !== "string") return hit;
    if (key.includes(" · ")) return key.split(" · ").map(pick).join(" · ");
    const loose = key
      .replace(/^([A-Za-z][A-Za-z -]*), Woreda (\d+)$/, (m, c, n) => one(c) + "፣ ወረዳ " + n)
      .replace(/^([A-Za-z][A-Za-z]*) Sub-?[cC]ity$/, (m, c) => one(c) + " ክፍለ ከተማ")
      .replace(/\bETB\b/g, "ብር")
      .replace(/^Budget /, "በጀት ")
      .replace(/^(\d+) Hours?$/, "$1 ሰዓት")
      .replace(/^(\d+) Days?$/, "$1 ቀን")
      .replace(/^([\d.]+) ★ \((\d+) bookings\)$/, "$1 ★ ($2 ቦታ ማስያዞች)")
      .replace(/^(\d+) reviews?$/, "$1 ግምገማዎች");
    return loose;
  };
  return (key, vars) => {
    const out = pick(key);
    if (!vars || typeof out !== "string") return out;
    return out.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
  };
}
export { useLanguage };
