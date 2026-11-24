import { useOwnPhoto } from "../api/photo.js";
import EmailBanner from "./EmailBanner.jsx";
import Icon from "./Icon.jsx";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import RichFooter from "./RichFooter.jsx";
import AccountMenu from "./AccountMenu.jsx";
import logo from "../assets/logo.png";
import bell from "../assets/cust-bell.svg";
import userIcon from "../assets/cust-user.svg";
import chevronDown from "../assets/cust-chevron-down.svg";
import globe from "../assets/cust-globe.svg";
import LanguageSwitch from "./LanguageSwitch.jsx";
import { useT } from "../utils/language.js";
import useAuth from "../utils/auth.js";
import useUnread from "../utils/useUnread.js";
const NAVICON = { "/home": "home", "/providers": "search", "/jobs": "briefcase", "/messages": "chat" };
const NAV = [
  { to: "/home", key: "nav.home" },
  { to: "/providers", key: "nav.findProviders" },
  { to: "/jobs", key: "nav.myJobs" },
  { to: "/messages", key: "nav.messages" },
];
const MENU = [
  { to: "/verification", text: "Verify your account", icon: "shieldCheck" },
  { to: "/settings", key: "nav.settings", icon: "gear" },
  { to: "/messages", key: "nav.messages", icon: "chat" },
  { to: "/notifications", key: "nav.notifications", icon: "bell" },
  { to: "/help", key: "nav.help", icon: "helpCircle" },
];
export default function CustomerLayout() {
  const t = useT();
  const { pathname } = useLocation();
  const rich = ["/help", "/notifications", "/settings"].includes(pathname);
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
      {rich ? <RichFooter /> : <CustomerFooter />}
    </>
  );
}
function CustomerHeader() {
  const photo = useOwnPhoto();
  const navigate = useNavigate();
  const unread = useUnread();
  const t = useT();
  const [account] = useAuth();
  const firstName = account ? account.name.split(" ")[0] : "";
  const menu = MENU.map((m) => ({ ...m, label: m.key ? t(m.key) : t(m.text) }));
  return (
    <header className="cust-header">
      <div className="cust-header__inner">
        <Link to="/home" className="cust-brand">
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
            <img src={bell} alt="" width="14.667" height="18.333" />
            {unread > 0 && <i className="cust-bell__dot" />}
          </button>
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
            <img src={chevronDown} alt="" width="9" height="5.55" />
          </AccountMenu>
        </div>
      </div>
    </header>
  );
}
function CustomerFooter() {
  return (
    <footer className="cust-footer">
      <div className="cust-footer__inner">
        <div className="cust-footer__cols">
          <div>
            <div className="cust-footer__brand">
              <img src={logo} alt="" width="32" height="32" />
              <span>LENNY</span>
            </div>
            <p className="cust-footer__about">Connecting customers with skilled service providers in Addis Ababa.</p>
          </div>
          <FooterCol
            title="Explore"
            items={[
              ["Find Providers", "/providers"],
              ["Browse Services", "/services"],
              ["Post a Job", "/post-job"],
            ]}
          />
          <FooterCol
            title="For Providers"
            items={[
              ["Become a Provider", "/join"],
              ["Find Jobs", "/join"],
            ]}
          />
          <FooterCol
            title="Support"
            items={[
              ["Help & Support", "/help"],
              ["Privacy Policy", "/privacy"],
              ["Terms of Service", "/terms"],
            ]}
          />
        </div>
        <div className="cust-footer__bottom">
          <span>© 2026 LENNY. All rights reserved. Addis Ababa, Ethiopia.</span>
          <span className="cust-footer__lang">
            <img src={globe} alt="" width="13.333" height="13.333" />
            English
          </span>
        </div>
      </div>
    </footer>
  );
}
function FooterCol({ title, items }) {
  return (
    <div>
      <h3>{title}</h3>
      <ul>
        {items.map(([label, to]) => (
          <li key={label}>
            <Link to={to}>{label}</Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
