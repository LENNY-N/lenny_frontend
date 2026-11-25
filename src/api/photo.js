import { useEffect, useState } from "react";
import { api, fetchProtectedBlob, getTokens, BASE, ApiError } from "./client.js";
let current = "";
let loaded = false;
const listeners = new Set();
const publish = (url) => {
  if (current && current !== url) URL.revokeObjectURL(current);
  current = url;
  loaded = true;
  listeners.forEach((fn) => fn(url));
};
export function resetOwnPhoto() {
  publish("");
  loaded = false;
}
export const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
export const PHOTO_TYPES = ["image/jpeg", "image/png"];
export const publicPhotoSrc = (path) => (path ? (path.startsWith("http") ? path : BASE + path) : "");
export async function loadOwnPhoto() {
  if (!getTokens()) return publish("");
  try {
    publish(URL.createObjectURL(await fetchProtectedBlob("/me/profile-photo")));
  } catch (e) {
    publish("");
  }
}
export async function uploadPhoto(file) {
  const form = new FormData();
  form.append("file", file, file.name);
  await api("/me/profile-photo", { method: "PUT", body: form });
  await loadOwnPhoto();
}
export async function removePhoto() {
  await api("/me/profile-photo", { method: "DELETE" });
  publish("");
}
export function photoError(err, t) {
  if (err instanceof ApiError) {
    if (err.code === "PROFILE_PHOTO_TOO_LARGE") return t("Photo is larger than 10 MB.");
    if (err.code === "PROFILE_PHOTO_UNSUPPORTED_TYPE") return t("Use a JPG or PNG photo.");
    if (err.code === "PROFILE_PHOTO_INVALID") return t("This photo could not be used. Try another one.");
    if (err.status === 404 || err.code === "PROFILE_PHOTO_NOT_FOUND")
      return t("Save your profile first, then add a photo.");
    return err.message;
  }
  return t("Something went wrong. Try again.");
}
export function useOwnPhoto() {
  const [url, setUrl] = useState(current);
  useEffect(() => {
    listeners.add(setUrl);
    if (!loaded) loadOwnPhoto();
    return () => listeners.delete(setUrl);
  }, []);
  return url;
}
