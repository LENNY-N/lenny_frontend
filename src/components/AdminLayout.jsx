import { useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import logo from "../assets/logo.png";
import Icon from "./Icon.jsx";
import ThemeToggle from "./ThemeToggle.jsx";
import LanguageSwitch from "./LanguageSwitch.jsx";
import useAuth, { logout } from "../utils/auth.js";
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
  { to: "/admin/activity", label: "Activity Log", icon: "clipboardList" },
  { to: "/admin/verifications", label: "Verifications", icon: "shieldCheck" },
  { to: "/admin/reports", label: "Reports", icon: "flag" },
  { to: "/admin/support", label: "Support", icon: "headset" },
  { to: "/admin/feedback", label: "Review moderation", icon: "flag" },
  { to: "/admin/accounts", label: "Accounts", icon: "users" },
  { to: "/admin/headquarters", label: "Headquarters", icon: "building" },
  { to: "/admin/settings", label: "Service categories", icon: "tag" },
];
// Page title for each admin address.
const TITLES = {
  "/admin": "Admin Dashboard",
  "/admin/accounts": "Accounts",
  "/admin/headquarters": "Headquarters",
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
  const [account] = useAuth();
  const unread = useUnread();
  const [mobile, setMobile] = useState(false);
  return (
    <div className={"admin-workspace" + (mobile ? " au-menu-open" : "")}>
      <a className="skip-link" href="#main">
        {t("Skip to main content")}
      </a>
      <aside className="admin-side" id="admin-navigation">
        <Link to="/admin" className="admin-brand">
          <img src={logo} alt="" width="32" height="32" />
          <b>{t("LENNY")}</b>
          <small>{t("Admin")}</small>
        </Link>
        <nav className="admin-nav" aria-label={t("Admin")}>
          {MENU.map((n, i) => (
            <div key={n.to}>
            {[0, 2, 6].includes(i) && <p className="au-nav-label">{t(i === 0 ? "Workspace" : i === 2 ? "Review queues" : "Administration")}</p>}
            <NavLink
              onClick={() => setMobile(false)}
              to={n.to}
              end={n.end}
              className={({ isActive }) => "admin-nav__link" + (isActive ? " is-on" : "")}
            >
              <Icon name={n.icon} size={19} />
              <span>{t(n.label)}</span>
            </NavLink></div>
          ))}
        </nav>
        <div className="admin-side__foot">
          <div className="admin-me">
            <span>{me.initial}</span>
            <div>
              <b>{me.name}</b>
              <small>{t("Admin")}</small>
            </div>
          </div>
          <Link to="/login" className="admin-logout" onClick={() => logout()}>
            <Icon name="logout" size={16} />
            {t("Log Out")}
          </Link>
        </div>
      </aside>
      <div className="admin-body">
        <header className="admin-top">
          <button className="au-menu-toggle" aria-controls="admin-navigation" aria-expanded={mobile} onClick={()=>setMobile(!mobile)}>{t(mobile ? "Close menu" : "Menu")}</button>
          <p className="admin-crumb">
            {t("Platform")} <Icon name="chevronRight" size={12} /> <b>{t(TITLES[pathname.startsWith("/admin/accounts") ? "/admin/accounts" : pathname]) || t("Admin")}</b>
          </p>
          <div className="admin-top__right">
            <ThemeToggle />
            <LanguageSwitch />
            <Link to="/admin/notifications" className="admin-bell" aria-label={t("Notifications")}>
              <Icon name="bell" size={19} />
              {unread > 0 && <i />}
            </Link>
            <Link to={account?.id ? `/admin/accounts/${account.id}` : "/admin/accounts"} className="admin-avatar" aria-label={t("Account")}>
              <img src={logo} alt="" width="24" height="24" />
            </Link>
          </div>
        </header>
        <main id="main" className="admin-main">
          <div className="au-page-heading"><p>{t("LENNY administration")}</p><h1>{t(TITLES[pathname.startsWith("/admin/accounts") ? "/admin/accounts" : pathname] || "Admin")}</h1><span>{t({"/admin":"Your marketplace at a glance. Start with the items that need attention.","/admin/verifications":"Review identity evidence and decide on the current submission.","/admin/reports":"Investigate reported behavior and record your decision.","/admin/support":"Help customers and providers resolve their requests.","/admin/feedback":"Keep marketplace reviews useful and trustworthy.","/admin/accounts":"Find accounts, review profiles, and manage access.","/admin/headquarters":"Review administrator accounts and manage who has admin access.","/admin/activity":"Follow actions across the platform.","/admin/settings":"Organize the services available in your marketplace."}[pathname] || "")}</span></div>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
