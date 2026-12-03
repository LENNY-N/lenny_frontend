import { useEffect } from "react";
import useRefresh from "./useRefresh.js";
import { setVerification } from "./verification.js";
import { getCustomerVerification, getProviderVerification } from "../api/profiles.js";
// The values the screens use for the verification status.
const MAP = { APPROVED: "approved", PENDING: "pending", REJECTED: "rejected" };
// Keeps the saved verification status in step with the backend. When the admin approves or rejects the ID,
// the banners and buttons change by themselves, without a new login. who is "customer" or "provider".
export default function useVerificationSync(who) {
  const run = () =>
    (who === "customer" ? getCustomerVerification() : getProviderVerification())
      .then((v) => {
        const next = v && MAP[String(v.status).toUpperCase()];
        if (next) setVerification(next);
      })
      .catch(() => {});
  useEffect(() => {
    run();
  }, [who]);
  useRefresh(run);
}
