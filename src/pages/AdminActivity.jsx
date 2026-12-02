import { useEffect, useState } from "react";
import { useT, useLanguage } from "../utils/language.js";
import { listAuditEvents } from "../api/admin.js";
import { requestError } from "../utils/requestErrors.js";
import { when } from "../utils/jobText.js";
// Admin activity log. The newest events come first.
export default function AdminActivity() {
  const t = useT();
  const [lang] = useLanguage();
  const [data, setData] = useState({ items: [], page: -1, hasNext: false, loaded: false });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  // Loads the next page. With reset it starts again from the first page.
  function more(reset) {
    setBusy(true);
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
        setError(requestError(e, t));
        setData((d) => ({ ...d, loaded: true }));
      })
      .finally(() => setBusy(false));
  }
  useEffect(() => {
    more(true);
  }, []);
  return (
    <div className="ad-page">
      {error && (
        <p className="pj-error" role="alert">
          {error}
        </p>
      )}
      {data.loaded && data.items.length === 0 && !error && <p className="empty">{t("No activity yet.")}</p>}
      <table className="ad-table">
        <tbody>
          {data.items.map((e) => (
            <tr key={e.id}>
              <td>{when(e.occurredAt, lang, true)}</td>
              <td>{e.eventType}</td>
              <td>{e.subjectType}</td>
              <td>{e.actorAccountId || "-"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {data.hasNext && (
        <button type="button" className="fjd-btn" onClick={() => more(false)} disabled={busy}>
          {t("Load more")}
        </button>
      )}
    </div>
  );
}
