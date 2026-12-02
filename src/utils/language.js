import { useEffect, useState } from "react";
import { DICT } from "../data/translations.js";
import { AM } from "../data/am.js";
// The chosen language is saved in the browser.
const KEY = "lenny-language";
// Components waiting for a language change.
const listeners = new Set();
// Reads the saved language. English is the default.
function read() {
  try {
    return localStorage.getItem(KEY) === "am" ? "am" : "en";
  } catch (e) {
    return "en";
  }
}
// The language right now.
let current = read();
if (typeof document !== "undefined") document.documentElement.lang = current;
// Changes the language, saves it, sets the page language, and updates all components.
function setLanguage(next) {
  current = next === "am" ? "am" : "en";
  try {
    localStorage.setItem(KEY, current);
  } catch (e) {}
  if (typeof document !== "undefined") document.documentElement.lang = current;
  listeners.forEach((fn) => fn(current));
}
// Hook that gives [language, setLanguage].
export default function useLanguage() {
  const [lang, set] = useState(current);
  useEffect(() => {
    listeners.add(set);
    set(current);
    return () => listeners.delete(set);
  }, []);
  return [lang, setLanguage];
}
// Hook for translating. t("Some text") gives the Amharic text when the language is Amharic. If there is no translation it shows the English.
export function useT() {
  const [lang] = useLanguage();
  // Looks for one exact text in the dictionaries.
  const one = (key) => (lang === "am" && (DICT.am[key] || AM[key])) || DICT.en[key] || key;
  // Tries the exact text first. If it is not found, it tries the parts of the text (like Sub-city names, ETB, hours and days).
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
  // The t function. {name} in the text is replaced with a value from vars.
  return (key, vars) => {
    const out = pick(key);
    if (!vars || typeof out !== "string") return out;
    return out.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
  };
}
export { useLanguage };
