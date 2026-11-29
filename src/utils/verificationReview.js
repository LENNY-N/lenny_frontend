export function createVerificationReviewLoader(getVerification) {
  let current;
  return {
    async show(id, onReady, onError) {
      const request = Symbol();
      current = request;
      try {
        const verification = await getVerification(id);
        if (current === request) onReady(verification);
      } catch (error) {
        if (current === request) onError(error);
      }
    },
    cancel() {
      current = undefined;
    },
  };
}

export function verificationDecisionTarget(verification) {
  const submissionId = verification?.submissions?.[0]?.id;
  if (verification?.status !== "PENDING" || !verification.id || !submissionId) return null;
  return { verificationId: verification.id, submissionId };
}

export function decisionForCurrentAttempt(verification, draft) {
  const target = verificationDecisionTarget(verification);
  if (!target || draft?.verificationId !== target.verificationId || draft.submissionId !== target.submissionId) return null;
  return draft;
}
