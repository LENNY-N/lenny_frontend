import { useEffect, useState } from "react";
import { useT, useLanguage } from "../utils/language.js";
import { listMyReviews } from "../api/reviews.js";
import ReviewerPhoto from "../components/ReviewerPhoto.jsx";
import { requestError } from "../utils/requestErrors.js";
import { when } from "../utils/jobText.js";
import useRefresh from "../utils/useRefresh.js";
import RatingStars from "../components/RatingStars.jsx";
// Reviews per page.
const PAGE = 50;
// Reviews the user got. Reviewers without a name show as Anonymous.
export default function MyReviews() {
  const t = useT();
  const [lang] = useLanguage();
  const [items, setItems] = useState(null);
  const [page, setPage] = useState(0);
  const [more, setMore] = useState(false);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  // Loads the first page. A quiet load keeps what is on screen if the backend does not answer.
  function load(quiet) {
    listMyReviews(0, PAGE)
      .then((p) => {
        setItems(p.items || []);
        setMore(Boolean(p.hasNext));
        setTotal(p.totalItems ?? (p.items || []).length);
      })
      .catch((e) => {
        if (quiet) return;
        setItems([]);
        setError(requestError(e, t));
      });
  }
  useEffect(() => {
    load(false);
  }, []);
  // New reviews show up by themselves. Skipped after "load more", so the list does not jump.
  useRefresh(() => {
    if (!busy && page === 0) load(true);
  });
  // Loads more reviews.
  async function next() {
    setBusy(true);
    try {
      const p = await listMyReviews(page + 1, PAGE);
      setItems((cur) => [...cur, ...(p.items || [])]);
      setMore(Boolean(p.hasNext));
      setPage(page + 1);
    } catch (e) {
      setError(requestError(e, t));
    } finally {
      setBusy(false);
    }
  }
  // Average and the number of reviews for each star count, from the reviews on screen.
  const shown = items || [];
  const avg = shown.length ? shown.reduce((s, r) => s + (r.rating || 0), 0) / shown.length : 0;
  const counts = {};
  shown.forEach((r) => {
    counts[r.rating] = (counts[r.rating] || 0) + 1;
  });
  return (
    <div className="hs">
      <div className="hs-wrap">
        <header className="hs-head">
          <div>
            <h1>{t("My Reviews")}</h1>
          </div>
        </header>
        {error && (
          <p className="pj-error" role="alert">
            {error}
          </p>
        )}
        {items && items.length > 0 && (
          <section className="rv-sum" aria-label={t("Rating summary")}>
            <div className="rv-sum__score">
              <b>{avg.toFixed(1)}</b>
              <RatingStars value={avg} size={24} />
              <span className="rv-sum__count">
                {total} {t(total === 1 ? "review" : "reviews")}
              </span>
            </div>
            <ul className="rv-sum__bars">
              {[5, 4, 3, 2, 1].map((n) => (
                <li key={n}>
                  <span>{n} ★</span>
                  <i>
                    <em style={{ width: (100 * (counts[n] || 0)) / items.length + "%" }} />
                  </i>
                  <span>{counts[n] || 0}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
        {items === null && <p>{t("Loading…")}</p>}
        {items && items.length === 0 && !error && <p className="hs-empty">{t("You have no reviews yet.")}</p>}
        {(items || []).map((r) => {
          const who = r.reviewer && r.reviewer.displayName ? r.reviewer.displayName : t("Anonymous");
          return (
            <article key={r.id} className="ps-row">
              <ReviewerPhoto url={r.reviewer && r.reviewer.profilePhotoUrl} name={who} />
              <div>
                <b>{who}</b>
                {r.reviewer && r.reviewer.role && (
                  <small> · {t(r.reviewer.role === "CUSTOMER" ? "Customer" : "Provider")}</small>
                )}
                <p className="ps-stars">
                  <RatingStars value={r.rating} size={20} />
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
