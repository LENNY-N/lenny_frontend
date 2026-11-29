import { verificationAttempts } from "./kyc.js";

export function createVerificationReviewLoader(getVerification) {
  let current;
  let submitting;
  let displayed;
  return {
    async show(id, onReady, onError) {
      const request = Symbol();
      current = request;
      displayed = undefined;
      try {
        const verification = await getVerification(id);
        if (current === request) {
          displayed = verification;
          onReady(verification);
        }
      } catch (error) {
        if (current === request) onError(error);
      }
    },
    async submit(verification, draft, persist, { onStart, onSuccess, onError, onFinish }) {
      const decision = decisionForCurrentAttempt(verification, draft);
      const review = current;
      if (!decision || !review || displayed !== verification || submitting === review) return;
      submitting = review;
      onStart();
      try {
        await persist(decision);
        if (current === review) onSuccess(decision);
      } catch (error) {
        if (current === review) onError(error);
      } finally {
        if (submitting === review) submitting = undefined;
        if (current === review) onFinish();
      }
    },
    cancel() {
      current = undefined;
      displayed = undefined;
    },
  };
}

export function verificationDecisionTarget(verification) {
  const submissionId = verificationAttempts(verification).current?.id;
  if (verification?.status !== "PENDING" || !verification.id || !submissionId) return null;
  return { verificationId: verification.id, submissionId };
}

export function decisionForCurrentAttempt(verification, draft) {
  const target = verificationDecisionTarget(verification);
  if (!target || draft?.verificationId !== target.verificationId || draft.submissionId !== target.submissionId) return null;
  return draft;
}
