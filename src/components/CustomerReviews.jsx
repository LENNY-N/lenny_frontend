import { useEffect, useState } from "react";
import Modal from "./Modal.jsx";
import ReviewerPhoto from "./ReviewerPhoto.jsx";
import RatingStars from "./RatingStars.jsx";
import { useT, useLanguage } from "../utils/language.js";
import { listCustomerReviews } from "../api/reviews.js";
import { requestError } from "../utils/requestErrors.js";
import { when } from "../utils/jobText.js";
// Popup for a provider with the rating of a customer and the reviews that providers wrote about them.
export default function CustomerReviews({ customerId, name, average, count, onClose }) {
  const t = useT();
  const [lang] = useLanguage();
  const [items, setItems] = useState(null);
  const [page, setPage] = useState(0);
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // First page of reviews.
  useEffect(() => {
    let alive = true;
    listCustomerReviews(customerId, 0)
      .then((p) => {
        if (!alive) return;
        setItems(p.items || []);
        setMore(Boolean(p.hasNext));
      })
      .catch((e) => alive && setError(requestError(e, t)));
    return () => {
      alive = false;
    };
  }, [customerId]);
  // Next page, added under the reviews on screen.
  async function next() {
    setBusy(true);
    try {
      const p = await listCustomerReviews(customerId, page + 1);
      setItems((cur) => [...(cur || []), ...(p.items || [])]);
      setPage(page + 1);
      setMore(Boolean(p.hasNext));
    } catch (e) {
      setError(requestError(e, t));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal title={t("Reviews") + (name ? " · " + name : "")} onClose={onClose} width={560}>
      <div className="cr">
        {average !== null && average !== void 0 && (
          <p className="cr-score">
            <b>{Number(average).toFixed(1)}</b>
            <RatingStars value={average} size={22} />
            <span>
              {count} {t(count === 1 ? "review" : "reviews")}
            </span>
          </p>
        )}
        {error && (
          <p className="pj-error" role="alert">
            {error}
          </p>
        )}
        {items === null && !error && <p>{t("Loading…")}</p>}
        {items && items.length === 0 && <p>{t("No reviews yet.")}</p>}
        {(items || []).map((r) => {
          const who = r.reviewer && r.reviewer.displayName ? r.reviewer.displayName : t("Anonymous");
          return (
            <article key={r.id} className="ps-row">
              <ReviewerPhoto url={r.reviewer && r.reviewer.profilePhotoUrl} name={who} />
              <div>
                <b>{who}</b>
                <p className="ps-stars">
                  <RatingStars value={r.rating} size={18} />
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
    </Modal>
  );
}
