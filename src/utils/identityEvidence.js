// Rules for the ID documents, taken from the backend's verification contract.
// The exact names the backend accepts for the identity document type.
export const ID_TYPES = ["Government ID", "Kebele ID Card", "Valid Passport", "Renewed Driver's License"];
// Biggest file the backend accepts (5 MiB).
export const MAX_BYTES = 5 * 1024 * 1024;
// Identity photos and the selfie must be JPG or PNG.
export const IMAGE_TYPES = ["image/jpeg", "image/png"];
// Certificates can also be a PDF.
export const CERT_TYPES = ["image/jpeg", "image/png", "application/pdf"];
// Only a passport has no back page.
export const needsBack = (type) => type !== "Valid Passport";
// Gives a message if the file is the wrong type or too big, otherwise an empty text.
export function checkFile(file, allowed) {
  if (!allowed.includes(file.type)) {
    return allowed.includes("application/pdf") ? "Upload a PDF, JPG or PNG file." : "Upload a JPG or PNG file.";
  }
  if (file.size > MAX_BYTES) return "File is too large. Max 5 MB.";
  return "";
}
// Says what is still missing, or an empty text when the identity part is complete.
export function identityMissing(v) {
  if (!v.front) return "Upload the front of your ID.";
  if (needsBack(v.type) && !v.back) return "Upload the back of your ID.";
  if (!v.selfie) return "Upload a selfie.";
  return "";
}
// Turns the chosen files into the list the backend wants. The names must be exactly these.
export function identityItems(v) {
  const items = [{ file: v.front, identifier: "identity-front", type: v.type }];
  if (needsBack(v.type)) items.push({ file: v.back, identifier: "identity-back", type: v.type });
  items.push({ file: v.selfie, identifier: "selfie", type: "SELFIE" });
  return items;
}
export const emptyIdentity = () => ({ type: ID_TYPES[0], front: null, back: null, selfie: null });
