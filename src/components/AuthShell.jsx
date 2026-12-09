import { Link } from "react-router-dom";
import logo from "../assets/logo.png";
import Icon from "./Icon.jsx";
import ThemeToggle from "./ThemeToggle.jsx";
import LanguageSwitch from "./LanguageSwitch.jsx";
import { useT } from "../utils/language.js";
// Frame of the login and sign-up cards: title, subtitle, the form and the line at the bottom.
export default function AuthShell({ title, subtitle, children, foot }) {
  const t = useT();
  return (
    <div className="lg">
      <aside className="lg-brand">
        <Link to="/" className="lg-logo">
          <img src={logo} alt="" width="36" height="36" />
          <span>LENNY</span>
        </Link>
        <div className="lg-brand__body">
          <h2>{t("Trusted trade professionals, one tap away in Addis Ababa.")}</h2>
          <ul>
            <li>
              <Icon name="shieldCheck" size={18} />
              <span>
                <b>{t("Verified providers")}</b>
                {t("Every electrician, plumber and technician is ID and skill checked.")}
              </span>
            </li>
            <li>
              <Icon name="lock" size={18} />
              <span>
                <b>{t("Pay providers directly")}</b>
                {t(
                  "You agree the price in a proposal and pay the provider yourself. LENNY only charges the Posting Fee.",
                )}
              </span>
            </li>
            <li>
              <Icon name="cash" size={18} />
              <span>
                <b>{t("Posting Fee in ETB")}</b>
                {t("The Posting Fee is shown before you pay, with no hidden fees.")}
              </span>
            </li>
          </ul>
        </div>
        <p className="lg-brand__foot">{t("© 2026 LENNY Services Technologies PLC")}</p>
      </aside>
      <main className="lg-main">
        <div className="lg-tools"><ThemeToggle /><LanguageSwitch /></div>
        <div className="lg-card">
          <h1>{title}</h1>
          {subtitle && <p className="lg-sub">{subtitle}</p>}
          {children}
          {foot && <p className="lg-foot">{foot}</p>}
        </div>
      </main>
    </div>
  );
}
