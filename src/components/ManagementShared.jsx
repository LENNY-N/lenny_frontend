import { useEffect, useState } from "react";
import { useT } from "../utils/language.js";
import { requestError } from "../utils/requestErrors.js";
export function usePage(load, revision = 0) {
  const t = useT();
  const [page, setPage] = useState(0);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    setData(null); setError("");
    load(page).then((r) => live && setData(r)).catch((e) => live && setError(requestError(e, t)));
    return () => { live = false; };
  }, [load, page, revision]);
  return { page, setPage, data, error };
}
export function PageNav({ page, setPage, data }) {
  const t = useT();
  return <nav aria-label={t("Pages")} className="mg-actions">
    <button disabled={!data || page === 0} onClick={() => setPage(page - 1)}>{t("Previous")}</button>
    <span>{page + 1}</span>
    <button disabled={!data?.hasNext} onClick={() => setPage(page + 1)}>{t("Next")}</button>
  </nav>;
}
export function Status({ error, notice }) {
 return <>{error && <p className="pj-error" role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}</>;
}
