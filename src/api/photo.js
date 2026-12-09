import { useEffect, useState } from "react";
import { api, fetchProtectedBlob, getTokens, BASE, ApiError } from "./client.js";
// The profile photo of the logged in user is kept here, so every page shows the same one.
let current = "";
// True after the photo was asked from the backend once.
let loaded = false;
let generation = 0;
// Components that want to know when the photo changes.
const listeners = new Set();
// Saves the new photo, frees the old one from memory, and tells every listening component.
const publish = (url) => {
  if (current && current !== url) URL.revokeObjectURL(current);
  current = url;
  loaded = true;
  listeners.forEach((fn) => fn(url));
};
// Called on logout so the next user does not see the old photo.
export function resetOwnPhoto() {
  generation++;
  publish("");
  loaded = false;
}
// Biggest photo we accept, 10 MB (same as the backend).
export const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
// Only JPG and PNG are allowed.
export const PHOTO_TYPES = ["image/jpeg", "image/png"];
// Builds the full link for a photo that is public, like a provider photo.
export const publicPhotoSrc = (path) => (path ? (path.startsWith("http") ? path : BASE + path) : "");
// Downloads the user photo with the token and makes a local link for it.
export async function loadOwnPhoto() {
  if (!getTokens()) return publish("");
  const version = generation;
  try {
    const blob = await fetchProtectedBlob("/me/profile-photo");
    if (version === generation) publish(URL.createObjectURL(blob));
  } catch (e) {
    if (version === generation) publish("");
  }
}
// Sends the photo as form data, then loads it again so the screen updates.
export async function uploadPhoto(file) {
  const form = new FormData();
  form.append("file", file, file.name);
  await api("/me/profile-photo", { method: "PUT", body: form });
  await loadOwnPhoto();
}
// Deletes the photo on the backend and clears it on the screen.
export async function removePhoto() {
  await api("/me/profile-photo", { method: "DELETE" });
  generation++;
  publish("");
}
// Turns the backend error code into a message the user can read, in the chosen language.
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
// Hook for components. Gives the current photo link and updates when the photo changes.
export function useOwnPhoto() {
  const [url, setUrl] = useState(current);
  useEffect(() => {
    listeners.add(setUrl);
    if (!loaded) loadOwnPhoto();
    return () => listeners.delete(setUrl);
  }, []);
  return url;
}
