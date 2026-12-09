import { useEffect, useRef, useState } from "react";
import GoogleButton from "./GoogleButton.jsx";
import { getAccount, linkGoogle, requestPhoneVerification, verifyPhone } from "../api/management.js";
import { refreshEmailStatus } from "../utils/auth.js";
import { requestError } from "../utils/requestErrors.js";
import { useT } from "../utils/language.js";
import { Status } from "./ManagementShared.jsx";
export default function AccountConnections() {
 const t=useT();const [me,setMe]=useState(null);const [challenge,setChallenge]=useState(null);const [code,setCode]=useState("");
 const [busy,setBusy]=useState(false);const lock=useRef(false);const [error,setError]=useState("");const [notice,setNotice]=useState("");
 const [linked,setLinked]=useState(false); const [now,setNow]=useState(Date.now());
 const clientId=import.meta.env.VITE_GOOGLE_CLIENT_ID;
 useEffect(()=>{let live=true;getAccount().then(r=>live&&setMe(r)).catch(e=>live&&setError(requestError(e,t)));return()=>{live=false;};},[]);
 useEffect(()=>{if(!challenge)return;const timer=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(timer);},[challenge]);
 async function act(work) {if(lock.current)return;lock.current=true;setBusy(true);setError("");setNotice("");try{await work();}catch(e){setError(requestError(e,t));}finally{lock.current=false;setBusy(false);}}
 const wait=challenge?Math.max(0,Math.ceil((Date.parse(challenge.resendAvailableAt)-now)/1000)):0;
 function send(){return act(async()=>{const r=await requestPhoneVerification(me.phone);setChallenge(r);setNow(Date.now());setCode("");setNotice(t("Code sent."));});}
 async function verify(e){e.preventDefault();if(!/^\d{6}$/.test(code))return setError(t("Enter the 6-digit code."));await act(async()=>{await verifyPhone(challenge.challengeId,code);setMe(old=>({...old,contactVerification:{...old.contactVerification,phoneVerified:true}}));setChallenge(null);setCode("");await refreshEmailStatus();setNotice(t("Phone verified."));});}
 return <section className="as-card mg"><h2>{t("Account connections")}</h2><Status error={error} notice={notice}/>
 <h3>{t("Link Google account")}</h3><p>{t("Connect Google to this existing account.")}</p>
 {linked?<p role="status">{t("Google account linked.")}</p>:clientId?<div aria-busy={busy} style={{pointerEvents:busy?"none":undefined,opacity:busy?0.6:1}}><GoogleButton clientId={clientId} onError={setError} onToken={token=>act(async()=>{await linkGoogle(token);setLinked(true);setNotice(t("Google account linked."));})}/></div>:<p>{t("Google linking is not configured for this site.")}</p>}
 <h3>{t("Phone verification")}</h3>{!me&&!error&&<p>{t("Loading…")}</p>}
 {me&&(!me.phone?<p>{t("This account has no phone number. Phone changes are not available here.")}</p>:me.contactVerification?.phoneVerified?<p>{me.phone} · {t("Verified")}</p>:<><p>{me.phone}</p><button disabled={busy||wait>0} onClick={send}>{t(challenge?"Resend code":"Send code")}{wait>0?` (${wait}s)`:""}</button>
 {challenge&&<form onSubmit={verify}><label>{t("6-digit code")}<input inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required disabled={busy} value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,""))}/></label><button disabled={busy}>{t("Verify phone")}</button></form>}</>)}
 </section>;
}
