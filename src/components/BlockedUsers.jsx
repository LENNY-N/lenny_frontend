import { useEffect, useRef, useState } from "react";
import { listBlocks, unblockAccount } from "../api/management.js";
import { useT } from "../utils/language.js";
import { requestError } from "../utils/requestErrors.js";
import { Status } from "./ManagementShared.jsx";
export default function BlockedUsers() {
 const t=useT(); const [rows,setRows]=useState(null);const [error,setError]=useState(""); const [notice,setNotice]=useState("");
 const [confirm,setConfirm]=useState(""); const [busy,setBusy]=useState(false);const lock=useRef(false);
 useEffect(()=>{let live=true;listBlocks().then(r=>live&&setRows(r)).catch(e=>live&&setError(requestError(e,t)));return()=>{live=false;};},[]);
 async function unblock(id) {
  if(lock.current)return;lock.current=true;setBusy(true);setError("");setNotice("");
  try{await unblockAccount(id);setRows(old=>old.filter(r=>r.blockedAccountId!==id));setConfirm("");setNotice(t("Account unblocked."));}
  catch(e){setError(requestError(e,t));}finally{lock.current=false;setBusy(false);}
 }
 return <section className="as-card mg"><h2>{t("Blocked accounts")}</h2><Status error={error} notice={notice}/>
 {!rows&&!error&&<p>{t("Loading…")}</p>}{rows?.length===0&&<p>{t("No blocked accounts.")}</p>}
 {rows?.map(r=><article key={r.blockedAccountId}><p><code>{r.blockedAccountId}</code></p><p>{r.reasonCategory}</p>
 {confirm===r.blockedAccountId?<div className="mg-actions"><button disabled={busy} onClick={()=>unblock(r.blockedAccountId)}>{t("Confirm unblock")}</button><button disabled={busy} onClick={()=>setConfirm("")}>{t("Cancel")}</button></div>:<button disabled={busy} onClick={()=>setConfirm(r.blockedAccountId)}>{t("Unblock")}</button>}</article>)}</section>;
}
