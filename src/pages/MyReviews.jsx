import { useEffect, useState } from "react";
import { useT, useLanguage } from "../utils/language.js";
import { listMyReviews } from "../api/reviews.js";
import { fetchProtectedBlob } from "../api/client.js";
import { requestError } from "../utils/requestErrors.js";
import { when } from "../utils/jobText.js";
function Photo({ url, name }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    if (!url) return;
    let alive = true;
    let made = "";
    fetchProtectedBlob(url)
      .then((b) => {
        made = URL.createObjectURL(b);
        if (alive) setSrc(made);
        else URL.revokeObjectURL(made);
      })
      .catch(() => {});
    return () => {
      alive = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [url]);
  if (src) return <img className="ps-row__photo" src={src} alt="" />;
  return <span className="ps-row__photo">{(name || "?").slice(0, 1).toUpperCase()}</span>;
}
export default function MyReviews() {
  const t = useT();
  const [lang] = useLanguage();
  const [items, setItems] = useState(null);
  const [page, setPage] = useState(0);
  const [more, setMore] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    listMyReviews(0)
      .then((p) => {
        setItems(p.items || []);
        setMore(Boolean(p.hasNext));
      })
      .catch((e) => {
        setItems([]);
        setError(requestError(e, t));
      });
  }, []);
  async function next() {
    setBusy(true);
    try {
      const p = await listMyReviews(page + 1);
      setItems((cur) => [...cur, ...(p.items || [])]);
      setMore(Boolean(p.hasNext));
      setPage(page + 1);
    } catch (e) {
      setError(requestError(e, t));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="hs">
      <div className="hs-wrap">
        <header className="hs-head">
          <div>
            <h1>{t("My Reviews")}</h1>
            <p>{t("Reviews people have left about working with you.")}</p>
          </div>
        </header>
        {error && (
          <p className="pj-error" role="alert">
            {error}
          </p>
        )}
        {items === null && <p>{t("Loading…")}</p>}
        {items && items.length === 0 && !error && <p className="hs-empty">{t("You have no reviews yet.")}</p>}
        {(items || []).map((r) => {
          const who = r.reviewer && r.reviewer.displayName ? r.reviewer.displayName : t("Anonymous");
          return (
            <article key={r.id} className="ps-row">
              <Photo url={r.reviewer && r.reviewer.profilePhotoUrl} name={who} />
              <div>
                <b>{who}</b>
                {r.reviewer && r.reviewer.role && (
                  <small> · {t(r.reviewer.role === "CUSTOMER" ? "Customer" : "Provider")}</small>
                )}
                <p className="ps-stars" aria-label={`${r.rating} / 5`}>
                  {"★".repeat(r.rating)}
                  {"☆".repeat(5 - r.rating)}
                </p>
                {r.comment && <p>{r.comment}</p>}
                <p>
                  <small>{when(r.createdAt, lang)}</small>
                </p>
              </div>
            </article>
          );
        })}
        {more && (
          <button type="button" className="hs-contact" onClick={next} disabled={busy}>
            {t("Show more")}
          </button>
        )}
      </div>
    </div>
  );
}
