import assert from "node:assert/strict";
import { File } from "node:buffer";
import test from "node:test";
import {
  DOCUMENTS, MAX_KYC_FILE_BYTES, currentRejectionReason, fileProblem, groupEvidence,
  identityEvidence, verificationFormData,
} from "../src/utils/kyc.js";

const file = (name, type) => new File(["fixture"], name, { type });
const front = file("front.jpg", "image/jpeg");
const back = file("back.png", "image/png");
const selfie = file("selfie.jpg", "image/jpeg");
const cv = file("cv.pdf", "application/pdf");

test("customer and provider multipart preserve identifiers, types, and file order", async () => {
  const customer = identityEvidence({ type: "Valid Passport", front, selfie });
  const provider = [
    ...identityEvidence({ type: "Renewed Driver's License", front, back, selfie }),
    { identifier: "cv", type: "CV", file: cv },
  ];
  for (const items of [customer, provider]) {
    const form = verificationFormData(items);
    assert.equal(form.get("metadata").type, "application/json");
    assert.deepEqual(JSON.parse(await form.get("metadata").text()).evidence,
      items.map(({ identifier, type }) => ({ identifier, type })));
    assert.deepEqual(form.getAll("files").map(({ name }) => name), items.map(({ file }) => file.name));
  }
  assert.deepEqual(customer.map(({ identifier }) => identifier), ["identity-front", "selfie"]);
  assert.deepEqual(provider.map(({ identifier }) => identifier), ["identity-front", "identity-back", "selfie", "cv"]);
});

test("back and selfie requirements follow the selected document", () => {
  for (const { type, back: policy } of DOCUMENTS) {
    if (policy === "required") assert.throws(() => identityEvidence({ type, front, selfie }), /back/);
    assert.throws(() => identityEvidence({ type, front, back }), /selfie/);
  }
  assert.equal(identityEvidence({ type: "Valid Passport", front, back, selfie }).length, 2);
});

test("file validation distinguishes identity images and supporting PDFs", () => {
  assert.ok(fileProblem(cv));
  assert.equal(fileProblem(cv, true), "");
  assert.equal(fileProblem({ type: "image/png", size: MAX_KYC_FILE_BYTES }), "");
  assert.ok(fileProblem({ type: "image/png", size: MAX_KYC_FILE_BYTES + 1 }));
  assert.ok(fileProblem({ type: "image/png", size: 0 }));
});

test("current rejection and identity grouping stay scoped to the current attempt", () => {
  assert.equal(currentRejectionReason({ status: "REJECTED", rejectionReason: "Rescan" }), "Rescan");
  assert.equal(currentRejectionReason({ status: "REJECTED", decisionReason: "Legacy reason" }), "Legacy reason");
  assert.equal(currentRejectionReason({ status: "PENDING", decisions: [{ reason: "Old reason" }] }), "");
  const legacy = { identifier: "identity-1", type: "Identity evidence" };
  assert.deepEqual(groupEvidence({ evidence: [legacy] }), {
    front: undefined, back: undefined, selfie: undefined, supporting: [legacy],
  });
});
