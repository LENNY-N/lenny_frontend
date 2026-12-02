import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useT } from "../utils/language.js";
import useAuth, { logout, passwordProblem } from "../utils/auth.js";
import EyeButton from "./EyeButton.jsx";
import { requestPasswordCode, changePassword } from "../api/password.js";
// Changes a backend error into a message the user can understand.
function reason(e) {
  if (e.code === "identity.password_otp_invalid") return "Invalid or expired code.";
  if (e.code === "identity.password_policy")
    return "Choose a stronger password.";
  if (e.status === 429) return "Too many requests. Try again in a minute.";
  return e.message;
}
// Settings card to change the password. A code is sent first, then the user types the code and the new password.
export default function ChangePassword() {
  const t = useT();
  const nav = useNavigate();
  const [account] = useAuth();
  const channels = [];
  if (account && account.email) channels.push("EMAIL");
  if (account && account.phone) channels.push("PHONE");
  const [channel, setChannel] = useState("");
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  const [pw, setPw] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (channels.length === 0) return null;
  const use = channel || channels[0];
  // Sends the code to the chosen email or phone.
  async function send() {
    setBusy(true);
    setError("");
    try {
      await requestPasswordCode(use);
      setSent(true);
    } catch (ex) {
      setError(t(reason(ex)));
    } finally {
      setBusy(false);
    }
  }
  // Saves the new password. The backend wants a new login after that, so the user is signed out.
  async function save(e) {
    e.preventDefault();
    if (!code.trim()) return setError(t("Enter the code."));
    const bad = passwordProblem(pw);
    if (bad) return setError(t(bad));
    setBusy(true);
    setError("");
    try {
      await changePassword(use, code.trim(), pw);
      await logout();
      nav("/login");
    } catch (ex) {
      setError(t(reason(ex)));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="as-card acs-card">
      <h2 className="acs-h">{t("Password")}</h2>
      {!sent ? (
        <div className="acs-row">
          <div>
            <b>{t("Change your password")}</b>
            <small>{t("We'll send a code to confirm it's you.")}</small>
          </div>
          <span className="acs-photo__btns">
            {channels.length > 1 && (
              <select aria-label={t("Send the code to")} value={use} onChange={(e) => setChannel(e.target.value)}>
                <option value="EMAIL">{t("Email")}</option>
                <option value="PHONE">{t("Phone")}</option>
              </select>
            )}
            <button type="button" className="acs-btn" disabled={busy} onClick={send}>
              {t("Send me a code")}
            </button>
          </span>
        </div>
      ) : (
        <form onSubmit={save} noValidate className="acs-pw">
          <label htmlFor="cp-code">{t("Code")}</label>
          <input id="cp-code" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value.replace(/\s/g, ""))} />
          <label htmlFor="cp-pw">{t("New password")}</label>
          <div className="acs-eye">
            <input id="cp-pw" type={show ? "text" : "password"} autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
            <EyeButton shown={show} onToggle={() => setShow(!show)} />
          </div>
          <div className="acs-pw__btns">
            <button type="submit" className="acs-btn" disabled={busy}>
              {t("Change password")}
            </button>
            <button type="button" className="acs-btn" disabled={busy} onClick={send}>
              {t("Send a new code")}
            </button>
          </div>
        </form>
      )}
      {error && (
        <p className="pj-error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
