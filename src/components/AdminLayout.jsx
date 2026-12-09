import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import logo from "../assets/logo.png";
import Icon from "./Icon.jsx";
import LanguageSwitch from "./LanguageSwitch.jsx";
import { logout } from "../utils/auth.js";
import { useT } from "../utils/language.js";
import useUnread from "../utils/useUnread.js";
// Reads the saved user for the admin header.
const sessionUser = () => {
  try {
    const s = JSON.parse(localStorage.getItem("lenny-session")) || {};
    const name = s.name || s.email || "Admin";
    return { name, initial: name.trim().charAt(0).toUpperCase() };
  } catch (e) {
    return { name: "Admin", initial: "A" };
  }
};
// Admin menu items.
const MENU = [
  { to: "/admin", end: true, label: "Overview", icon: "grid" },
  { to: "/admin/accounts", label: "Account status", icon: "gear" },
  { to: "/admin/feedback", label: "Review moderation", icon: "flag" },
  { to: "/admin/verifications", label: "Verifications", icon: "shieldCheck" },
  { to: "/admin/support", label: "Support", icon: "headset" },
  { to: "/admin/reports", label: "Reports", icon: "flag" },
  { to: "/admin/activity", label: "Activity Log", icon: "clipboardList" },
  { to: "/admin/settings", label: "Settings", icon: "gear" },
];
// Page title for each admin address.
const TITLES = {
  "/admin": "Admin Dashboard",
  "/admin/accounts": "Account status",
  "/admin/feedback": "Review moderation",
  "/admin/verifications": "Verifications",
  "/admin/support": "Support & Disputes",
  "/admin/reports": "Reports",
  "/admin/activity": "Activity Log",
  "/admin/settings": "Platform Settings",
  "/admin/notifications": "Notifications",
};
// Admin layout: side menu on desktop, a top bar with the menu on phones.
export default function AdminLayout() {
  const t = useT();
  const { pathname } = useLocation();
  const me = sessionUser();
  const unread = useUnread();
  return (
    <div className="ad">
      <a className="skip-link" href="#main">
        {t("Skip to main content")}
      </a>
      <aside className="ad-side">
        <Link to="/admin" className="ad-brand">
          <img src={logo} alt="" width="32" height="32" />
          <b>{t("LENNY")}</b>
          <small>{t("Admin")}</small>
        </Link>
        <nav className="ad-nav" aria-label={t("Admin")}>
          {MENU.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              className={({ isActive }) => "ad-nav__link" + (isActive ? " is-on" : "")}
            >
              <Icon name={n.icon} size={19} />
              <span>{t(n.label)}</span>
            </NavLink>
          ))}
        </nav>
        <div className="ad-side__foot">
          <div className="ad-me">
            <span>{me.initial}</span>
            <div>
              <b>{me.name}</b>
              <small>{t("Admin")}</small>
            </div>
          </div>
          <Link to="/login" className="ad-logout" onClick={() => logout()}>
            <Icon name="logout" size={16} />
            {t("Log Out")}
          </Link>
        </div>
      </aside>
      <div className="ad-body">
        <header className="ad-top">
          <p className="ad-crumb">
            {t("Platform")} <Icon name="chevronRight" size={12} /> <b>{t(TITLES[pathname]) || t("Admin")}</b>
          </p>
          <div className="ad-top__right">
            <LanguageSwitch />
            <Link to="/admin/notifications" className="ad-bell" aria-label={t("Notifications")}>
              <Icon name="bell" size={19} />
              {unread > 0 && <i />}
            </Link>
            <Link to="/admin/settings" className="ad-avatar" aria-label={t("Account")}>
              <img src={logo} alt="" width="24" height="24" />
            </Link>
          </div>
        </header>
        <main id="main" className="ad-main">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
