import { useEffect, useId, useRef, useState } from "react";
import { changeAdminAccess } from "../api/management.js";
import { requestError } from "../utils/requestErrors.js";
import { useT } from "../utils/language.js";
import Icon from "./Icon.jsx";

// Native modal focus trapping and Escape handling keep sensitive access changes keyboard accessible.
export default function AdminAccessDialog({ account, onChanged, onClose }) {
  const t = useT();
  const dialog = useRef(null);
  const lock = useRef(false);
  const titleId = useId();
  const descriptionId = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const enabled = !account.roles.includes("ADMIN");
  const name = account.fullName || account.email || account.phone || account.id;
  useEffect(() => { if (!dialog.current.open) dialog.current.showModal(); }, []);

  async function confirm(event) {
    event.preventDefault();
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const updated = await changeAdminAccess(account.id, enabled);
      if (updated?.id !== account.id || updated.adminAccess !== enabled || !Array.isArray(updated.roles) ||
          updated.roles.includes("ADMIN") !== enabled) {
        throw new Error("The server returned an unexpected response. Refresh the account before trying again.");
      }
      setResult(updated);
      onChanged(updated);
    } catch (exception) {
      setError(requestError(exception, t));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return <dialog ref={dialog} className="au-admin-access-dialog" aria-labelledby={titleId}
    aria-describedby={descriptionId} onClose={() => onClose(Boolean(result))} onCancel={event => { if (lock.current) event.preventDefault(); }}>
    <div className="au-section-heading">
      <span className="au-section-icon"><Icon name={result ? "checkCircle" : "shieldCheck"} size={22} /></span>
      <h2 id={titleId}>{t(result ? (enabled ? "Administrator access granted" : "Administrator access removed")
        : (enabled ? "Promote to admin?" : "Demote this admin?"))}</h2>
    </div>
    <p className="au-admin-access-person">{name}</p>
    <p id={descriptionId}>{t(result
      ? (enabled ? "This account now has administrator access and can promote or demote other administrators."
        : "Administrator access has been removed. Existing customer or provider access is preserved; admin-only accounts become customers.")
      : (enabled ? "This person will be able to manage the platform and promote or demote other administrators."
        : "This person will lose administrator access. Their account, profiles, and customer or provider roles will be kept."))}</p>
    {(!result || result.reauthenticationRequired) && <p>{t(result
      ? "Their previous sessions have ended. They must sign in again to use their updated access."
      : "Their current sessions will end, and they will need to sign in again.")}</p>}
    {error && <p className="pj-error" role="alert">{error}</p>}
    {result ? <div className="mg-actions"><button autoFocus className="au-primary" type="button"
      onClick={() => dialog.current.close()}>{t("Done")}</button></div>
      : <form onSubmit={confirm} aria-busy={busy}>
        <div className="mg-actions">
          <button autoFocus type="button" disabled={busy} onClick={() => dialog.current.close()}>{t("Cancel")}</button>
          <button className={enabled ? "au-primary" : "au-danger-button"} disabled={busy} type="submit">
            {t(busy ? "Saving…" : enabled ? "Confirm promotion" : "Confirm demotion")}
          </button>
        </div>
      </form>}
  </dialog>;
}
