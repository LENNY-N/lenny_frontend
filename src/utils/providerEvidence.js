import { CERT_TYPES, checkFile, identityItems, identityMissing, needsBack } from "./identityEvidence.js";

export const SUPPORTING_TYPES = ["CV", "CERTIFICATE", "QUALIFICATION", "REFERENCE", "OTHER"];
export const supportingTypeLabel = (type) => ({ CV: "CV / Resume", CERTIFICATE: "Certificate", QUALIFICATION: "Qualification", REFERENCE: "Reference", OTHER: "Other supporting document" })[type] || type;
export const supportingLimit = (identityType) => 10 - (needsBack(identityType) ? 3 : 2);
export const verificationDocuments = (evidence = []) =>
  (evidence || []).filter((item) => !["WORK_PHOTO", "PORTFOLIO"].includes(String(item.type || "").toUpperCase()));

export function supportingFileProblem(file) {
  if (!file || file.size <= 0) return "The selected file is empty.";
  return checkFile(file, CERT_TYPES);
}

export function providerVerificationItems(identity, supporting) {
  const missing = identityMissing(identity);
  if (missing) throw new Error(missing);
  if (supporting.length > supportingLimit(identity.type)) throw new Error("Too many supporting documents. Remove a file before submitting.");
  for (const item of supporting) {
    if (!SUPPORTING_TYPES.includes(item.type)) throw new Error("Choose a supporting document type.");
    const problem = supportingFileProblem(item.file);
    if (problem) throw new Error(problem);
  }
  const items = [...identityItems(identity), ...supporting];
  if (items.some((item) => !/^[A-Za-z0-9_-]{1,100}$/.test(item.identifier)) || new Set(items.map((item) => item.identifier)).size !== items.length)
    throw new Error("Document identifiers must be unique.");
  return items;
}

// Only the acknowledged current submission can prove that these files arrived.
export function confirmProviderEvidence(response, items) {
  const current = response?.currentSubmissionId
    ? response.submissions?.find((submission) => submission.id === response.currentSubmissionId) : null;
  if (!current || items.some((item) => !current.evidence?.some((evidence) =>
    evidence.identifier === item.identifier && evidence.type === item.type))) {
    throw new Error("Some documents were not confirmed. Please check your verification before continuing.");
  }
  return response;
}
