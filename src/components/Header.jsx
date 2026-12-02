import { Link, NavLink } from "react-router-dom";
import logo from "../assets/logo.png";
import LanguageSwitch from "./LanguageSwitch.jsx";
import { useT } from "../utils/language.js";
import useAuth, { homeFor } from "../utils/auth.js";
// Links of the public header.
const links = [
  { to: "/", key: "nav.home", end: true },
  { to: "/providers", key: "nav.findProviders" },
  { to: "/services", key: "nav.services" },
  { to: "/#how-it-works", key: "nav.how" },
];
// Header of the public pages. Shows Login and Sign up, or the account if the user is logged in.
export default function Header() {
  const t = useT();
  const [user] = useAuth();
  return (
    <header className="header">
      <div className="header__inner">
        <Link to="/" className="brand" aria-label="LENNY home">
          <img src={logo} alt="" width="32" height="32" />
          <span className="brand__text">
            <span className="brand__name">LENNY</span>
            <span className="brand__city">Addis Ababa</span>
          </span>
        </Link>
        <nav className="nav" aria-label="Main">
          {links.map((l) =>
            l.to.includes("#") ? (
              <a key={l.key} href={l.to} className="nav__link">
                {t(l.key)}
              </a>
            ) : (
              <NavLink
                key={l.key}
                to={l.to}
                end={l.end}
                className={({ isActive }) => (isActive ? "nav__link is-active" : "nav__link")}
              >
                {t(l.key)}
              </NavLink>
            ),
          )}
        </nav>
        <div className="header__actions">
          <LanguageSwitch />
          {user ? (
            <Link to={homeFor(user.role)} className="btn btn--primary btn--sm">
              {t("nav.dashboard")}
            </Link>
          ) : (
            <>
              <Link to="/login" className="nav__link header__login">
                {t("nav.login")}
              </Link>
              <Link to="/signup" className="btn btn--primary btn--sm">
                {t("nav.signup")}
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
