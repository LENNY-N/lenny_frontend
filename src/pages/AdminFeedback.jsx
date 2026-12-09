import { useRef, useState } from "react";
import { useT } from "../utils/language.js";
import { requestError } from "../utils/requestErrors.js";
import { listFeedback, moderateFeedback } from "../api/management.js";
import { usePage, PageNav, Status } from "../components/ManagementShared.jsx";
export default function AdminFeedback() {
 const t = useT(); const [revision, setRevision] = useState(0);
 const paging = usePage(listFeedback, revision); const {data, error} = paging;
 const [edit, setEdit] = useState(null); const [reason, setReason] = useState("");
 const [busy, setBusy] = useState(false); const lock = useRef(false);
 const [actionError, setError] = useState(""); const [notice, setNotice] = useState("");
 async function save(e) {
  e.preventDefault(); if (lock.current) return;
  if (!reason.trim()) return setError(t("Enter a moderation reason."));
  lock.current = true; setBusy(true); setError(""); setNotice("");
  try { await moderateFeedback(edit.id, !edit.visible, reason.trim()); setEdit(null); setRevision(n=>n+1); setNotice(t("Saved.")); }
  catch(e) { setError(requestError(e,t)); } finally {lock.current=false;setBusy(false);}
 }
 return <div className="ad-page mg"><h1>{t("Review moderation")}</h1><Status error={actionError || error} notice={notice}/>
 {!data && !error && <p>{t("Loading…")}</p>}{data?.items.length === 0 && <p>{t("No reviews.")}</p>}
 {data?.items.map(r=><article className="as-card" key={r.id}><p><b>{r.rating}/5</b> · {t(r.visible ? "Visible" : "Hidden")} · {r.direction}</p><p>{r.comment}</p>
 <p>{t("Booking")}: <code>{r.bookingId}</code></p><p>{t("From")}: <code>{r.raterAccountId}</code></p><p>{t("To")}: <code>{r.rateeAccountId}</code></p>
 {r.moderationReason && <p>{r.moderationReason}</p>}
 <button disabled={busy} onClick={()=>{setEdit(r);setReason("");setError("");}}>{t(r.visible ? "Hide review" : "Restore review")}</button>
 {edit?.id === r.id && <form onSubmit={save}><label>{t("Reason")}<textarea required maxLength={1000} value={reason} disabled={busy} onChange={e=>setReason(e.target.value)}/></label><div className="mg-actions"><button disabled={busy}>{t("Confirm")}</button><button type="button" disabled={busy} onClick={()=>setEdit(null)}>{t("Cancel")}</button></div></form>}
 </article>)}<PageNav {...paging} setPage={page=>{setEdit(null);setError("");paging.setPage(page);}}/></div>;
}
