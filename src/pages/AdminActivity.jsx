import { tableNavigation } from "../utils/tableNavigation.js";
import { useEffect, useState } from "react";
import { useT, useLanguage } from "../utils/language.js";
import { listAuditEvents } from "../api/admin.js";
import { requestError } from "../utils/requestErrors.js";
import { when } from "../utils/jobText.js";
import { AccountLink, readable } from "../components/AdminUI.jsx";
import useRefresh from "../utils/useRefresh.js";
// Admin activity log. The newest events come first.
export default function AdminActivity() {
  const t = useT();
  const [lang] = useLanguage();
  const [data, setData] = useState({ items: [], page: -1, hasNext: false, loaded: false });
  const [error, setError] = useState("");
  const [selected,setSelected]=useState(null);
  const [busy, setBusy] = useState(false);
  // Loads the next page. With reset it starts again from the first page.
  function more(reset, quiet) {
    if (!quiet) setBusy(true);
    listAuditEvents({ page: reset ? 0 : data.page + 1, size: 50 })
      .then((p) =>
        setData((d) => ({
          items: reset ? p.items : [...d.items, ...p.items],
          page: p.page,
          hasNext: p.hasNext,
          loaded: true,
        })),
      )
      .catch((e) => {
        if (quiet) return;
        setError(requestError(e, t));
        setData((d) => ({ ...d, loaded: true }));
      })
      .finally(() => {
        if (!quiet) setBusy(false);
      });
  }
  useEffect(() => {
    more(true);
  }, []);
  // New events show up by themselves. Skipped after "load more", so the list does not jump.
  useRefresh(() => {
    if (!busy && data.page <= 0) more(true, true);
  });
  return (
    <div className="admin-page">
      {error && (
        <p className="pj-error" role="alert">
          {error}
        </p>
      )}
      {data.loaded && data.items.length === 0 && !error && <p className="empty">{t("No activity yet.")}</p>}
      <div className="admin-card admin-scroll"><table className="admin-table"><thead><tr><th>{t("Date")}</th><th>{t("Action")}</th><th>{t("Subject")}</th><th>{t("Account")}</th></tr></thead>
        <tbody>
          {data.items.map((e) => (
            <tr key={e.id} {...tableNavigation(()=>setSelected(e))}>
              <td>{when(e.occurredAt, lang, true)}</td>
              <td>{readable(e.eventType)}</td>
              <td>{readable(e.subjectType)}</td>
              <td><AccountLink id={e.actorAccountId}/></td>
            </tr>
          ))}
        </tbody>
      </table></div>
      {selected && <section className="admin-card au-activity-detail" aria-label={t("Activity details")}>
        <div className="au-list-head"><h2>{t("Activity details")}</h2><button onClick={()=>setSelected(null)}>{t("Close")}</button></div>
        <dl className="au-profile-grid">{[["Record ID",selected.id],["Date",when(selected.occurredAt,lang,true)],["Action",readable(selected.eventType)],["Subject",readable(selected.subjectType)],["Subject ID",selected.subjectId]].map(([label,value])=><div key={label}><dt>{t(label)}</dt><dd>{value||"—"}</dd></div>)}<div><dt>{t("Account")}</dt><dd><AccountLink id={selected.actorAccountId}/></dd></div></dl>
      </section>}
      {data.hasNext && (
        <button type="button" className="fjd-btn" onClick={() => more(false)} disabled={busy}>
          {t("Load more")}
        </button>
      )}
    </div>
  );
}
