import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import logo from "../assets/logo.png";
import Icon from "./Icon.jsx";
import AccountMenu from "./AccountMenu.jsx";
import LanguageSwitch from "./LanguageSwitch.jsx";
import { useT } from "../utils/language.js";
import useAuth from "../utils/auth.js";
import useUnread from "../utils/useUnread.js";
const NAVICON = { "/provider": "home", "/find-jobs": "search", "/provider/jobs": "briefcase", "/messages": "chat" };
const NAV = [
  { to: "/provider", key: "nav.home", end: true },
  { to: "/find-jobs", key: "nav.findJobs" },
  { to: "/provider/jobs", key: "nav.myJobs" },
  { to: "/messages", key: "nav.messages" },
];
const MENU = [
  { to: "/settings", key: "nav.settings", icon: "gear" },
  { to: "/provider/profile", key: "nav.profile", icon: "user" },
  { to: "/provider/availability", key: "nav.availability", icon: "calendar" },
  { to: "/messages", key: "nav.messages", icon: "chat" },
  { to: "/notifications", key: "nav.notifications", icon: "bell" },
  { to: "/help", key: "nav.help", icon: "helpCircle" },
];
export default function ProviderLayout() {
  const t = useT();
  const { pathname } = useLocation();
  let footer = <ProviderFooter />;
  if (pathname.startsWith("/find-jobs/")) footer = <SlimFooter kind="company" />;
  if (pathname === "/provider/availability") footer = <SlimFooter kind="links" />;
  return (
    <>
      <a className="skip-link" href="#main">
        {t("Skip to main content")}
      </a>
      <ProviderHeader />
      <main id="main" className="cust-main">
        <Outlet />
      </main>
      {footer}
    </>
  );
}
function ProviderHeader() {
  const t = useT();
  const [account] = useAuth();
  const unread = useUnread();
  const who = { name: account ? account.name : "", role: "Service Provider" };
  const menu = MENU.map((m) => ({ ...m, label: t(m.key) }));
  return (
    <header className="pv-header">
      <div className="pv-header__inner">
        <Link to="/provider" className="cust-brand">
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
            </NavLink>
          ))}
        </nav>
        <div className="pv-tools">
          <Link to="/notifications" className="pv-bell" aria-label="Notifications">
            <Icon name="bell" size={18} />
            {unread > 0 && <i />}
          </Link>
          <LanguageSwitch />
          <AccountMenu className="pv-user" items={menu} name={who.name} role={who.role}>
            <span className="pv-user__avatar">
              <Icon name="user" size={14} />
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
function ProviderFooter() {
  return (
    <footer className="pv-footer">
      <div className="pv-footer__inner">
        <div className="pv-footer__cols">
          <div>
            <div className="pv-footer__brand">
              <img src={logo} alt="" width="32" height="32" />
              <span>LENNY</span>
            </div>
            <p className="pv-footer__about">
              Empowering skilled trades and trusted service professionals across Addis Ababa with verified credentials,
              fair rates, and reliable job matching.
            </p>
          </div>
          <FooterCol
            title="Explore"
            items={[
              "Browse Active Requests",
              "Sub-Cities (Bole, Yeka, Kirkos)",
              "Trade Categories",
              "Marketplace Standard Rates",
            ]}
          />
          <FooterCol title="For Providers" items={["Assigned Jobs", "Work Shifts & Radii"]} />
          <FooterCol
            title="Support"
            items={["Provider Help Center", "Safety & Equipment Standards", "Support Cases", "Terms & Privacy"]}
          />
        </div>
        <div className="pv-footer__bottom">© 2026 LENNY. All rights reserved. Addis Ababa, Ethiopia.</div>
      </div>
    </footer>
  );
}
function FooterCol({ title, items }) {
  return (
    <div>
      <h3>{title}</h3>
      <ul>
        {items.map((t) => (
          <li key={t}>
            <Link to="/help">{t}</Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
function SlimFooter({ kind }) {
  if (kind === "company") {
    return (
      <footer className="pv-slim">
        <div className="pv-slim__inner">
          <span className="pv-slim__co">
            <img src={logo} alt="" width="24" height="24" />
            <b>LENNY Technologies PLC</b>
            <span>• Registered in Addis Ababa, Ethiopia</span>
          </span>
          <span>© 2026 LENNY. All rights reserved.</span>
        </div>
      </footer>
    );
  }
  return (
    <footer className="pv-slim">
      <div className="pv-slim__inner">
        <span>© 2026 LENNY. All rights reserved. Addis Ababa, Ethiopia.</span>
        <span className="pv-slim__links">
          {["Provider Terms", "Privacy Policy", "Service Standards", "Contact Support"].map((t) => (
            <Link key={t} to="/help">
              {t}
            </Link>
          ))}
        </span>
      </div>
    </footer>
  );
}
