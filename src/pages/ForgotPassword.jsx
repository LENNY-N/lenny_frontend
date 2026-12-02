import { useState } from "react";
import { Link } from "react-router-dom";
import AuthShell from "../components/AuthShell.jsx";
import Icon from "../components/Icon.jsx";
import EyeButton from "../components/EyeButton.jsx";
import { useT } from "../utils/language.js";
import { forgotPassword, resetPassword } from "../api/password.js";
import { toE164 } from "../utils/phone.js";
import { passwordProblem } from "../utils/auth.js";
// Changes a backend error into a message the user can understand.
function reason(e) {
  if (e.code === "identity.password_otp_invalid") return "Invalid or expired code.";
  if (e.code === "identity.password_policy")
    return "Choose a stronger password.";
  if (e.status === 429) return "Too many requests. Try again in a minute.";
  return e.message;
}
// Forgot password page. Step 1 asks for the email or phone, step 2 takes the code and the new password.
export default function ForgotPassword() {
  const t = useT();
  const [step, setStep] = useState("ask");
  const [id, setId] = useState("");
  const [contact, setContact] = useState(null);
  const [code, setCode] = useState("");
  const [pw, setPw] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  // Step 1: sends the code to the email or to the phone number.
  async function ask(e) {
    e.preventDefault();
    const value = id.trim();
    let c;
    if (value.includes("@")) {
      if (!/^\S+@\S+\.\S+$/.test(value)) return setError(t("Enter a valid email address"));
      c = { email: value.toLowerCase() };
    } else {
      const phone = toE164(value);
      if (!phone) return setError(t("Enter a valid email or phone number."));
      c = { phone };
    }
    setBusy(true);
    setError("");
    try {
      await forgotPassword(c);
      setContact(c);
      setStep("reset");
    } catch (ex) {
      setError(t(reason(ex)));
    } finally {
      setBusy(false);
    }
  }
  // Step 2: sets the new password.
  async function reset(e) {
    e.preventDefault();
    if (!code.trim()) return setError(t("Enter the code."));
    const bad = passwordProblem(pw);
    if (bad) return setError(t(bad));
    setBusy(true);
    setError("");
    try {
      await resetPassword(contact, code.trim(), pw);
      setStep("done");
    } catch (ex) {
      setError(t(reason(ex)));
    } finally {
      setBusy(false);
    }
  }
  const sentTo = contact && (contact.email || contact.phone);
  return (
    <AuthShell
      title={t("Forgot your password?")}
      subtitle={
        step === "ask"
          ? t("Enter your email or phone to get a code.")
          : step === "reset"
            ? `${t("Code sent to")} ${sentTo}`
            : ""
      }
      foot={step === "done" ? null : <Link to="/login">{t("← Back to log in")}</Link>}
    >
      {step === "ask" && (
        <form onSubmit={ask} noValidate className="ax-form">
          <div className="ax-field">
            <label htmlFor="fp-id">{t("Email or phone number")}</label>
            <div className="ax-input">
              <Icon name="mailOpen" size={18} />
              <input
                id="fp-id"
                type="text"
                autoComplete="username"
                value={id}
                onChange={(e) => setId(e.target.value)}
                placeholder="name@example.com"
              />
            </div>
          </div>
          {error && (
            <p className="ax-err" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="ax-submit" disabled={busy}>
            {t("Send code")}
          </button>
        </form>
      )}
      {step === "reset" && (
        <form onSubmit={reset} noValidate className="ax-form">
          <div className="ax-field">
            <label htmlFor="fp-code">{t("Code")}</label>
            <div className="ax-input">
              <Icon name="shieldCheck" size={18} />
              <input
                id="fp-code"
                inputMode="numeric"
                autoComplete="one-time-code"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\s/g, ""))}
              />
            </div>
          </div>
          <div className="ax-field">
            <label htmlFor="fp-pw">{t("New password")}</label>
            <div className="ax-input">
              <Icon name="lock" size={18} />
              <input
                id="fp-pw"
                type={show ? "text" : "password"}
                autoComplete="new-password"
                value={pw}
                onChange={(e) => setPw(e.target.value)}
                placeholder={t("At least 8 characters")}
              />
              <EyeButton shown={show} onToggle={() => setShow(!show)} />
            </div>
          </div>
          {error && (
            <p className="ax-err" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="ax-submit" disabled={busy}>
            {t("Change password")}
          </button>
          <button
            type="button"
            className="ax-link ax-linkbtn"
            onClick={() => {
              setStep("ask");
              setError("");
              setCode("");
            }}
          >
            {t("Send a new code")}
          </button>
        </form>
      )}
      {step === "done" && (
        <div role="status" className="ax-form">
          <p>{t("Password changed.")}</p>
          <Link to="/login" className="ax-submit ax-submit--link">
            {t("Go to log in")}
          </Link>
        </div>
      )}
    </AuthShell>
  );
}
