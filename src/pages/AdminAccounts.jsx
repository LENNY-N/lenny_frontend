import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useT } from "../utils/language.js";
import useAuth from "../utils/auth.js";
import { requestError } from "../utils/requestErrors.js";
import { listAdminAccounts, getAdminAccount, changeAccountStatus, deleteAdminAccount } from "../api/management.js";
import Icon from "../components/Icon.jsx";
import { safeHttpUrl } from "../utils/urls.js";
import { Badge, Empty, Pager, readable } from "../components/AdminUI.jsx";
import { Status } from "../components/ManagementShared.jsx";
import AdminAccessDialog from "../components/AdminAccessDialog.jsx";
const FILTERS = {
  role: ["CUSTOMER", "SERVICE_PROVIDER", "ADMIN"], status: ["ACTIVE", "SUSPENDED", "DEACTIVATED"],
  verificationType: ["CUSTOMER", "PROVIDER"], verificationStatus: ["NOT_SUBMITTED", "PENDING", "APPROVED", "REJECTED"],
};
function Verifications({ items }) {
  const t = useT();
  return items.length ? items.map(v => <div key={v.id} className="au-verification-summary" title={`${t(readable(v.type))}: ${t(readable(v.status))}`} aria-label={`${t(readable(v.type))}: ${t(readable(v.status))}`}><Icon name={v.type === "PROVIDER" ? "briefcase" : "user"} size={14}/><Badge value={v.status} /></div>) : <span>{t("Not submitted")}</span>;
}
export default function AdminAccounts({ headquarters = false }) {
  const { accountId } = useParams();
  return accountId ? <AccountDetail key={accountId} id={accountId} /> : <AccountDirectory key={headquarters ? "headquarters" : "accounts"} headquarters={headquarters} />;
}
function AccountDirectory({ headquarters }) {
  const t = useT(); const [params, setParams] = useSearchParams(); const nav = useNavigate();
  const location = useLocation();
  const [me] = useAuth();
  const [accessTarget, setAccessTarget] = useState(null);
  const listHeading = useRef(null);
  const [search, setSearch] = useState(params.get("search") || "");
  const [data, setData] = useState(null); const [error, setError] = useState(""); const [reload, setReload] = useState(0);
  const page = Math.max(0, Number.parseInt(params.get("page"), 10) || 0);
  const query = params.toString();
  useEffect(() => { setSearch(params.get("search") || ""); }, [query]);
  useEffect(() => {
    if (params.get("id")) { nav(`/admin/accounts/${encodeURIComponent(params.get("id"))}`, {replace:true}); return; }
    let live = true; setData(null); setError("");
    listAdminAccounts({...Object.fromEntries(params), ...(headquarters ? {role:"ADMIN"} : {}), page, size:20})
      .then(r => live && setData(r)).catch(e => live && setError(requestError(e,t)));
    return () => { live = false; };
  }, [query, reload, headquarters]);
  function update(key, value) { const next = new URLSearchParams(params); if(value) next.set(key,value); else next.delete(key); next.delete("page");setParams(next); }
  const accountPath = id => `/admin/accounts/${encodeURIComponent(id)}?${params}`;
  const accountState = { fromHeadquarters: headquarters };
  const headers = headquarters ? ["Person & contact", "Account access", "Joined", "Account type", "Admin access"]
    : ["Person & contact", "Account access", "Identity review", "Joined", "Account type"];
  return <div className="admin-page au-directory">
    <section className="admin-card au-directory-tools"><h2>{t(headquarters ? "Find an administrator" : "Find people")}</h2><p className="au-tools-hint">{t("Search by name or contact details, then narrow the results below.")}</p>
    <form className="au-search-form" onSubmit={e=>{e.preventDefault();update("search",search.trim());}}>
      <label htmlFor="account-search">{t("Find an account")}</label>
      <div className="mg-actions"><input id="account-search" type="search" maxLength={200} value={search} onChange={e=>setSearch(e.target.value)} placeholder={t("Name, email, phone, or account ID")}/><button className="au-primary">{t("Search")}</button></div>
    </form>
    <div className="au-directory-filters">{Object.entries(FILTERS).filter(([key])=>!headquarters||key==="status").map(([key,values])=><label key={key}>{t({role:"Registered role",status:"Account access",verificationType:"Identity type",verificationStatus:"Identity review"}[key])}<select value={params.get(key)||""} onChange={e=>update(key,e.target.value)}><option value="">{t("All")}</option>{values.map(v=><option key={v} value={v}>{t(readable(v))}</option>)}</select></label>)}<button onClick={()=>{setSearch("");setParams({});}}>{t("Clear filters")}</button></div><p className="au-tools-hint">{t(headquarters ? "All administrators can manage admin access. You cannot demote your own account." : "Account access controls sign-in. Identity review shows whether submitted documents were approved.")}</p></section>
    <Status error={error} notice={location.state?.accountDeleted ? t("Account deleted.") : ""}/>{error&&<button onClick={()=>setReload(n=>n+1)}>{t("Retry")}</button>}
    <div className="admin-card au-list-card"><div className="au-list-head"><h2 ref={listHeading} tabIndex={-1}>{t(headquarters ? "Administrators" : "Accounts")}{data?` (${data.totalItems})`:""}</h2><button disabled={!data} onClick={()=>setReload(n=>n+1)}>{t("Refresh")}</button></div>
    {!data&&!error&&<p className="au-loading" role="status">{t("Loading…")}</p>}{data?.items.length===0&&<Empty title={headquarters ? "No administrators match your filters." : "No accounts match your filters."} description="Try another name, contact, or filter."/>}
    {data?.items.length>0&&<div className="admin-scroll"><table className="admin-table au-accounts-table"><thead><tr>{headers.map(x=><th key={x}>{t(x)}</th>)}</tr></thead><tbody>{data.items.map(a=><tr key={a.id} className="au-account-row" tabIndex={0}
      onClick={e=>{if(!e.target.closest("a,button,input,select,textarea")&&!window.getSelection()?.toString()) nav(accountPath(a.id), {state:accountState});}}
      onKeyDown={e=>{if(e.target===e.currentTarget&&(e.key==="Enter"||e.key===" ")){e.preventDefault();nav(accountPath(a.id), {state:accountState});}}}>
      <td className="au-person-cell"><div className="au-person"><span className="au-person-avatar" aria-hidden="true">{(a.fullName||a.email||"?").slice(0,1).toUpperCase()}</span><div><Link className="au-person-name" state={accountState} to={accountPath(a.id)}>{a.fullName||a.email||a.phone||t("Profile not completed")}</Link>{headquarters&&a.id===me?.id&&<span className="au-contact-check">{t("Your account")}</span>}<div className="au-person-contact">{a.email&&<span>{a.email}</span>}{a.phone&&<span>{a.phone}</span>}</div>{!a.fullName&&<small className="au-person-incomplete">{t("Profile not completed")}</small>}</div></div></td>
      <td data-label={t("Account access")}><div className="au-access-cell"><Badge value={a.status}/></div></td>
      {!headquarters&&<td data-label={t("Identity review")}><Verifications items={a.verifications}/></td>}
      <td data-label={t("Joined")} className="au-joined">{new Date(a.createdAt).toLocaleDateString(undefined,{day:"numeric",month:"short",year:"numeric"})}</td>
      <td data-label={t("Account type")}><div className="au-account-types">{a.roles.map(r=><span key={r} className={"au-type-"+r.toLowerCase()}><Icon name={r === "SERVICE_PROVIDER" ? "briefcase" : r === "CUSTOMER" ? "user" : "shieldCheck"} size={14}/>{t(r === "SERVICE_PROVIDER" ? "Provider" : readable(r))}</span>)}</div></td>
      {headquarters&&<td data-label={t("Admin access")}><button type="button" className="au-danger-button" disabled={a.id===me?.id}
        aria-label={`${t("Demote")}: ${a.fullName||a.email||a.phone||a.id}`}
        title={a.id===me?.id?t("You cannot demote your own account."):undefined}
        onClick={()=>setAccessTarget(a)}>{t("Demote")}</button></td>}
    </tr>)}</tbody></table></div>}
    <Pager page={page} setPage={n=>{const next=new URLSearchParams(params);next.set("page",n);setParams(next);}} hasNext={data?.hasNext} busy={!data}/></div>
    {accessTarget&&<AdminAccessDialog account={accessTarget} onChanged={()=>setReload(n=>n+1)} onClose={changed=>{
      setAccessTarget(null);if(changed)listHeading.current?.focus();
    }}/>}
  </div>;
}
function AccountDetail({id}) {
  const t=useT(); const location=useLocation(); const [me]=useAuth();
  const navigate = useNavigate();
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [deleteText, setDeleteText] = useState("");
  const [accessTarget, setAccessTarget] = useState(null);
  const [detail,setDetail]=useState(null);const [error,setError]=useState("");const [notice,setNotice]=useState("");const [revision,setRevision]=useState(0);
  const [status,setStatus]=useState("SUSPENDED");const [confirm,setConfirm]=useState(false);const [busy,setBusy]=useState(false);const lock=useRef(false);
  useEffect(()=>{let live=true;setError("");getAdminAccount(id).then(r=>{if(live){setDetail(r);setStatus(r.account.status==="SUSPENDED"?"ACTIVE":"SUSPENDED");}}).catch(e=>live&&setError(requestError(e,t)));return()=>{live=false;};},[id,revision]);
  async function save(e){e.preventDefault();if(lock.current)return;if(!confirm){setConfirm(true);return;}lock.current=true;setBusy(true);setError("");try{await changeAccountStatus(id,status);setConfirm(false);setNotice(t("Saved."));setRevision(n=>n+1);}catch(e){setError(requestError(e,t));}finally{lock.current=false;setBusy(false);}}
  const back=(location.state?.fromHeadquarters ? "/admin/headquarters" : "/admin/accounts")+location.search;
  const account=detail?.account;
  const isAdmin = account?.roles.includes("ADMIN");
  const canPromote = account?.status === "ACTIVE" &&
    ((account.email && account.emailVerified) || (account.phone && account.phoneVerified));
  const canDelete = account && me?.id !== id && !account.roles.includes("ADMIN") &&
    account.roles.some(role => role === "CUSTOMER" || role === "SERVICE_PROVIDER");
  async function removeAccount(event) {
    event.preventDefault();
    if (lock.current || !canDelete || deleteText !== "DELETE") return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await deleteAdminAccount(id);
      const query = new URLSearchParams(location.search);
      query.delete("page");
      navigate("/admin/accounts" + (query.size ? "?" + query : ""), {
        replace: true, state: { accountDeleted: true },
      });
    } catch (exception) {
      setError(requestError(exception, t));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const field = (label, value) => <div className="au-info-field" key={label}><dt>{t(label)}</dt><dd>{value ?? <span className="au-not-provided">{t("Not provided")}</span>}</dd></div>;
  const date = value => value ? new Date(value.includes("T") ? value : value+"T12:00:00").toLocaleDateString(undefined,{day:"numeric",month:"short",year:"numeric"}) : null;
  return <div className="admin-page au-account-detail"><Link className="au-back-link" to={back}><span aria-hidden="true">← </span>{t(location.state?.fromHeadquarters ? "Back to Headquarters" : "Back to accounts")}</Link><Status error={error} notice={notice}/>{error&&<button onClick={()=>setRevision(n=>n+1)}>{t("Retry")}</button>}
  {!detail&&!error&&<p role="status">{t("Loading…")}</p>}{detail&&<>
  <section className="admin-card au-person-header"><div className="au-person"><span className="au-person-avatar" aria-hidden="true">{(account.fullName||account.email||"?").slice(0,1).toUpperCase()}</span><div><h2>{account.fullName||account.email||account.phone||t("Profile not completed")}</h2><div className="au-role-list">{account.roles.map(r=><span key={r}>{t(readable(r))}</span>)}</div></div></div><Badge value={account.status}/><p className="au-account-reference">{t("Account ID")} <code>{account.id}</code></p></section>
  <div className="au-detail-overview">
  <section className="admin-card"><h2>{t("Contact details")}</h2><dl className="au-info-list">
    {field("Email",account.email?<div className="au-contact-value"><span>{account.email}</span><span className={"au-contact-check "+(account.emailVerified?"is-verified":"")}>{t(account.emailVerified?"Verified":"Not verified")}</span></div>:null)}
    {field("Phone",account.phone?<div className="au-contact-value"><span>{account.phone}</span><span className={"au-contact-check "+(account.phoneVerified?"is-verified":"")}>{t(account.phoneVerified?"Verified":"Not verified")}</span></div>:null)}
    {field("Marketplace mode",account.marketplaceMode?t(readable(account.marketplaceMode)):null)}
  </dl></section>
  <section className="admin-card"><h2>{t("Personal information")}</h2><dl className="au-info-list">{field("Date of birth",date(detail.dateOfBirth))}{field("Gender",detail.gender?t(readable(detail.gender)):null)}{field("Joined",date(account.createdAt))}{field("Updated",date(account.updatedAt))}</dl></section>
  </div>
  {[detail.customerProfile&&["Customer profile",detail.customerProfile],detail.providerProfile&&["Provider profile",detail.providerProfile]].filter(Boolean).map(([title,profile])=><section className="admin-card au-professional-profile" key={title}>
    <div className="au-profile-heading"><h2>{t(title)}</h2><span className="au-contact-check">{t(profile.setupComplete?"Complete":"Incomplete")}</span></div>
    <dl className="au-profile-facts">{field("Full name",profile.fullName||null)}{field("Service area",profile.serviceArea||null)}{profile.professionalTitle!==undefined&&field("Professional title",profile.professionalTitle||null)}{profile.experienceYears!==undefined&&field("Experience years",profile.experienceYears)}{profile.pricingSummary!==undefined&&field("Pricing summary",profile.pricingSummary||null)}{profile.preferredLanguage&&field("Preferred language",profile.preferredLanguage)}</dl>
    {profile.professionalDescription&&<div className="au-profile-section"><h3>{t("About this provider")}</h3><p>{profile.professionalDescription}</p></div>}
    {profile.skills&&<div className="au-profile-section"><h3>{t("Skills")}</h3><div className="au-skill-tags">{profile.skills.length?profile.skills.map(skill=><span key={skill}>{skill}</span>):<p>{t("Not provided")}</p>}</div></div>}
    {profile.qualifications&&<div className="au-profile-section"><h3>{t("Qualifications")}</h3>{profile.qualificationSummary&&<p>{profile.qualificationSummary}</p>}{profile.qualifications.length?<ul className="au-qualifications">{profile.qualifications.map((item,i)=><li key={i}><strong>{item.title}</strong><span>{[item.issuer,item.awardedYear].filter(Boolean).join(" · ")}</span></li>)}</ul>:!profile.qualificationSummary&&<p className="au-not-provided">{t("No qualifications added.")}</p>}</div>}
    {profile.previousWork&&<div className="au-profile-section"><h3>{t("Previous work")}</h3>{profile.portfolioSummary&&<p>{profile.portfolioSummary}</p>}<div className="au-work-grid">{profile.previousWork.length?profile.previousWork.map((item,i)=><article key={i}><h4>{item.title}</h4><p>{item.description}</p>{safeHttpUrl(item.imageUrl)&&<a href={safeHttpUrl(item.imageUrl)} target="_blank" rel="noopener noreferrer">{t("View image")} ↗</a>}</article>):<p className="au-not-provided">{t("No work samples added.")}</p>}</div></div>}
  </section>)}
  {!detail.customerProfile&&!detail.providerProfile&&<section className="admin-card"><p>{t("No marketplace profile yet.")}</p></section>}
  <section className="admin-card au-verification-card"><div className="au-section-heading"><span className="au-section-icon"><Icon name="shieldCheck" size={20}/></span><div><h2>{t("Identity verification")}</h2><p>{t("Document review is separate from account access.")}</p></div></div>
  {account.verifications.length===0?<p className="au-not-provided">{t("No identity documents submitted yet.")}</p>:account.verifications.map(v=><div className="au-identity-record" key={v.id}><div className="au-identity-title"><Icon name={v.type==="PROVIDER"?"briefcase":"user"} size={18}/><strong>{t(v.type==="PROVIDER"?"Provider identity":"Customer identity")}</strong><Badge value={v.status}/></div><div className="au-identity-bottom"><div className="au-identity-dates"><span>{t("Submitted")}<b>{date(v.submittedAt)||t("Not submitted")}</b></span><span>{t("Reviewed")}<b>{date(v.reviewedAt)||t("Not reviewed yet")}</b></span></div><Link className="au-evidence-link" to={`/admin/verifications?verificationId=${v.id}&returnTo=${encodeURIComponent(location.pathname+location.search)}`}>{t("View documents & history")} <span aria-hidden="true">→</span></Link></div></div>)}
  </section>
  <section className="admin-card au-admin-access-card" aria-labelledby="account-admin-access">
    <div className="au-section-heading"><span className="au-section-icon"><Icon name="shieldCheck" size={20}/></span>
      <div><h2 id="account-admin-access">{t("Administrator access")}</h2><p>{t(isAdmin
        ? "This account can manage the platform and administrator access."
        : "Grant this person access to platform administration.")}</p></div></div>
    <button type="button" className={isAdmin?"au-danger-button":"au-primary"}
      disabled={busy||me?.id===id||(!isAdmin&&!canPromote)} onClick={()=>{setAccessTarget(account);setConfirm(false);setDeleteConfirm(false);setDeleteText("");}}>
      <Icon name="shieldCheck" size={16}/>{t(isAdmin?"Demote":"Promote to admin")}
    </button>
    {me?.id===id&&<p className="au-tools-hint">{t("You cannot demote your own account.")}</p>}
    {!isAdmin&&!canPromote&&<p className="au-tools-hint">{t("Only active accounts with a verified email or phone can become administrators.")}</p>}
  </section>
  <section className="admin-card au-access-card"><div className="au-section-heading"><span className="au-section-icon"><Icon name="shield" size={20}/></span><div><h2>{t("Account access")}</h2><p>{t("Control whether this person can sign in.")}</p></div><Badge value={account.status}/></div>
  {me?.id===id?<p>{t("You cannot change your own account status.")}</p>:<form className="au-access-action" onSubmit={save}>
  <div className="au-access-explanation"><h3>{t(status==="SUSPENDED"?"Suspend this account":"Reactivate this account")}</h3><p>{t(status==="SUSPENDED"?"This person will be signed out and unable to sign in until reactivated.":"This person will be able to sign in again. Identity verification stays unchanged.")}</p></div>
  {account.status==="DEACTIVATED"&&<label>{t("New status")}<select value={status} disabled={busy} onChange={e=>{setStatus(e.target.value);setConfirm(false);}}><option value="ACTIVE">{t("Active")}</option><option value="SUSPENDED">{t("Suspended")}</option></select></label>}
  {confirm&&<div className="au-confirm" role="alert"><strong>{t("Confirm account status change")}</strong><p>{account.fullName||account.email||account.phone||id}</p><div className="au-state-change"><Badge value={account.status}/><span aria-hidden="true">→</span><Badge value={status}/></div></div>}
  <div className="mg-actions"><button className={status==="SUSPENDED"?"au-danger-button":"au-primary"} disabled={busy}>{t(busy?"Saving…":confirm?"Confirm":status==="SUSPENDED"?"Review suspension":"Review reactivation")}</button>{confirm&&<button type="button" disabled={busy} onClick={()=>setConfirm(false)}>{t("Cancel")}</button>}</div>
  </form>}</section>
  {canDelete && <section className="admin-card au-delete-account">
    <h2>{t("Delete account")}</h2>
    <p>{t("Permanently remove this customer or provider account, its profiles, and sign-in access. Shared booking history is retained with anonymous account references.")}</p>
    {deleteConfirm ? <form onSubmit={removeAccount}>
      <div className="au-confirm" role="alert">
        <strong>{t("Confirm account deletion")}</strong>
        <p>{account.fullName || account.email || account.phone || id}</p>
        <code>{id}</code>
        <p>{t("This action cannot be undone.")}</p>
      </div>
      <label htmlFor="confirm-account-deletion">{t("Type DELETE to confirm.")}</label>
      <input id="confirm-account-deletion" autoFocus autoComplete="off" value={deleteText} disabled={busy}
        onChange={event => setDeleteText(event.target.value)} />
      <div className="mg-actions">
        <button type="submit" className="au-danger-button" disabled={busy || deleteText !== "DELETE"}>
          {t(busy ? "Deleting…" : "Permanently delete account")}
        </button>
        <button type="button" disabled={busy} onClick={() => { setDeleteConfirm(false); setDeleteText(""); }}>{t("Cancel")}</button>
      </div>
    </form> : <button type="button" className="au-danger-button" disabled={busy}
      onClick={() => { setDeleteConfirm(true); setConfirm(false); setError(""); setNotice(""); }}>
      {t("Delete account")}
    </button>}
  </section>}
  </>}
  {accessTarget&&<AdminAccessDialog account={accessTarget} onClose={()=>setAccessTarget(null)} onChanged={updated=>{
    setDetail(current=>({...current,account:{...current.account,roles:updated.roles,marketplaceMode:updated.marketplaceMode,updatedAt:updated.updatedAt}}));
    setConfirm(false);setDeleteConfirm(false);setDeleteText("");setNotice("");setRevision(n=>n+1);
  }}/>}
  </div>;
}
