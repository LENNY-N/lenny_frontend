import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Badge } from "../components/AdminUI.jsx";
import { useT } from "../utils/language.js";
import { requestError } from "../utils/requestErrors.js";
import { changeAccountStatus } from "../api/management.js";
import { Status } from "../components/ManagementShared.jsx";
export default function AdminAccounts() {
 const t = useT();
 const [params] = useSearchParams();
 const [id, setId] = useState(params.get("id") || ""); const [status, setStatus] = useState("SUSPENDED");
 const [review, setReview] = useState(null); const [result, setResult] = useState(null);
 const [busy, setBusy] = useState(false); const lock = useRef(false); const [error, setError] = useState("");
 useEffect(()=>{setId(params.get("id")||"");setReview(null);setResult(null);},[params]);
 function prepare(e) {
  e.preventDefault(); setError(""); setResult(null);
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id.trim())) return setError(t("Enter a valid account UUID."));
  setReview({ id: id.trim(), status });
 }
 async function confirm() {
  if (lock.current) return; lock.current = true; setBusy(true); setError("");
  try { setResult(await changeAccountStatus(review.id, review.status)); setReview(null); }
  catch(e) { setError(requestError(e, t)); }
  finally { lock.current = false; setBusy(false); }
 }
 return <div className="ad-page mg"><h2>{t("Manage account access")}</h2><p>{t("Enter the account ID from a report, review, or verification. No account directory is available.")}</p>
 <Status error={error} />
 <form className="ad-card au-account-form" onSubmit={prepare}><label>{t("Account ID")}<input value={id} onChange={e => {setId(e.target.value); setReview(null);}} disabled={busy} required /></label>
 <label>{t("New status")}<select value={status} disabled={busy} onChange={e => {setStatus(e.target.value); setReview(null);}}><option value="SUSPENDED">{t("Suspended")}</option><option value="ACTIVE">{t("Active")}</option></select></label>
 <button disabled={busy}>{t("Review change")}</button></form>
 {review && <section className="as-card"><p>{t("Confirm account status change")}: <code>{review.id}</code> → {review.status}</p><div className="mg-actions"><button disabled={busy} onClick={confirm}>{t("Confirm")}</button><button disabled={busy} onClick={() => setReview(null)}>{t("Cancel")}</button></div></section>}
 {result && <p role="status">{t("Saved.")} <code>{result.id}</code>: <Badge value={result.status}/></p>}</div>;
}
