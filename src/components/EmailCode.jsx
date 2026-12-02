import { useState } from "react";
import { useT } from "../utils/language.js";
import { verifyEmailCode, resendVerification } from "../utils/auth.js";
// Box where the user types the 6-digit email code, with a Resend button.
export default function EmailCode({ email, onVerified }) {
  const t = useT();
  const [code, setCode] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  // Checks the code is 6 digits before sending it to the backend.
  async function verify() {
    if (!/^\d{6}$/.test(code)) return setNote(t("Enter the 6-digit code."));
    setBusy(true);
    setNote("");
    const r = await verifyEmailCode(email, code);
    setBusy(false);
    if (!r.ok) return setNote(t(r.error));
    setCode("");
    onVerified();
  }
  // Asks the backend for a new code.
  async function resend() {
    setBusy(true);
    const r = await resendVerification(email);
    setBusy(false);
    setNote(r.ok ? t("New code sent.") : t(r.error));
  }
  return (
    <div className="ec">
      <input
        aria-label={t("6-digit code")}
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength="6"
        placeholder="123456"
        value={code}
        onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            verify();
          }
        }}
      />
      <button type="button" className="ec-go" disabled={busy} onClick={verify}>
        {t("Verify")}
      </button>
      <button type="button" disabled={busy} onClick={resend}>
        {t("Send a new code")}
      </button>
      {note && (
        <p className="ec-note" role="status">
          {note}
        </p>
      )}
    </div>
  );
}
