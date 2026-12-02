import EmailCode from "../components/EmailCode.jsx";
import PhoneAuth from "../components/PhoneAuth.jsx";
import GoogleButton from "../components/GoogleButton.jsx";
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import Icon from "../components/Icon.jsx";
import logo from "../assets/logo.png";
import google from "../assets/google.svg";
import LanguageSwitch from "../components/LanguageSwitch.jsx";
import { useT } from "../utils/language.js";
import { login as doLogin, register, googleSignIn, homeFor, passwordProblem, isValidId } from "../utils/auth.js";
import { toE164 } from "../utils/phone.js";
// Google client ID from .env.local. Without it the Google button says it is not available.
const GOOGLE_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || "";
// Texts for login and for sign-up.
const COPY = {
  login: {
    title: "auth.welcome",
    button: "auth.login",
  },
  signup: {
    title: "auth.create",
    button: "auth.createBtn",
  },
};
// The two roles you can choose when signing up.
const ROLES = [
  { id: "customer", icon: "home", title: "Customer", sub: "I need a service" },
  {
    id: "provider",
    icon: "wrench",
    title: "Service Provider",
    sub: "I offer services",
  },
];
// Where each role goes after login or sign-up.
const LANDING = {
  customer: { login: "/home", signup: "/onboarding/customer" },
  provider: { login: "/provider", signup: "/onboarding/provider/profile" },
};
// Login and sign-up page. It is the same component and the address decides which form is shown.
export default function Auth() {
  const navigate = useNavigate();
  const { pathname, state } = useLocation();
  const from = state && typeof state.from === "string" && state.from !== "/" ? state.from : null;
  const [mode, setMode] = useState(pathname === "/signup" ? "signup" : "login");
  const [role, setRole] = useState("customer");
  const [phone, setPhone] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [agree, setAgree] = useState(false);
  const [errors, setErrors] = useState({});
  const [unverified, setUnverified] = useState("");
  const [busy, setBusy] = useState(false);
  const [viaPhone, setViaPhone] = useState(false);
  const [keep, setKeep] = useState(true);
  const askPhone = mode === "signup" && role === "provider";
  const showRoles = mode === "signup";
  const t = useT();
  // Moves between login and sign-up and clears the old error.
  function switchMode(next) {
    setMode(next);
    setErrors({});
  }
  // Checks the email and the password rule, then logs in or registers. After that it goes to onboarding (sign-up) or the home page (login).
  async function handleSubmit(e) {
    e.preventDefault();
    const next = {};
    if (!identifier.trim()) next.identifier = t("Enter your email address");
    else if (mode === "signup" && !isValidId(identifier)) next.identifier = t("Enter a valid email address");
    if (askPhone && toE164(phone) === null) next.phone = t("Enter a phone number like +251 912 345 678");
    if (mode === "login" && !password) next.password = t("Enter your password");
    if (mode === "signup" && passwordProblem(password)) next.password = t(passwordProblem(password));
    if (mode === "signup" && !agree) next.agree = t("Accept the Terms and Privacy Policy");
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    if (mode === "login") {
      setBusy(true);
      const res2 = await doLogin(identifier, password, showRoles ? role : void 0, keep);
      setBusy(false);
      setUnverified(res2.unverified || "");
      if (!res2.ok) return setErrors({ form: res2.error });
      return navigate(from || homeFor(res2.user.role), { replace: true });
    }
    setBusy(true);
    const res = await register({ identifier, password, role, phone: askPhone ? toE164(phone) : "" });
    setBusy(false);
    if (!res.ok) return setErrors({ form: res.error });
    return navigate(LANDING[role].signup);
  }
  // Sends the Google token to the backend, then goes to onboarding (new account) or the home page.
  async function handleGoogle(idToken) {
    const next = {};
    if (mode === "signup" && !agree) next.agree = t("Accept the Terms and Privacy Policy");
    if (askPhone && phone.trim() && toE164(phone) === null) next.phone = t("Enter a phone number like +251 912 345 678");
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    setBusy(true);
    const res = await googleSignIn({
      idToken,
      mode,
      role,
      phone: askPhone && phone.trim() ? toE164(phone) : "",
      remember: keep,
    });
    setBusy(false);
    if (!res.ok) return setErrors({ form: res.error });
    if (mode === "signup" && res.isNew) return navigate(LANDING[role].signup);
    return navigate(from || homeFor(res.user.role), { replace: true });
  }
  return (
    <div className="ax">
      <header className="ax-top">
        <Link to="/" className="ax-brand">
          <img src={logo} alt="" width="34" height="34" />
          <span>LENNY</span>
        </Link>
        <span style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <LanguageSwitch />
          <Link to="/" className="ax-back">
            <Icon name="arrowLeft" size={15} />
            {t("Back to home")}
          </Link>
        </span>
      </header>
      <main className="ax-main">
        <div className="ax-card">
          <aside className="ax-brandbox">
            <div className="ax-brandbox__top">
              <span className="ax-pill">
                <i />
                {t("Skilled Services Marketplace")}
              </span>
              <p className="ax-city">Addis Ababa • አዲስ አበባ</p>
            </div>
            <div className="ax-brandbox__mid">
              <h2>{t("Find the Right Professional for Every Job")}</h2>
              <p>
                {t(
                  "Connect with verified service providers, compare proposals, and book trusted trade expertise with LENNY.",
                )}
              </p>
              <ul>
                <li>
                  <span>
                    <Icon name="shieldCheck" size={16} />
                  </span>
                  {t("Providers verified by LENNY across Addis Ababa (Bole, Yeka, Kirkos & more)")}
                </li>
                <li>
                  <span>
                    <Icon name="cash" size={16} />
                  </span>
                  {t("Clear ETB proposals, and you pay your provider directly")}
                </li>
                <li>
                  <span>
                    <Icon name="fileText" size={16} />
                  </span>
                  {t("Structured proposals, real ratings & direct in-app messaging")}
                </li>
              </ul>
            </div>
            <div className="ax-brandbox__foot">
              <div className="ax-avs">
                <span>EB</span>
                <span>TA</span>
                <span>MG</span>
              </div>
              <div>
                <b>{t("Skilled local technicians")}</b>
                <small>{t("Electricians, Plumbers, Carpenters & more")}</small>
              </div>
            </div>
          </aside>
          <div className="ax-panel">
            <div className="ax-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={mode === "login"}
                className={mode === "login" ? "is-on" : ""}
                onClick={() => switchMode("login")}
              >
                {t("auth.login")}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "signup"}
                className={mode === "signup" ? "is-on" : ""}
                onClick={() => switchMode("signup")}
              >
                {t("auth.signup")}
              </button>
            </div>
            <h1>{t(COPY[mode].title)}</h1>
            {showRoles && (
              <div className="ax-roles" role="radiogroup" aria-label={t("I am a")}>
                {ROLES.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    role="radio"
                    aria-checked={role === r.id}
                    className={role === r.id ? "is-on" : ""}
                    onClick={() => setRole(r.id)}
                  >
                    <span className="ax-roles__ic">
                      <Icon name={r.icon} size={20} />
                    </span>
                    <b>{t(r.title)}</b>
                    <small>{t(r.sub)}</small>
                    {role === r.id && (
                      <i className="ax-roles__tick">
                        <Icon name="check" size={12} />
                      </i>
                    )}
                  </button>
                ))}
              </div>
            )}
            {viaPhone ? (
              <PhoneAuth
                key={mode + role}
                mode={mode}
                role={showRoles ? role : void 0}
                keep={keep}
                onDone={(user) =>
                  navigate(mode === "login" ? from || homeFor(user.role) : LANDING[role].signup, {
                    replace: mode === "login",
                  })
                }
              />
            ) : (
              <form onSubmit={handleSubmit} noValidate className="ax-form">
                <div className="ax-field">
                  <label htmlFor="ax-id">{t("Email address")}</label>
                  <div className="ax-input">
                    <Icon name="mailOpen" size={18} />
                    <input
                      id="ax-id"
                      type="text"
                      placeholder="name@example.com"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      autoComplete="username"
                    />
                  </div>
                  {errors.identifier && <p className="ax-err">{errors.identifier}</p>}
                </div>
                {askPhone && (
                  <div className="ax-field">
                    <label htmlFor="ax-phone">{t("Phone number (optional)")}</label>
                    <div className="ax-input">
                      <Icon name="phone" size={18} />
                      <input
                        id="ax-phone"
                        type="tel"
                        placeholder="+251 912 345 678"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        autoComplete="tel"
                      />
                    </div>
                    {errors.phone && <p className="ax-err">{errors.phone}</p>}
                  </div>
                )}
                <div className="ax-field">
                  <div className="ax-field__row">
                    <label htmlFor="ax-pw">{t("Password")}</label>
                    {mode === "login" && (
                      <Link to="/forgot-password" className="ax-link">
                        {t("Forgot password?")}
                      </Link>
                    )}
                  </div>
                  <div className="ax-input">
                    <Icon name="lock" size={18} />
                    <input
                      id="ax-pw"
                      type={showPassword ? "text" : "password"}
                      placeholder={mode === "signup" ? t("At least 8 characters") : t("Enter your password")}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete={mode === "signup" ? "new-password" : "current-password"}
                    />
                    <button
                      type="button"
                      className="ax-eye"
                      aria-label={showPassword ? t("Hide password") : t("Show password")}
                      onClick={() => setShowPassword(!showPassword)}
                    >
                      <Icon name={showPassword ? "eyeOff" : "eye"} size={18} />
                    </button>
                  </div>
                  {errors.password && <p className="ax-err">{errors.password}</p>}
                </div>
                {mode === "login" ? (
                  <label className="ax-check">
                    <input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} />
                    {t("Keep me signed in on this device")}
                  </label>
                ) : (
                  <div>
                    <label className="ax-check">
                      <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
                      <span>
                        {t("I agree to the")}{" "}
                        <Link to="/terms" className="ax-link">
                          {t("Terms of Service")}
                        </Link>{" "}
                        {t("and")}{" "}
                        <Link to="/privacy" className="ax-link">
                          {t("Privacy Policy")}
                        </Link>
                      </span>
                    </label>
                    {errors.agree && <p className="ax-err">{errors.agree}</p>}
                  </div>
                )}
                {errors.form && (
                  <p className="ax-err" role="alert">
                    {t(errors.form)}
                  </p>
                )}
                {unverified && (
                  <div className="ax-resend">
                    <p>
                      {t("Enter the 6-digit code we emailed to")} {unverified}
                    </p>
                    <EmailCode
                      email={unverified}
                      onVerified={() => {
                        setUnverified("");
                        setErrors({});
                        handleSubmit({ preventDefault() {} });
                      }}
                    />
                  </div>
                )}
                <button type="submit" className="ax-submit" disabled={busy}>
                  {t(COPY[mode].button)}
                  {showRoles && role === "provider" ? " " + t("as Provider") : ""}
                  <Icon name="arrowRight" size={16} />
                </button>
              </form>
            )}
            <div className="ax-or">
              <span>{t("or")}</span>
            </div>
            {GOOGLE_ID ? (
              <GoogleButton
                clientId={GOOGLE_ID}
                signup={mode === "signup"}
                onToken={handleGoogle}
                onError={(m) => setErrors({ form: m })}
              />
            ) : (
              <button
                type="button"
                className="ax-google"
                onClick={() => setErrors({ form: t("Google sign-in is not available yet.") })}
              >
                <img src={google} alt="" width="20" height="20" />
                {t("Continue with Google")}
              </button>
            )}
            <p className="ax-switch">
              <button
                type="button"
                className="ax-link"
                onClick={() => {
                  setViaPhone(!viaPhone);
                  setErrors({});
                }}
              >
                {viaPhone ? t("Use email instead") : t("Use phone number instead")}
              </button>
            </p>
            <p className="ax-switch">
              {mode === "login" ? t("New to LENNY?") : t("Already have an account?")}{" "}
              <button
                type="button"
                className="ax-link"
                onClick={() => switchMode(mode === "login" ? "signup" : "login")}
              >
                {mode === "login" ? t("Create an account") : t("Log in")}
              </button>
            </p>
          </div>
        </div>
        <ul className="ax-trust">
          <li>
            <Icon name="shieldCheck" size={16} />
            {t("Providers verified by LENNY")}
          </li>
          <li>
            <Icon name="lock" size={16} />
            {t("Your phone and address stay private until booking")}
          </li>
          <li>
            <Icon name="chat" size={16} />
            {t("Support in English and Amharic")}
          </li>
        </ul>
      </main>
      <footer className="ax-foot">
        <span>{t("© 2026 LENNY. Addis Ababa, Ethiopia.")}</span>
        <span>
          <Link to="/terms">{t("Terms")}</Link>
          <i>•</i>
          <Link to="/privacy">{t("Privacy")}</Link>
          <i>•</i>
          <Link to="/help">{t("Help")}</Link>
        </span>
      </footer>
    </div>
  );
}
