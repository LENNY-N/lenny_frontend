import { Link } from "react-router-dom";
import { useT } from "../utils/language.js";
export const readable = value => String(value || "—").replace(/_/g, " ").toLowerCase().replace(/^./, c=>c.toUpperCase());
export function Badge({value}) { const t=useT();return <span className={"au-badge au-badge--"+String(value).toLowerCase()}>{t(readable(value))}</span>; }
export function AccountLink({id}) {const t=useT();return id?<Link className="au-account" title={id} to={"/admin/accounts?id="+encodeURIComponent(id)}><code>{id}</code><span>{t("Manage account")} ↗</span></Link>:"—";}
export function Empty({title="Nothing to review here.",description="Try another filter or return when new items arrive."}) {const t=useT();return <div className="au-empty"><span aria-hidden="true">✓</span><h3>{t(title)}</h3><p>{t(description)}</p></div>;}
export function Pager({page,setPage,hasNext,busy}) {const t=useT();return <nav className="au-pagination" aria-label={t("Pages")}><span>{t("Page")} {page+1}</span><div><button disabled={busy||page===0} onClick={()=>setPage(page-1)}>{t("Previous")}</button><button disabled={busy||!hasNext} onClick={()=>setPage(page+1)}>{t("Next")}</button></div></nav>;}
