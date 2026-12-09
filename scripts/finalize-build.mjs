import { readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { loadEnv } from "vite";

// Hash the exact bootstrap emitted by Vite. Never permit arbitrary inline scripts.
const file = new URL("../dist/index.html", import.meta.url);
// HTML parsers normalize CRLF to LF before CSP hashes are checked.
let html = (await readFile(file, "utf8")).replace(/\r\n?/g, "\n");
const env = loadEnv("production", process.cwd(), "VITE_");
const backend = new URL(process.env.VITE_API_URL || env.VITE_API_URL || "https://lenny.tera.et");
if (!["http:", "https:"].includes(backend.protocol) || backend.username || backend.password)
  throw new Error("VITE_API_URL must be an HTTP(S) backend URL without credentials.");
const hashes = [...html.matchAll(/<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)]
  .map(match => "'sha256-" + createHash("sha256").update(match[1]).digest("base64") + "'");
const policy = [
  "default-src 'self'",
  "script-src 'self' " + hashes.join(" ") + " https://accounts.google.com/gsi/client",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://accounts.google.com/gsi/style",
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data: blob: https:",
  "connect-src 'self' " + backend.origin + " https://accounts.google.com",
  "frame-src 'self' blob: https://accounts.google.com https://www.google.com https://maps.google.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self' https://accounts.google.com",
].join("; ");
html = html.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>\s*/i, "")
  .replace('<meta charset="UTF-8" />', '<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="' + policy + '" />');
await writeFile(file, html);
console.log("Production CSP applied; inline bootstrap authorized by SHA-256.");
