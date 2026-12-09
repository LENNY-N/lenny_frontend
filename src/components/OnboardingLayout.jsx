import EmailBanner from "./EmailBanner.jsx";
import { Link, Outlet, useLocation } from "react-router-dom";
import logo from "../assets/logo.png";
import Icon from "./Icon.jsx";
import ThemeToggle from "./ThemeToggle.jsx";
import LanguageSwitch from "./LanguageSwitch.jsx";
// Names of the steps in the progress bar.
const STEPS = ["Profile", "Credentials", "Location", "Rates", "Verify"];
// Frame for the provider onboarding steps.
export default function OnboardingLayout() {
  const { pathname } = useLocation();
  const active = pathname.endsWith("/verify") ? "Verify" : "Profile";
  const showLogo = pathname.endsWith("/verify");
  return (
    <div className="ob">
      <header className="ob-header">
        <div className="ob-header__inner">
          <Link to="/" className="ob-brand" aria-label="LENNY home">
            <img src={logo} alt="" width="32" height="32" />
            <b>LENNY</b>
            <i />
            <small>ONBOARDING</small>
          </Link>
          <nav className="ob-steps" aria-label="Onboarding steps">
            {STEPS.map((s, i) => (
              <span key={s}>
                {i > 0 && <em>/</em>}
                <b className={s === active ? "is-on" : ""}>{s}</b>
              </span>
            ))}
          </nav>
          <div className="ob-exit">
            <ThemeToggle />
            <LanguageSwitch />
            <Link to="/provider">Save &amp; Exit</Link>
            {showLogo && (
              <span className="ob-exit__logo">
                <img src={logo} alt="" width="22" height="22" />
              </span>
            )}
          </div>
        </div>
      </header>
      <main className="ob-main">
        <EmailBanner />
        <Outlet />
      </main>
      <OnbFooter />
    </div>
  );
}
// Bottom area of the onboarding pages.
export function OnbFooter() {
  return (
    <footer className="ob-footer">
      <div className="ob-footer__inner">
        <span>© 2026 LENNY Skilled-Services Marketplace Ltd. Addis Ababa, Ethiopia. All rights reserved.</span>
      </div>
    </footer>
  );
}
// Progress bar that shows which step the provider is on.
export function OnbProgress({
  current,
  labels = ["Profile", "Verification", "Availability", "Complete"],
  numbered = true,
}) {
  return (
    <div className="ob-progress">
      {labels.map((l, i) => {
        const n = i + 1;
        const state = n < current ? "done" : n === current ? "now" : "todo";
        return (
          <div key={l} className={`ob-progress__seg is-${state}`}>
            <i />
            <span>
              {state === "done" ? <Icon name="check" size={11} strokeWidth={3} /> : null}
              {numbered ? `${n}. ` : ""}
              {l}
            </span>
          </div>
        );
      })}
    </div>
  );
}
