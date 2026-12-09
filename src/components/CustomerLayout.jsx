import { useEffect, useState } from "react";
import { useOwnPhoto } from "../api/photo.js";
import EmailBanner from "./EmailBanner.jsx";
import Icon from "./Icon.jsx";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import AppFooter from "./AppFooter.jsx";
import AccountMenu from "./AccountMenu.jsx";
import logo from "../assets/logo.png";
import bell from "../assets/cust-bell.svg";
import userIcon from "../assets/cust-user.svg";
import chevronDown from "../assets/cust-chevron-down.svg";
import ThemeToggle from "./ThemeToggle.jsx";
import LanguageSwitch from "./LanguageSwitch.jsx";
import { useT } from "../utils/language.js";
import useAuth from "../utils/auth.js";
import useVerification from "../utils/verification.js";
import { getCustomerVerification, isSubmitted } from "../api/profiles.js";
import useUnread, { useUnreadMessages } from "../utils/useUnread.js";
import useVerificationSync from "../utils/useVerificationSync.js";
// Icon of each tab in the phone bottom bar.
const NAVICON = { "/home": "home", "/providers": "search", "/jobs": "briefcase", "/messages": "chat" };
// Main tabs of the customer.
const NAV = [
  { to: "/home", key: "nav.home" },
  { to: "/providers", key: "nav.findProviders" },
  { to: "/jobs", key: "nav.myJobs" },
  { to: "/messages", key: "nav.messages" },
];
// Menu item for verification. It is only shown when the account is not approved.
const VERIFY_ITEM = { to: "/verification", icon: "shieldCheck" };
// Items of the account menu.
const MENU = [
  { to: "/settings", key: "nav.settings", icon: "gear" },
  { to: "/messages", key: "nav.messages", icon: "chat" },
  { to: "/notifications", key: "nav.notifications", icon: "bell" },
  { to: "/reviews", key: "nav.reviews", icon: "star" },
  { to: "/help", key: "nav.help", icon: "helpCircle" },
];
// Layout of the customer pages: header, banners, the page, and the footer.
export default function CustomerLayout() {
  const t = useT();
  return (
    <>
      <a className="skip-link" href="#main">
        {t("Skip to main content")}
      </a>
      <CustomerHeader />
      <main id="main" className="cust-main">
        <EmailBanner />
        <Outlet />
      </main>
      <AppFooter role="customer" />
    </>
  );
}
// Header with navigation, bell, messages dot, language and the account menu.
function CustomerHeader() {
  const photo = useOwnPhoto();
  const navigate = useNavigate();
  // Number for the bell dot.
  const unread = useUnread();
  // Number for the red dot on Messages.
  const unreadMsgs = useUnreadMessages();
  const t = useT();
  const [account] = useAuth();
  // First name for the greeting.
  const firstName = account ? account.name.split(" ")[0] : "";
  const [status] = useVerification();
  useVerificationSync("customer");
  const [none, setNone] = useState(false);
  useEffect(() => {
    if (status === "approved") return;
    getCustomerVerification()
      .then((v) => setNone(!isSubmitted(v) && !(v && v.status === "REJECTED")))
      .catch(() => {});
  }, [status]);
  const verifyText = none
    ? "Verify your account"
    : status === "rejected"
      ? "Resubmit verification"
      : "Verification status";
  // Approved users do not need the verify item in the menu.
  const base = status === "approved" ? MENU : [{ ...VERIFY_ITEM, text: verifyText }, ...MENU];
  const menu = base.map((m) => ({ ...m, label: m.key ? t(m.key) : t(m.text) }));
  return (
    <header className="cust-header">
      <div className="cust-header__inner">
        <Link to="/home" className="cust-brand" aria-label="LENNY home">
          <img src={logo} alt="" width="32" height="32" />
          <span className="cust-brand__text">
            <span className="cust-brand__name">LENNY</span>
            <span className="cust-brand__city">Addis Ababa</span>
          </span>
        </Link>
        <nav className="cust-nav" aria-label="Main">
          {NAV.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              className={({ isActive }) => (isActive ? "cust-nav__link is-active" : "cust-nav__link")}
            >
              <Icon name={NAVICON[n.to]} size={20} className="nav-ic" />
              <span>{t(n.key)}</span>
              {n.to === "/messages" && unreadMsgs > 0 && <i className="nav-dot" aria-label={t("New messages")} />}
            </NavLink>
          ))}
        </nav>
        <div className="cust-tools">
          <button
            type="button"
            className="cust-bell"
            aria-label="Notifications"
            onClick={() => navigate("/notifications")}
          >
            <img data-theme-icon src={bell} alt="" width="14.667" height="18.333" />
            {unread > 0 && <i className="cust-bell__dot" />}
          </button>
          <ThemeToggle />
          <LanguageSwitch />
          <AccountMenu className="cust-user" items={menu} name={firstName}>
            <span className="cust-user__avatar">
              {photo ? (
                <img className="photo-fill" src={photo} alt="" />
              ) : (
                <img src={userIcon} alt="" width="12" height="12" />
              )}
            </span>
            <span className="cust-user__name">{firstName}</span>
            <img data-theme-icon src={chevronDown} alt="" width="9" height="5.55" />
          </AccountMenu>
        </div>
      </div>
    </header>
  );
}
