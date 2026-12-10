import { test } from "node:test";
import assert from "node:assert/strict";
import { providerVerificationItems, supportingLimit, supportingFileProblem, verificationDocuments, confirmProviderEvidence } from "../src/utils/providerEvidence.js";

const file = (name = "cv.pdf", type = "application/pdf", size = 4) => new File([new Uint8Array(size)], name, { type });
const identity = (type = "Government ID") => ({ type, front: file("front.png", "image/png"), back: file("back.png", "image/png"), selfie: file("selfie.png", "image/png") });
const support = (type, number = 1) => ({ identifier: `support-${number}`, type, file: file() });
const receipt = (items) => ({ currentSubmissionId: "current", submissions: [{ id: "current", evidence: items.map(({ identifier, type }) => ({ identifier, type })) }] });

test("supporting documents are optional and all identity files remain required", () => {
  assert.equal(providerVerificationItems(identity(), []).length, 3);
  assert.equal(providerVerificationItems(identity("Valid Passport"), []).length, 2);
  assert.throws(() => providerVerificationItems({ ...identity(), selfie: null }, []), /selfie/);
});
test("multiple certificates, CVs and other supporting types keep unique ordered metadata", () => {
  const docs = [support("CV"), support("CERTIFICATE", 2), support("CERTIFICATE", 3), support("QUALIFICATION", 4), support("REFERENCE", 5), support("OTHER", 6)];
  const items = providerVerificationItems(identity(), docs);
  assert.deepEqual(items.slice(3), docs);
  assert.equal(items.length, 9);
  assert.throws(() => providerVerificationItems(identity(), [docs[0], docs[0]]), /unique/);
});
test("ten-file total includes the correct identity and selfie reservation", () => {
  assert.equal(supportingLimit("Government ID"), 7);
  assert.equal(supportingLimit("Valid Passport"), 8);
  const docs = Array.from({ length: 8 }, (_, i) => support("CERTIFICATE", i));
  assert.equal(providerVerificationItems(identity("Valid Passport"), docs).length, 10);
  assert.throws(() => providerVerificationItems(identity(), docs), /Too many/);
});
test("empty, oversized and unsupported files are rejected without mutating selected files", () => {
  assert.match(supportingFileProblem(file("empty.pdf", "application/pdf", 0)), /empty/);
  assert.match(supportingFileProblem(file("large.pdf", "application/pdf", 5 * 1024 * 1024 + 1)), /large/);
  assert.match(supportingFileProblem(file("resume.exe", "application/octet-stream")), /PDF/);
  assert.equal(supportingFileProblem(file("certificate.png", "image/png")), "");
});
test("portfolio projects and work photos cannot be submitted as supporting documents", () => {
  for (const type of ["PORTFOLIO", "WORK_PHOTO"]) assert.throws(() => providerVerificationItems(identity(), [support(type)]), /type/);
  const docs = [support("CV"), support("PORTFOLIO", 2), support("WORK_PHOTO", 3), support("CERTIFICATE", 4)];
  assert.deepEqual(verificationDocuments(docs).map((item) => item.type), ["CV", "CERTIFICATE"]);
  assert.deepEqual(verificationDocuments(null), []);
});

test("Amharic document names are preserved without being used as multipart identifiers", () => {
  const resume = { ...support("CV"), file: file("የሕይወት-ታሪክ.pdf") };
  const item = providerVerificationItems(identity(), [resume]).at(-1);
  assert.equal(item.file.name, "የሕይወት-ታሪክ.pdf");
  assert.match(item.identifier, /^[A-Za-z0-9_-]+$/);
});
test("only current submission acknowledgements confirm every selected file", () => {
  const items = providerVerificationItems(identity(), [support("CV"), support("CERTIFICATE", 2)]);
  assert.equal(confirmProviderEvidence(receipt(items), items).currentSubmissionId, "current");
  const missing = receipt(items.slice(0, 3));
  missing.submissions.push({ id: "old", evidence: items });
  assert.throws(() => confirmProviderEvidence(missing, items), /not confirmed/);
  const wrongType = receipt(items);
  wrongType.submissions[0].evidence[3].type = "OTHER";
  assert.throws(() => confirmProviderEvidence(wrongType, items), /not confirmed/);
  assert.throws(() => confirmProviderEvidence({ submissions: [{ id: "old", evidence: items }] }, items), /not confirmed/);
});
