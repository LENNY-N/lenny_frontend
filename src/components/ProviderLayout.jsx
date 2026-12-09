import { useOwnPhoto } from "../api/photo.js";
import EmailBanner from "./EmailBanner.jsx";
import { Link, NavLink, Outlet } from "react-router-dom";
import logo from "../assets/logo.png";
import Icon from "./Icon.jsx";
import AppFooter from "./AppFooter.jsx";
import AccountMenu from "./AccountMenu.jsx";
import ThemeToggle from "./ThemeToggle.jsx";
import LanguageSwitch from "./LanguageSwitch.jsx";
import { useT } from "../utils/language.js";
import useAuth from "../utils/auth.js";
import useUnread, { useUnreadMessages } from "../utils/useUnread.js";
import useVerificationSync from "../utils/useVerificationSync.js";
// Icon of each tab in the phone bottom bar.
const NAVICON = { "/provider": "home", "/find-jobs": "search", "/provider/jobs": "briefcase", "/messages": "chat" };
// Main tabs of the provider.
const NAV = [
  { to: "/provider", key: "nav.home", end: true },
  { to: "/find-jobs", key: "nav.findJobs" },
  { to: "/provider/jobs", key: "nav.myJobs" },
  { to: "/messages", key: "nav.messages" },
];
// Items of the provider account menu.
const MENU = [
  { to: "/settings", key: "nav.settings", icon: "gear" },
  { to: "/provider/profile", key: "nav.profile", icon: "user" },
  { to: "/provider/availability", key: "nav.availability", icon: "calendar" },
  { to: "/messages", key: "nav.messages", icon: "chat" },
  { to: "/notifications", key: "nav.notifications", icon: "bell" },
  { to: "/reviews", key: "nav.reviews", icon: "star" },
  { to: "/help", key: "nav.help", icon: "helpCircle" },
];
// Layout of the provider pages.
export default function ProviderLayout() {
  const t = useT();
  return (
    <>
      <a className="skip-link" href="#main">
        {t("Skip to main content")}
      </a>
      <ProviderHeader />
      <main id="main" className="cust-main">
        <EmailBanner />
        <Outlet />
      </main>
      <AppFooter role="provider" />
    </>
  );
}
// Header of the provider with the same dots and menu as the customer one.
function ProviderHeader() {
  const photo = useOwnPhoto();
  const t = useT();
  const [account] = useAuth();
  const unread = useUnread();
  const unreadMsgs = useUnreadMessages();
  useVerificationSync("provider");
  const who = { name: account ? account.name : "", role: "Service Provider" };
  const menu = MENU.map((m) => ({ ...m, label: t(m.key) }));
  return (
    <header className="pv-header">
      <div className="pv-header__inner">
        <Link to="/provider" className="cust-brand" aria-label="LENNY home">
          <img src={logo} alt="" width="32" height="32" />
          <span className="cust-brand__text">
            <span className="cust-brand__name">LENNY</span>
            <span className="cust-brand__city">Addis Ababa</span>
          </span>
        </Link>
        <nav className="pv-nav" aria-label="Main">
          {NAV.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              className={({ isActive }) => (isActive ? "pv-nav__link is-active" : "pv-nav__link")}
            >
              <Icon name={NAVICON[n.to]} size={20} className="nav-ic" />
              <span>{t(n.key)}</span>
              {n.to === "/messages" && unreadMsgs > 0 && <i className="nav-dot" aria-label={t("New messages")} />}
            </NavLink>
          ))}
        </nav>
        <div className="pv-tools">
          <Link to="/notifications" className="pv-bell" aria-label="Notifications">
            <Icon name="bell" size={18} />
            {unread > 0 && <i />}
          </Link>
          <ThemeToggle />
          <LanguageSwitch />
          <AccountMenu className="pv-user" items={menu} name={who.name} role={who.role}>
            <span className="pv-user__avatar">
              {photo ? <img className="photo-fill" src={photo} alt="" /> : <Icon name="user" size={14} />}
            </span>
            <span className="pv-user__text">
              <b>{who.name}</b>
              <small>{who.role}</small>
            </span>
            <Icon name="chevronDown" size={12} />
          </AccountMenu>
        </div>
      </div>
    </header>
  );
}
