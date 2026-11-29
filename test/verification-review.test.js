import assert from "node:assert/strict";
import test from "node:test";
import {
  createVerificationReviewLoader, decisionForCurrentAttempt, verificationDecisionTarget,
} from "../src/utils/verificationReview.js";

function deferred() {
  let resolve, reject;
  const result = new Promise((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });
  return { result, resolve, reject };
}

const applicant = (id, attempt) => ({ id, status: "PENDING", submissions: [{ id: attempt }] });

test("a late detail response cannot replace the reviewed record or receive its draft", async () => {
  const older = deferred();
  const newer = deferred();
  const a = applicant("A", "attempt-A");
  const b = applicant("B", "attempt-B");
  const loader = createVerificationReviewLoader((id) => id === "A" ? older.result : newer.result);
  let visible;
  const ready = (value) => { visible = value; };
  const loadingA = loader.show("A", ready, assert.fail);
  const loadingB = loader.show("B", ready, assert.fail);
  newer.resolve(b);
  await loadingB;
  const draft = { ...verificationDecisionTarget(visible), decision: "REJECTED", reason: "Retake the picture" };
  older.resolve(a);
  await loadingA;

  assert.equal(visible, b);
  assert.deepEqual(decisionForCurrentAttempt(visible, draft), {
    verificationId: "B", submissionId: "attempt-B", decision: "REJECTED", reason: "Retake the picture",
  });
  assert.equal(decisionForCurrentAttempt(a, draft), null);
  assert.equal(decisionForCurrentAttempt(applicant("B", "new-B"), draft), null);
  assert.equal(decisionForCurrentAttempt({ ...b, status: "REJECTED" }, draft), null);
});

test("cancelled requests cannot update state and only current detail failures are shown", async () => {
  const cancelled = deferred();
  const failed = deferred();
  const loader = createVerificationReviewLoader((id) => id === "A" ? cancelled.result : failed.result);
  const cancelledLoad = loader.show("A", assert.fail, assert.fail);
  loader.cancel();
  cancelled.resolve(applicant("A", "attempt-A"));
  await cancelledLoad;
  let visibleError;
  const currentLoad = loader.show("B", assert.fail, (error) => { visibleError = error; });
  failed.reject(new Error("Details could not load"));
  await currentLoad;
  assert.equal(visibleError.message, "Details could not load");
});

test("review finds the authoritative attempt and leaves an ambiguous record undecidable", () => {
  const record = { ...applicant("A", "old"), currentSubmissionId: "new", submissions: [{ id: "old" }, { id: "new" }] };
  assert.deepEqual(verificationDecisionTarget(record), { verificationId: "A", submissionId: "new" });
  assert.equal(verificationDecisionTarget({ ...record, currentSubmissionId: null }), null);
});

for (const outcome of ["resolve", "reject"]) {
  test(`late decision ${outcome} cannot update another review or a reopened instance`, async () => {
    const a = applicant("A", "attempt-A");
    const b = applicant("B", "attempt-B");
    const loader = createVerificationReviewLoader(async (id) => id === "A" ? a : b);
    await loader.show("A", () => {}, assert.fail);
    const decision = { ...verificationDecisionTarget(a), decision: "APPROVED", reason: "Verified document" };
    const response = deferred();
    const payloads = [];
    const handlers = { onStart() {}, onSuccess: assert.fail, onError: assert.fail, onFinish: assert.fail };
    const persist = (payload) => { payloads.push(payload); return response.result; };
    const pending = loader.submit(a, decision, persist, handlers);
    await loader.submit(a, decision, persist, handlers);
    loader.cancel();
    await loader.show(outcome === "resolve" ? "B" : "A", () => {}, assert.fail);
    response[outcome](new Error("Earlier review"));
    await pending;
    assert.deepEqual(payloads, [decision]);
  });
}

test("an outdated list response cannot replace rows for a newer filter", async () => {
  const older = deferred();
  const newer = deferred();
  const loader = createVerificationReviewLoader((filter) => filter === "pending" ? older.result : newer.result);
  let rows;
  const pending = loader.show("pending", assert.fail, assert.fail);
  const approved = loader.show("approved", (loaded) => { rows = loaded; }, assert.fail);
  newer.resolve(["approved"]);
  older.resolve(["pending"]);
  await Promise.all([pending, approved]);
  assert.deepEqual(rows, ["approved"]);
});
