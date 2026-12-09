import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useT } from "../utils/language.js";
import useAuth from "../utils/auth.js";
import { requestError } from "../utils/requestErrors.js";
import { listAdminAccounts, getAdminAccount, changeAccountStatus } from "../api/management.js";
import { Badge, Empty, Pager, readable } from "../components/AdminUI.jsx";
import { Status } from "../components/ManagementShared.jsx";
const FILTERS = {
  role: ["CUSTOMER", "SERVICE_PROVIDER", "ADMIN"], status: ["ACTIVE", "SUSPENDED", "DEACTIVATED"],
  verificationType: ["CUSTOMER", "PROVIDER"], verificationStatus: ["NOT_SUBMITTED", "PENDING", "APPROVED", "REJECTED"],
};
function Verifications({ items }) {
  const t = useT();
  return items.length ? items.map(v => <div key={v.id} className="au-verification-summary"><small>{t(readable(v.type))}</small> <Badge value={v.status} /></div>) : <span>{t("Not submitted")}</span>;
}
export default function AdminAccounts() {
  const { accountId } = useParams();
  return accountId ? <AccountDetail key={accountId} id={accountId} /> : <AccountDirectory />;
}
function AccountDirectory() {
  const t = useT(); const [params, setParams] = useSearchParams(); const nav = useNavigate();
  const [search, setSearch] = useState(params.get("search") || "");
  const [data, setData] = useState(null); const [error, setError] = useState(""); const [reload, setReload] = useState(0);
  const page = Math.max(0, Number.parseInt(params.get("page"), 10) || 0);
  const query = params.toString();
  useEffect(() => { setSearch(params.get("search") || ""); }, [query]);
  useEffect(() => {
    if (params.get("id")) { nav(`/admin/accounts/${encodeURIComponent(params.get("id"))}`, {replace:true}); return; }
    let live = true; setData(null); setError("");
    listAdminAccounts({...Object.fromEntries(params), page, size:20})
      .then(r => live && setData(r)).catch(e => live && setError(requestError(e,t)));
    return () => { live = false; };
  }, [query, reload]);
  function update(key, value) { const next = new URLSearchParams(params); if(value) next.set(key,value); else next.delete(key); next.delete("page");setParams(next); }
  return <div className="ad-page au-directory">
    <form className="au-search-form" onSubmit={e=>{e.preventDefault();update("search",search.trim());}}>
      <label htmlFor="account-search">{t("Find an account")}</label>
      <div className="mg-actions"><input id="account-search" type="search" maxLength={200} value={search} onChange={e=>setSearch(e.target.value)} placeholder={t("Name, email, phone, or account ID")}/><button className="au-primary">{t("Search")}</button></div>
    </form>
    <div className="au-directory-filters">{Object.entries(FILTERS).map(([key,values])=><label key={key}>{t({role:"Role",status:"Account status",verificationType:"Verification type",verificationStatus:"Verification status"}[key])}<select value={params.get(key)||""} onChange={e=>update(key,e.target.value)}><option value="">{t("All")}</option>{values.map(v=><option key={v} value={v}>{t(readable(v))}</option>)}</select></label>)}<button onClick={()=>{setSearch("");setParams({});}}>{t("Clear filters")}</button></div>
    <Status error={error}/>{error&&<button onClick={()=>setReload(n=>n+1)}>{t("Retry")}</button>}
    <div className="ad-card au-list-card"><div className="au-list-head"><h2>{t("Accounts")}{data?` (${data.totalItems})`:""}</h2><button disabled={!data} onClick={()=>setReload(n=>n+1)}>{t("Refresh")}</button></div>
    {!data&&!error&&<p className="au-loading" role="status">{t("Loading…")}</p>}{data?.items.length===0&&<Empty title="No accounts match your filters." description="Try another name, contact, or filter."/>}
    {data?.items.length>0&&<div className="ad-scroll"><table className="ad-table"><thead><tr>{["Account","Contact","Roles","Status","Verification","Joined","Action"].map(x=><th key={x}>{t(x)}</th>)}</tr></thead><tbody>{data.items.map(a=><tr key={a.id}><td><strong>{a.fullName||t("Profile not completed")}</strong><br/><small title={a.id}>{a.id.slice(0,8)}…</small></td><td><div>{a.email||"—"}</div><div>{a.phone||"—"}</div></td><td>{a.roles.map(r=><div key={r}>{t(readable(r))}</div>)}</td><td><Badge value={a.status}/></td><td><Verifications items={a.verifications}/></td><td>{new Date(a.createdAt).toLocaleDateString()}</td><td><Link className="au-open-account" to={`/admin/accounts/${a.id}?${params}`} >{t("View account")} →</Link></td></tr>)}</tbody></table></div>}
    <Pager page={page} setPage={n=>{const next=new URLSearchParams(params);next.set("page",n);setParams(next);}} hasNext={data?.hasNext} busy={!data}/></div>
  </div>;
}
function AccountDetail({id}) {
  const t=useT(); const location=useLocation(); const [me]=useAuth();
  const [detail,setDetail]=useState(null);const [error,setError]=useState("");const [notice,setNotice]=useState("");const [revision,setRevision]=useState(0);
  const [status,setStatus]=useState("SUSPENDED");const [confirm,setConfirm]=useState(false);const [busy,setBusy]=useState(false);const lock=useRef(false);
  useEffect(()=>{let live=true;setError("");getAdminAccount(id).then(r=>{if(live){setDetail(r);setStatus(r.account.status==="SUSPENDED"?"ACTIVE":"SUSPENDED");}}).catch(e=>live&&setError(requestError(e,t)));return()=>{live=false;};},[id,revision]);
  async function save(e){e.preventDefault();if(lock.current)return;if(!confirm){setConfirm(true);return;}lock.current=true;setBusy(true);setError("");try{await changeAccountStatus(id,status);setConfirm(false);setNotice(t("Saved."));setRevision(n=>n+1);}catch(e){setError(requestError(e,t));}finally{lock.current=false;setBusy(false);}}
  const back="/admin/accounts"+location.search;
  const account=detail?.account;
  return <div className="ad-page"><Link to={back}>← {t("Back to accounts")}</Link><Status error={error} notice={notice}/>{error&&<button onClick={()=>setRevision(n=>n+1)}>{t("Retry")}</button>}
  {!detail&&!error&&<p role="status">{t("Loading…")}</p>}{detail&&<>
  <section className="ad-card"><div className="au-list-head"><div><h2>{account.fullName||account.email||account.phone||t("Profile not completed")}</h2><code>{account.id}</code></div><Badge value={account.status}/></div>
  <dl className="au-profile-grid">{[["Email",account.email],["Email verification",t(account.emailVerified?"Verified":"Not verified")],["Phone",account.phone],["Phone verification",t(account.phoneVerified?"Verified":"Not verified")],["Roles",account.roles.map(readable).join(", ")],["Marketplace mode",account.marketplaceMode?readable(account.marketplaceMode):null],["Date of birth",detail.dateOfBirth],["Gender",detail.gender?readable(detail.gender):null],["Joined",new Date(account.createdAt).toLocaleString()],["Updated",new Date(account.updatedAt).toLocaleString()]].map(([k,v])=><div key={k}><dt>{t(k)}</dt><dd>{v||"—"}</dd></div>)}</dl></section>
  {[detail.customerProfile&&["Customer profile",detail.customerProfile],detail.providerProfile&&["Provider profile",detail.providerProfile]].filter(Boolean).map(([title,profile])=><section className="ad-card" key={title}><h2>{t(title)}</h2><dl className="au-profile-grid">{Object.entries(profile).map(([key,value])=><div key={key}><dt>{t(readable(key.replace(/([a-z])([A-Z])/g,"$1_$2")))}</dt><dd>{Array.isArray(value)?value.length?value.map((item,i)=><div key={i}>{typeof item==="string"?item:<>{item.title}{item.issuer&&` · ${item.issuer}`}{item.awardedYear&&` · ${item.awardedYear}`}{item.description&&<p>{item.description}</p>}{item.imageUrl&&<a href={item.imageUrl} target="_blank" rel="noopener noreferrer">{t("View image")}</a>}</>}</div>):"—":typeof value==="boolean"?t(value?"Complete":"Incomplete"):value||"—"}</dd></div>)}</dl></section>)}
  {!detail.customerProfile&&!detail.providerProfile&&<section className="ad-card"><p>{t("No marketplace profile yet.")}</p></section>}
  <section className="ad-card"><h2>{t("Marketplace verification")}</h2>{account.verifications.length===0?<p>{t("Not submitted")}</p>:account.verifications.map(v=><div className="au-verification-row" key={v.id}><div><h3>{t(readable(v.type))}</h3><Badge value={v.status}/><p>{t("Submitted")}: {v.submittedAt?new Date(v.submittedAt).toLocaleString():"—"}</p></div><Link to={`/admin/verifications?verificationId=${v.id}&returnTo=${encodeURIComponent(location.pathname+location.search)}`}>{t("View evidence and history")} →</Link></div>)}</section>
  <section className="ad-card"><h2>{t("Manage account access")}</h2>{me?.id===id?<p>{t("You cannot change your own account status.")}</p>:<form className="au-action-form" onSubmit={save}><p>{t("Changing account status signs out existing sessions.")}</p><label>{t("New status")}<select value={status} disabled={busy} onChange={e=>{setStatus(e.target.value);setConfirm(false);}}>{["ACTIVE","SUSPENDED"].filter(s=>s!==account.status).map(s=><option key={s} value={s}>{t(readable(s))}</option>)}</select></label>{confirm&&<p className="au-confirm">{t("Confirm account status change")}: <strong>{account.fullName||account.email||account.phone||id}</strong> ({id}) · {t(readable(account.status))} → {t(readable(status))}</p>}<div className="mg-actions"><button className="au-primary" disabled={busy}>{t(busy?"Saving…":confirm?"Confirm":"Review change")}</button>{confirm&&<button type="button" disabled={busy} onClick={()=>setConfirm(false)}>{t("Cancel")}</button>}</div></form>}</section>
  </>}</div>;
}
