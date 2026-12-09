import { useEffect, useCallback, useRef, useState } from "react";
import { tableNavigation } from "../utils/tableNavigation.js";
import { useSearchParams } from "react-router-dom";
import { api } from "../api/client.js";
import { useT, useLanguage } from "../utils/language.js";
import { usePage, Status } from "./ManagementShared.jsx";
import { Badge, readable, AccountLink, Empty, Pager } from "./AdminUI.jsx";
import { requestError } from "../utils/requestErrors.js";
import { when } from "../utils/jobText.js";
import { listAdminReports, reviewReport, listAdminCases, reviewCase } from "../api/admin.js";
import { listFeedback, moderateFeedback } from "../api/management.js";
const config = {
 reports: {statuses:["OPEN","IN_REVIEW","RESOLVED","DISMISSED"],load:(page,status)=>listAdminReports({page,size:20,status}),save:(r,status,f)=>reviewReport(r.id,status,f.note)},
 support: {statuses:["OPEN","IN_REVIEW","RESOLVED","CLOSED"],load:(page,status)=>listAdminCases({page,size:20,status}),save:(r,status,f)=>reviewCase(r.id,{status,internalNote:f.note||null,resolutionOutcome:f.outcome||null})},
 feedback: {statuses:[],load:page=>listFeedback(page),save:(r,status,f)=>moderateFeedback(r.id,status==="VISIBLE",f.note)}
};
export default function AdminQueue({kind}) {
 const t=useT();const [lang]=useLanguage();const cfg=config[kind];
 const [status,setStatus]=useState(cfg.statuses[0]||"");const [revision,setRevision]=useState(0);
 const load=useCallback(page=>cfg.load(page,status),[cfg,status]);const paging=usePage(load,revision);const {data,error}=paging;
 const [selected,setSelected]=useState(null);const [form,setForm]=useState({note:"",outcome:""});const [next,setNext]=useState("");const [confirm,setConfirm]=useState(false);
 const [busy,setBusy]=useState(false);const lock=useRef(false);const [actionError,setError]=useState("");const [notice,setNotice]=useState("");
 const [params]=useSearchParams();
 const caseId=params.get("caseId");
 useEffect(()=>{if(kind!=="support"||!caseId)return;let live=true;api(`/admin/support-cases/${encodeURIComponent(caseId)}`).then(row=>{if(live)open(row);}).catch(e=>live&&setError(requestError(e,t)));return()=>{live=false;};},[kind,caseId]);
 const detailRef=useRef(null);
 useEffect(()=>{if(selected){detailRef.current?.scrollIntoView({block:"start",behavior:"smooth"});detailRef.current?.focus({preventScroll:true});}},[selected]);
 function open(row){setSelected(row);setForm({note:"",outcome:""});setNext(kind==="feedback"?(row.visible?"HIDDEN":"VISIBLE"):cfg.statuses.find(s=>s!==row.status));setConfirm(false);setError("");}
 async function save(e){e.preventDefault();if(lock.current)return;if(kind==="feedback"&&!form.note.trim())return setError(t("Enter a moderation reason."));if(!confirm){setConfirm(true);return;}lock.current=true;setBusy(true);setError("");try{await cfg.save(selected,next,{note:form.note.trim(),outcome:form.outcome.trim()});setSelected(null);setRevision(n=>n+1);setNotice(t("Saved."));}catch(e){setError(requestError(e,t));}finally{lock.current=false;setBusy(false);}}
 function page(n){setSelected(null);setError("");paging.setPage(n);}
 return <div className="admin-page au-queue">
 {cfg.statuses.length>0&&<div className="au-filters" role="group" aria-label={t("Status")}>{cfg.statuses.map(s=><button key={s} aria-pressed={status===s} disabled={busy} className={status===s?"is-on":""} onClick={()=>{setStatus(s);page(0);}}>{t(readable(s))}</button>)}</div>}
 <Status error={error} notice={notice}/><div className="admin-card au-list-card"><div className="au-list-head"><h2>{t(kind==="feedback"?"Reviews":kind==="support"?"Support requests":"User reports")}</h2><button disabled={!data||busy} onClick={()=>setRevision(n=>n+1)}>{t("Refresh")}</button></div>
 {!data&&!error&&<p className="au-loading" role="status">{t("Loading…")}</p>}{data?.items.length===0&&<Empty/>}
 {data?.items.length>0&&<div className="admin-scroll"><table className="admin-table"><thead><tr><th>{t("Summary")}</th><th>{t("Status")}</th><th>{t("Created")}</th></tr></thead><tbody>{data.items.map(r=><tr key={r.id} {...tableNavigation(()=>open(r),busy)}><td><strong>{kind==="feedback"?`${r.rating}/5 · ${t(readable(r.direction))}`:t(readable(r.category||r.type))}</strong><p className="au-preview">{r.description||r.comment||t("No comment")}</p><small title={r.id}>{r.id.slice(0,8)}…</small></td><td><Badge value={kind==="feedback"?(r.visible?"VISIBLE":"HIDDEN"):r.status}/></td><td>{when(r.createdAt,lang,true)}</td></tr>)}</tbody></table></div>}
 <Pager {...paging} setPage={page} hasNext={data?.hasNext} busy={!data||busy}/></div>
 {selected&&<section ref={detailRef} tabIndex={-1} className="admin-card au-detail" aria-label={t("Review details")}><div className="au-list-head"><div><p className="au-eyebrow">{t("Review details")}</p><h2>{t(readable(selected.category||selected.type||selected.direction))}</h2></div><button disabled={busy} onClick={()=>setSelected(null)}>{t("Close")}</button></div>
 <div className="au-detail-grid"><div><Badge value={kind==="feedback"?(selected.visible?"VISIBLE":"HIDDEN"):selected.status}/><p className="au-description">{selected.description||selected.comment}</p><dl><dt>{t("Record ID")}</dt><dd><code>{selected.id}</code></dd>{kind==="feedback"?<><dt>{t("From")}</dt><dd><AccountLink id={selected.raterAccountId}/></dd><dt>{t("To")}</dt><dd><AccountLink id={selected.rateeAccountId}/></dd></>:<><dt>{t(kind==="support"?"Created by":"Reported account")}</dt><dd><AccountLink id={selected.creatorAccountId||selected.reportedAccountId}/></dd></>}<dt>{t("Previous decision")}</dt><dd>{selected.moderationNote||selected.moderationReason||selected.resolutionOutcome||"—"}</dd>{selected.internalNote&&<><dt>{t("Internal note")}</dt><dd>{selected.internalNote}</dd></>}</dl></div>
 <form className="au-action-form" onSubmit={save}><h3>{t("Record a decision")}</h3><Status error={actionError}/><label>{t("New status")}<select disabled={busy} value={next} onChange={e=>{setNext(e.target.value);setConfirm(false);}}>{(kind==="feedback"?[selected.visible?"HIDDEN":"VISIBLE"]:cfg.statuses.filter(s=>s!==selected.status)).map(s=><option key={s} value={s}>{t(readable(s))}</option>)}</select></label>
 <label>{t(kind==="support"?"Internal note":kind==="feedback"?"Reason":"Moderation note")}<textarea required={kind==="feedback"} disabled={busy} maxLength={kind==="support"?2000:1000} value={form.note} onChange={e=>{setForm({...form,note:e.target.value});setConfirm(false);}}/></label><small>{t(kind==="support"?"Only administrators can see this note.":"This reason may be shown to the user.")}</small>
 {kind==="support"&&<label>{t("Outcome visible to the user")}<textarea maxLength={1000} disabled={busy} value={form.outcome} onChange={e=>{setForm({...form,outcome:e.target.value});setConfirm(false);}}/></label>}
 {confirm&&<p className="au-confirm" role="status">{t("Confirm this decision for record")} <code>{selected.id}</code>: {t(readable(next))}</p>}<div className="mg-actions"><button className="au-primary" disabled={busy}>{t(busy?"Saving…":confirm?"Confirm":"Review change")}</button>{confirm&&<button type="button" disabled={busy} onClick={()=>setConfirm(false)}>{t("Cancel")}</button>}</div></form></div></section>}
 </div>;
}
