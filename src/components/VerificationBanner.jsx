import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Icon from "./Icon.jsx";
import useVerification from "../utils/verification.js";
import { useT } from "../utils/language.js";
import { getCustomerVerification, getProviderVerification, isSubmitted } from "../api/profiles.js";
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
  const fixLink = who === "provider" ? "/onboarding/provider/verify" : "/verification";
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
                ? t("Upload a government ID. Until you are Approved you cannot {action}.", { action: t(action) })
                : t(
                    status === "pending"
                      ? "A LENNY administrator is reviewing your documents. You can still browse and edit your profile, but you cannot {action} until you are Approved."
                      : "Please check the feedback from LENNY and submit your documents again. Until you are Approved you cannot {action}.",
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
