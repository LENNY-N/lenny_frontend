import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import logo from "../assets/logo.png";
import ThemeToggle from "./ThemeToggle.jsx";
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
  const [menu, setMenu] = useState(false);
  const header = useRef(null);
  const trigger = useRef(null);
  const { pathname, hash } = useLocation();
  useEffect(() => setMenu(false), [pathname, hash]);
  useEffect(() => {
    if (!menu) return;
    const outside = (event) => { if (!header.current?.contains(event.target)) setMenu(false); };
    const escape = (event) => { if (event.key === "Escape") { setMenu(false); trigger.current?.focus(); } };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", escape); };
  }, [menu]);
  const navigation = links.map((link) => link.to.includes("#") ? (
    <Link key={link.key} to={link.to} className="nav__link" onClick={() => setMenu(false)}>{t(link.key)}</Link>
  ) : (
    <NavLink key={link.key} to={link.to} end={link.end} onClick={() => setMenu(false)} className={({isActive}) => "nav__link" + (isActive ? " is-active" : "")}>{t(link.key)}</NavLink>
  ));
  return (
    <header className="header" ref={header}>
      <div className="header__inner">
        <Link to="/" className="brand" aria-label="LENNY home">
          <img src={logo} alt="" width="32" height="32" />
          <span className="brand__text">
            <span className="brand__name">LENNY</span>
            <span className="brand__city">Addis Ababa</span>
          </span>
        </Link>
        <nav className="nav" aria-label="Main">
          {navigation}
        </nav>
        <div className="header__actions">
          <ThemeToggle />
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
          <button type="button" className="header__menu-toggle" ref={trigger} aria-label={t(menu ? "Close menu" : "Open navigation")} aria-controls="public-mobile-navigation" aria-expanded={menu} onClick={() => setMenu(!menu)}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true"><path d={menu ? "M6 6l12 12M6 18 18 6" : "M4 7h16M4 12h16M4 17h16"} /></svg>
          </button>
        </div>
      </div>
      <nav id="public-mobile-navigation" className="header__mobile-nav" aria-label={t("Mobile navigation")} hidden={!menu}>
        {navigation}
        {!user && <Link to="/login" className="nav__link" onClick={() => setMenu(false)}>{t("nav.login")}</Link>}
      </nav>
    </header>
  );
}
