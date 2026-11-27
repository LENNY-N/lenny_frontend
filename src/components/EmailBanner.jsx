import { useEffect } from "react";
import Icon from "./Icon.jsx";
import EmailCode from "./EmailCode.jsx";
import useAuth, { refreshEmailStatus } from "../utils/auth.js";
import { useT } from "../utils/language.js";
export default function EmailBanner() {
  const t = useT();
  const [account] = useAuth();
  useEffect(() => {
    refreshEmailStatus();
    let last = Date.now();
    const onFocus = () => {
      if (Date.now() - last < 15000) return;
      last = Date.now();
      refreshEmailStatus();
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, []);
  if (!account || account.emailVerified !== false || !account.email) return null;
  return (
    <div className="vg-banner vg-banner--pending eb" role="status">
      <Icon name="mailOpen" size={18} />
      <div>
        <b>{t("Verify your email")}</b>
        <p>
          {t("We sent a 6-digit code to")} {account.email}. {t("You must verify it before you can log in next time.")}
        </p>
        <EmailCode email={account.email} onVerified={refreshEmailStatus} />
      </div>
    </div>
  );
}
