const TEXT = {
  CUSTOMER_NOT_MARKETPLACE_ELIGIBLE: "Your account must be verified before you can do this.",
  PROVIDER_NOT_MARKETPLACE_ELIGIBLE:
    "This provider cannot take this job. They must be approved, serve the job's area and offer this service.",
  INVALID_BUDGET_RANGE: "The highest budget must be at least the lowest budget.",
  INVALID_SERVICE_DATE: "Choose a date that is today or later.",
  INVALID_REQUEST_STATE: "This job can no longer be changed this way. Refresh the page.",
  REQUEST_NOT_FOUND: "This job was not found.",
  PROPOSAL_NOT_PENDING: "This proposal is no longer pending.",
  INVALID_CBE_PAYMENT_DETAILS:
    "Enter your 13-digit CBE account number and the FT reference from your transfer receipt.",
  CBE_PAYMENT_SUBMISSION_LIMIT: "Too many payment submissions. Try again later.",
  POSTING_FEE_ALREADY_PAID: "The Posting Fee for this job is already paid.",
  PROVIDER_NOT_AVAILABLE:
    "The provider is not available at that time. Choose a time inside their weekly availability, on a single day, in Ethiopia time.",
  PAYMENT_PROVIDER_UNAVAILABLE: "Online payment is not available yet. Your job is saved as a draft in My Jobs.",
};
export const FEE_FAILURE = {
  CBE_RECEIPT_MISMATCH:
    "We could not match your transfer. Check the account number, the FT reference, the amount and the receiver, then try again.",
  CBE_RECEIPT_UNAVAILABLE: "We could not find your transfer receipt yet. Check the FT reference and try again.",
  REQUEST_NOT_AWAITING_PAYMENT: "This job is not waiting for a Posting Fee. Refresh the page.",
};
export function requestError(e, t) {
  if (e && TEXT[e.code]) return t(TEXT[e.code]);
  return (e && e.message) || t("Something went wrong. Try again.");
}
