export const MAX_KYC_FILE_BYTES = 5 * 1024 * 1024;
export const IDENTITY_MIME_TYPES = ["image/jpeg", "image/png"];
export const SUPPORT_MIME_TYPES = [...IDENTITY_MIME_TYPES, "application/pdf"];

// Keep this in sync with VerificationIdentityDocument on the API.
export const DOCUMENTS = [
  { type: "Government ID", back: "required" },
  { type: "Kebele ID Card", back: "required" },
  { type: "Valid Passport", back: "single-sided" },
  { type: "Renewed Driver's License", back: "required" },
];

export const PROVIDER_SUPPORT_FIELDS = [
  { identifier: "cv", type: "CV", label: "CV" },
  { identifier: "qualification-1", type: "QUALIFICATION", label: "Primary Trade Certificate Upload", required: true },
  { identifier: "qualification-2", type: "QUALIFICATION", label: "Secondary / Apprenticeship Document" },
  { identifier: "work-photo-1", type: "WORK_PHOTO", label: "Work photo" },
];

export function backPolicy(type) {
  return DOCUMENTS.find((document) => document.type === type)?.back;
}

export function fileProblem(file, supporting = false) {
  const types = supporting ? SUPPORT_MIME_TYPES : IDENTITY_MIME_TYPES;
  if (!types.includes(file.type)) {
    return supporting ? "Upload a PDF, JPG or PNG file." : "Upload a JPG or PNG image.";
  }
  if (file.size === 0) return "Choose a file that is not empty.";
  if (file.size > MAX_KYC_FILE_BYTES) return "File exceeds the 5 MiB limit.";
  return "";
}

export function identityEvidence({ type, front, back, selfie }) {
  const policy = backPolicy(type);
  if (!policy) throw new Error("Select an identity document type.");
  if (!front) throw new Error("Upload the front of your identity document.");
  if (policy === "required" && !back) throw new Error("Upload the back of your identity document.");
  if (!selfie) throw new Error("Upload a selfie.");
  const items = [{ identifier: "identity-front", type, file: front }];
  if (back && policy !== "single-sided") items.push({ identifier: "identity-back", type, file: back });
  items.push({ identifier: "selfie", type: "SELFIE", file: selfie });
  return items;
}

export function providerVerificationEvidence(identity, support) {
  const items = identityEvidence(identity);
  for (const { identifier, type, required } of PROVIDER_SUPPORT_FIELDS) {
    const file = support[identifier];
    if (required && !file) throw new Error("Please upload your primary trade certificate.");
    if (file) items.push({ identifier, type, file });
  }
  return items;
}

export function verificationAttempts(verification) {
  const attempts = verification?.submissions || [];
  if (verification?.currentSubmissionId === undefined) {
    const [current, ...previous] = attempts;
    return { current, previous };
  }
  const current = attempts.find((attempt) => attempt.id === verification.currentSubmissionId);
  return { current, previous: attempts.filter((attempt) => attempt !== current) };
}

export function verificationFormData(items) {
  const form = new FormData();
  const evidence = items.map(({ identifier, type }) => ({ identifier, type }));
  form.append("metadata", new Blob([JSON.stringify({ evidence })], { type: "application/json" }));
  items.forEach(({ file }) => form.append("files", file, file.name));
  return form;
}

export function currentRejectionReason(verification) {
  if (verification?.status !== "REJECTED") return "";
  return verification.rejectionReason ?? verification.decisionReason ?? "";
}

export function groupEvidence(submission) {
  const evidence = submission?.evidence || [];
  const front = evidence.find((item) => item.identifier === "identity-front");
  const back = evidence.find((item) => item.identifier === "identity-back");
  const selfie = evidence.find((item) => item.identifier === "selfie");
  const identity = [front, back, selfie].filter(Boolean);
  return { front, back, selfie, supporting: evidence.filter((item) => !identity.includes(item)) };
}
