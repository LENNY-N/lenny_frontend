import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useT } from "../utils/language.js";
import { listMyReviews } from "../api/reviews.js";
import useRefresh from "../utils/useRefresh.js";
import RatingStars from "./RatingStars.jsx";
// Average rating of the user with the number of reviews and a link to all reviews. Same for customer and provider.
export default function RatingCard({ className }) {
  const t = useT();
  const [data, setData] = useState(null);
  // A failed load keeps what is on screen.
  function load() {
    listMyReviews(0, 100)
      .then((p) => {
        const items = p.items || [];
        const sum = items.reduce((s, r) => s + (r.rating || 0), 0);
        setData({ avg: items.length ? sum / items.length : 0, total: p.totalItems ?? items.length, last: items[0] || null });
      })
      .catch(() => {});
  }
  useEffect(load, []);
  useRefresh(load);
  return (
    <section className={className}>
      <div className="rc">
        <div className="rc-main">
          <h2 className="rc-title">{t("My Reviews")}</h2>
          {data === null && <p className="rc-sub">{t("Loading…")}</p>}
          {data && data.total === 0 && <p className="rc-sub">{t("You have no reviews yet.")}</p>}
          {data && data.total > 0 && (
            <div className="rc-score">
              <b className="rc-num">{data.avg.toFixed(1)}</b>
              <RatingStars value={data.avg} size={22} />
              <span className="rc-sub">
                {data.total} {t(data.total === 1 ? "review" : "reviews")}
              </span>
            </div>
          )}
        </div>
        <Link to="/reviews" className="rc-link">
          {t("See all reviews")}
        </Link>
      </div>
    </section>
  );
}
