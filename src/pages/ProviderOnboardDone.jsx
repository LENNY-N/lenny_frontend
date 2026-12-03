import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Icon from "../components/Icon.jsx";
import { OnbProgress } from "../components/OnboardingLayout.jsx";
import { useT } from "../utils/language.js";
import { api } from "../api/client.js";
import { getProviderVerification, isSubmitted } from "../api/profiles.js";
import useRefresh from "../utils/useRefresh.js";

// Last onboarding page. It says the account is waiting for review.
export default function ProviderOnboardDone() {
  const t = useT();
  const [state, setState] = useState({ loaded: false, status: "NONE", providerId: null });

  // Loads the verification status. When the admin approves, the label changes by itself.
  const load = (alive = () => true) =>
    Promise.all([getProviderVerification().catch(() => null), api("/providers/me/profile").catch(() => null)]).then(
      ([v, profile]) => {
        if (!alive()) return;
        const status = v && v.status === "APPROVED" ? "APPROVED" : isSubmitted(v) ? "PENDING" : "NONE";
        setState({ loaded: true, status, providerId: profile && profile.providerId });
      },
    );
  useEffect(() => {
    let live = true;
    load(() => live);
    return () => {
      live = false;
    };
  }, []);
  useRefresh(() => load());

  const label = {
    APPROVED: "Verification: Approved",
    PENDING: "Verification: Pending",
    NONE: "Verification: Not submitted yet",
  }[state.status];

  return (
    <div className="od">
      <section className="od-prog">
        <p>
          <span>
            <em>{t("STEP 4 OF 4")}</em> {t("Onboarding Finalized")}
          </span>
          <b>
            <Icon name="checkCircle" size={13} />
            {t("100% Completed")}
          </b>
        </p>
        <OnbProgress current={5} labels={["Profile", "Credentials", "Rates & Area", "Vetting Desk"]} numbered={false} />
      </section>
      <section className="od-hero">
        <span className="od-tick">
          <Icon name="checkCircle" size={44} />
        </span>
        <h1>{t("ob.doneTitle")}</h1>
        <p>{t("Your professional profile has been saved.")}</p>
        {state.loaded && (
          <span className="od-pending">
            <Icon name="hourglass" size={15} />
            <b>{t(label)}</b>
          </span>
        )}
        {state.loaded && state.status !== "APPROVED" && (
          <div className="od-note">
            <span>
              <Icon name="info" size={16} />
            </span>
            <div>
              <h4>{t("Platform Access Note")}</h4>
              <p>
                {t(
                  "You can verify later. Until you're Approved, you can't send proposals or receive invitations.",
                )}
              </p>
            </div>
          </div>
        )}
        <div className="od-btns">
          <Link to="/provider" className="od-go">
            {t("Go to Provider Dashboard")}
            <Icon name="arrowRight" size={15} />
          </Link>
          {state.status === "NONE" && (
            <Link to="/onboarding/provider/verify" className="od-view">
              <Icon name="upload" size={15} />
              {t("Upload documents")}
            </Link>
          )}
          {state.status === "APPROVED" && state.providerId && (
            <Link to={`/providers/${state.providerId}`} className="od-view">
              <Icon name="eye" size={15} />
              {t("View My Public Profile")}
            </Link>
          )}
        </div>
      </section>
    </div>
  );
}
