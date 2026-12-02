import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import Icon from "./Icon.jsx";
import { useT } from "../utils/language.js";
import useAuth, { logout, switchMode, homeFor } from "../utils/auth.js";
// The dropdown with the name and avatar. It closes when you click outside or change the page.
export default function AccountMenu({ className, children, items, name, role }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const { pathname } = useLocation();
  const nav = useNavigate();
  const [user] = useAuth();
  const [switching, setSwitching] = useState(false);
  const [switchError, setSwitchError] = useState("");
  useEffect(() => {
    setOpen(false);
  }, [pathname]);
  useEffect(() => {
    if (!open) return;
    const onDown = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  // Switches between provider and customer, then opens the home page of the new role.
  async function swap() {
    const next = user.role === "provider" ? "CUSTOMER" : "SERVICE_PROVIDER";
    setSwitching(true);
    setSwitchError("");
    const res = await switchMode(next);
    setSwitching(false);
    if (!res.ok) return setSwitchError(res.error);
    setOpen(false);
    nav(homeFor(res.user.role), { replace: true });
  }
  return (
    <div className="am" ref={ref}>
      <button
        type="button"
        className={className}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={name ? `${t("Account menu")}: ${name}` : t("Account menu")}
        onClick={() => setOpen(!open)}
      >
        {children}
      </button>
      {open && (
        <div className="am__menu" role="menu">
          {name && (
            <div className="am__who">
              <b>{name}</b>
              {role && <small>{role}</small>}
            </div>
          )}
          {items.map((it) => (
            <Link key={it.to} to={it.to} role="menuitem" className="am__item" onClick={() => setOpen(false)}>
              <Icon name={it.icon} size={16} />
              {it.label}
            </Link>
          ))}
          {user && user.canSwitch && (
            <>
              <button type="button" role="menuitem" className="am__item" disabled={switching} onClick={swap}>
                <Icon name="refresh" size={16} />
                {user.role === "provider" ? t("Switch to customer") : t("Switch to provider")}
              </button>
              {switchError && (
                <p className="am__err" role="alert">
                  {t(switchError)}
                </p>
              )}
            </>
          )}
          <Link
            to="/login"
            role="menuitem"
            className="am__item am__item--out"
            onClick={() => {
              logout();
              setOpen(false);
            }}
          >
            <Icon name="logout" size={16} />
            {t("nav.logout")}
          </Link>
        </div>
      )}
    </div>
  );
}
