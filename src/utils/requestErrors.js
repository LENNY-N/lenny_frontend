const TEXT = {
  CUSTOMER_NOT_MARKETPLACE_ELIGIBLE: "Your account must be verified before you can do this.",
  PROVIDER_NOT_MARKETPLACE_ELIGIBLE: "This provider is not available for new invitations.",
  INVALID_BUDGET_RANGE: "The highest budget must be at least the lowest budget.",
  INVALID_SERVICE_DATE: "Choose a date that is today or later.",
  INVALID_REQUEST_STATE: "This job can no longer be changed this way. Refresh the page.",
  REQUEST_NOT_FOUND: "This job was not found.",
  PROPOSAL_NOT_PENDING: "This proposal is no longer pending.",
  PAYMENT_PROVIDER_UNAVAILABLE: "Online payment is not available yet. Your job is saved as a draft in My Jobs.",
};
export function requestError(e, t) {
  if (e && TEXT[e.code]) return t(TEXT[e.code]);
  return (e && e.message) || t("Something went wrong. Try again.");
}
