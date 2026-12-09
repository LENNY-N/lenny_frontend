// Messages for the error codes the backend can send when posting a job or accepting a proposal.
const TEXT = {
  CUSTOMER_NOT_MARKETPLACE_ELIGIBLE: "Your account must be verified before you can do this.",
  PROVIDER_NOT_MARKETPLACE_ELIGIBLE:
    "This provider can't take this job.",
  INVALID_BUDGET_RANGE: "The highest budget must be at least the lowest budget.",
  INVALID_SERVICE_DATE: "Choose a date that is today or later.",
  INVALID_REQUEST_STATE: "This job can no longer be changed.",
  REQUEST_NOT_FOUND: "This job was not found.",
  BOOKING_UNAVAILABLE: "This booking is no longer available.",
  BOOKING_RESCHEDULE_NOT_FOUND: "This time change request was not found.",
  PROPOSAL_NOT_PENDING: "This proposal is no longer pending.",
  INVALID_CBE_PAYMENT_DETAILS:
    "Enter a valid account number and FT reference.",
  CBE_PAYMENT_SUBMISSION_LIMIT: "Too many payment submissions. Try again later.",
  POSTING_FEE_ALREADY_PAID: "The Posting Fee for this job is already paid.",
  PROVIDER_NOT_AVAILABLE:
    "The provider is not available at that time.",
  INVALID_VERIFICATION_EVIDENCE:
    "Check your documents and try again.",
  UPLOAD_TOO_LARGE: "File is too large. Max 5 MB.",
  UNSUPPORTED_UPLOAD_TYPE: "Use a JPG or PNG file.",
  CONTACT_INFO_NOT_ALLOWED:
    "Phone numbers, emails and links can be shared after the booking is confirmed.",
  INTERACTION_BLOCKED: "You can't send messages in this conversation because one of you has blocked the other.",
  CONVERSATION_CLOSED: "This conversation is closed.",
  MESSAGE_IDEMPOTENCY_CONFLICT: "That message was already sent with different text. Edit it and send again.",
  PAYMENT_PROVIDER_UNAVAILABLE: "Online payment is unavailable. Your job is saved as a draft.",
};
// Messages for when the bank transfer check fails.
export const FEE_FAILURE = {
  CBE_RECEIPT_MISMATCH:
    "We couldn't match your transfer. Check the details and try again.",
  CBE_RECEIPT_UNAVAILABLE: "Receipt not found yet. Check the FT reference.",
  REQUEST_NOT_AWAITING_PAYMENT: "No Posting Fee is due for this job.",
};
// Gives the message for an error. If we have no message for that code, it shows the one from the backend.
export function requestError(e, t) {
  if (e && TEXT[e.code]) return t(TEXT[e.code]);
  return (e && e.message && t(e.message)) || t("Something went wrong. Try again.");
}
