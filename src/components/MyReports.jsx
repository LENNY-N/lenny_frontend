import { useT } from "../utils/language.js";
import { listMyReports } from "../api/management.js";
import { usePage, PageNav, Status } from "./ManagementShared.jsx";
export default function MyReports() {
 const t=useT();const paging=usePage(listMyReports);const {data,error}=paging;
 return <section className="as-card mg"><h2>{t("My reports")}</h2><Status error={error}/>
 {!data&&!error&&<p>{t("Loading…")}</p>}{data?.items.length===0&&<p>{t("You have no reports.")}</p>}
 {data?.items.map(r=><article key={r.id}><p><b>{r.category}</b> · {r.status}</p><p>{r.description}</p><p>{t("Reported account")}: <code>{r.reportedAccountId}</code></p><time>{new Date(r.createdAt).toLocaleString()}</time>{r.moderationNote&&<p>{r.moderationNote}</p>}</article>)}<PageNav {...paging}/></section>;
}
