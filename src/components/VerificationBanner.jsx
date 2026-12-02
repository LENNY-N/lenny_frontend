import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Icon from "./Icon.jsx";
import useVerification from "../utils/verification.js";
import { useT } from "../utils/language.js";
import { getCustomerVerification, getProviderVerification, isSubmitted } from "../api/profiles.js";
// Banner that tells the user their verification is missing, pending or rejected, with a link to fix it.
export default function VerificationBanner({ who, action }) {
  const t = useT();
  const [status] = useVerification();
  const [none, setNone] = useState(false);
  useEffect(() => {
    if (status === "approved") return;
    (who === "customer" ? getCustomerVerification() : getProviderVerification())
      .then((v) => setNone(!isSubmitted(v) && !(v && v.status === "REJECTED")))
      .catch(() => {});
  }, [who, status]);
  // Providers fix it in the profile, customers on the verification page.
  const fixLink = who === "provider" ? "/provider/profile" : "/verification";
  return (
    <>
      {status !== "approved" && (
        <div className={`vg-banner vg-banner--${status}`} role="status">
          <Icon name={status === "pending" ? "clock" : "alertTriangle"} size={18} />
          <div>
            <b>
              {none
                ? t("Verify your account")
                : t(status === "pending" ? "Your verification is Pending" : "Your verification was Rejected")}
            </b>
            <p>
              {none
                ? t("Upload your ID to {action}.", { action: t(action) })
                : t(
                    status === "pending"
                      ? "We're reviewing your documents. You can {action} once approved."
                      : "Submit your documents again to {action}.",
                    { action: t(action) },
                  )}
            </p>
          </div>
          <Link to={fixLink}>
            {none ? t("Upload documents") : t(status === "pending" ? "View status" : "Update documents")}
          </Link>
        </div>
      )}
    </>
  );
}
