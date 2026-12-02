import { useState } from "react";
import Icon from "./Icon.jsx";
import { useT } from "../utils/language.js";
import { toE164 } from "../utils/phone.js";
import { phoneRequestCode, phoneContinue } from "../utils/auth.js";
// Login or sign-up with a phone number. First the number, then the code from the SMS.
export default function PhoneAuth({ mode, role, keep, onDone }) {
  const t = useT();
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [challengeId, setChallengeId] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  // Checks the number format and asks for the SMS code.
  async function send(e) {
    if (e) e.preventDefault();
    const e164 = toE164(phone);
    if (!e164) return setError(t("Enter a phone number like +251 912 345 678"));
    setBusy(true);
    setError("");
    const r = await phoneRequestCode(e164);
    setBusy(false);
    if (!r.ok) return setError(t(r.error));
    setChallengeId(r.challengeId);
    setCode("");
  }
  // Sends the code and continues with login or sign-up.
  async function verify(e) {
    e.preventDefault();
    if (!/^\d{6}$/.test(code)) return setError(t("Enter the 6-digit code."));
    setBusy(true);
    setError("");
    const r = await phoneContinue({ challengeId, code, mode, role, remember: keep });
    setBusy(false);
    if (!r.ok) return setError(t(r.error));
    onDone(r.user);
  }
  if (!challengeId)
    return (
      <form onSubmit={send} noValidate className="ax-form">
        <div className="ax-field">
          <label htmlFor="ax-phone">{t("Phone number")}</label>
          <div className="ax-input">
            <Icon name="phone" size={16} />
            <input
              id="ax-phone"
              type="tel"
              autoComplete="tel"
              placeholder="+251 912 345 678"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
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
          <Icon name="arrowRight" size={16} />
        </button>
      </form>
    );
  return (
    <form onSubmit={verify} noValidate className="ax-form">
      <div className="ax-field">
        <label htmlFor="ax-code">{t("6-digit code")}</label>
        <p className="ax-sub">
          {t("We sent a code to")} {toE164(phone)}
        </p>
        <div className="ax-input">
          <Icon name="lock" size={16} />
          <input
            id="ax-code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength="6"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
          />
        </div>
      </div>
      {error && (
        <p className="ax-err" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="ax-submit" disabled={busy}>
        {t(mode === "login" ? "auth.login" : "Create account")}
        <Icon name="arrowRight" size={16} />
      </button>
      <p className="ax-resend">
        <button type="button" disabled={busy} onClick={send}>
          {t("Send a new code")}
        </button>
      </p>
    </form>
  );
}
