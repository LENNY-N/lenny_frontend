import { publicPhotoSrc } from "../api/photo.js";
import { useEffect, useRef, useState } from "react";
import { Link, useParams, useLocation } from "react-router-dom";
import Icon from "../components/Icon.jsx";
import ReviewerPhoto from "../components/ReviewerPhoto.jsx";
import { useT, useLanguage } from "../utils/language.js";
import { getPublicProvider, getProviderReviews } from "../api/profiles.js";
import useRefresh from "../utils/useRefresh.js";
// Days in the order of the week.
const DAYS = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"];
// Day names for the screen.
const DAY_NAME = {
  MONDAY: "Monday",
  TUESDAY: "Tuesday",
  WEDNESDAY: "Wednesday",
  THURSDAY: "Thursday",
  FRIDAY: "Friday",
  SATURDAY: "Saturday",
  SUNDAY: "Sunday",
};
// Shows a time like 8:00 AM.
const fmt = (t) => {
  const h = Number(String(t).slice(0, 2));
  return `${h % 12 || 12}:${String(t).slice(3, 5)} ${h >= 12 ? "PM" : "AM"}`;
};
// Category name in the chosen language.
const nameOf = (c, lang) => (lang === "am" ? c.name.am || c.name.en : c.name.en || c.name.am);
// Stars for a rating. Part of a star is filled if the rating has decimals.
function Stars({ value, size = 14 }) {
  const row = (extra) => (
    <span className={`pp-stars__row ${extra}`}>
      {[0, 1, 2, 3, 4].map((i) => (
        <Icon key={i} name="star" size={size} />
      ))}
    </span>
  );
  return (
    <span className="pp-stars" role="img" aria-label={`${value} out of 5 stars`}>
      {row("pp-stars__bg")}
      <span className="pp-stars__fg" style={{ width: `${(value / 5) * 100}%` }}>
        {row("")}
      </span>
    </span>
  );
}
// Public page of a provider, seen by customers: bio, price, hours, reviews and the invite button.
export default function ProviderProfile() {
  const t = useT();
  const [lang] = useLanguage();
  const { id } = useParams();
  const location = useLocation();
  const [p, setP] = useState(null);
  const [error, setError] = useState("");
  const [reviews, setReviews] = useState([]);
  const [rPage, setRPage] = useState(0);
  const [rMore, setRMore] = useState(false);
  const [rLoading, setRLoading] = useState(false);
  // Opening the page from a "reviews" link scrolls down to the reviews once the page has loaded.
  const loaded = Boolean(p);
  useEffect(() => {
    if (!loaded || location.hash !== "#reviews") return;
    const el = document.getElementById("reviews");
    if (el) el.scrollIntoView({ block: "start" });
  }, [loaded, location.hash]);
  useEffect(() => {
    let alive = true;
    setP(null);
    setError("");
    setReviews([]);
    setRPage(0);
    getPublicProvider(id)
      .then((d) => alive && setP(d))
      .catch((e) => alive && setError(e.status === 404 ? "notfound" : e.message));
    getProviderReviews(id, 0)
      .then((r) => {
        if (!alive) return;
        setReviews(r.items || []);
        setRMore(Boolean(r.hasNext));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [id]);
  // Keeps the page up to date. Skipped after "more reviews", so the list does not jump.
  const shown = useRef(id);
  shown.current = id;
  useRefresh(() => {
    if (!p) return;
    getPublicProvider(id)
      .then((d) => shown.current === id && setP(d))
      .catch(() => {});
    if (rPage === 0)
      getProviderReviews(id, 0)
        .then((r) => {
          if (shown.current !== id) return;
          setReviews(r.items || []);
          setRMore(Boolean(r.hasNext));
        })
        .catch(() => {});
  });
  // Loads the next 5 reviews.
  async function moreReviews() {
    setRLoading(true);
    try {
      const r = await getProviderReviews(id, rPage + 1);
      setReviews((cur) => [...cur, ...(r.items || [])]);
      setRMore(Boolean(r.hasNext));
      setRPage(rPage + 1);
    } catch (e) {
    } finally {
      setRLoading(false);
    }
  }
  if (error || !p) {
    return (
      <div className="pp">
        <p className="pp-missing">
          {error === "notfound"
            ? t("This provider's full profile isn't available yet.")
            : error
              ? `${t("Could not load this provider.")} ${t(error)}`
              : t("Loading…")}{" "}
          <Link to="/providers">{t("Back to Find Providers")}</Link>
        </p>
      </div>
    );
  }
  const cats = p.categories || [];
  const heading = cats.length ? cats.map((c) => nameOf(c, lang)).join(" · ") : t("Service provider");
  const rated = p.averageRating !== null && p.averageRating !== void 0;
  const week = DAYS.flatMap((d) => (p.availability || []).filter((r) => r.dayOfWeek === d));
  return (
    <div className="pp">
      <nav className="pp-crumbs" aria-label={t("Breadcrumb")}>
        <Link to="/home">
          <Icon name="home" size={12} />
          {t("Home")}
        </Link>
        <span className="pp-crumbs__sep">/</span>
        <Link to="/providers">{t("Find Providers")}</Link>
        <span className="pp-crumbs__sep">/</span>
        <span className="pp-crumbs__now">{heading}</span>
      </nav>
      <section className="pp-hero">
        <div className="pp-hero__main">
          <div className="pp-hero__info">
            {p.profilePhotoUrl && <img className="photo-hero" src={publicPhotoSrc(p.profilePhotoUrl)} alt="" />}
            <div className="pp-hero__name">
              <h1>{p.fullName || heading}</h1>
              {p.verificationApproved && (
                <span className="pp-verified">
                  <Icon name="shield" size={10} />
                  {t("Verified Provider")}
                </span>
              )}
            </div>
            {(p.professionalTitle || p.fullName) && (
              <p className="pp-meta">{[p.professionalTitle, p.fullName ? heading : ""].filter(Boolean).join(" · ")}</p>
            )}
            <div className="pp-hero__meta">
              <a
                href="#reviews"
                className="pp-rating-pill"
                onClick={(e) => {
                  e.preventDefault();
                  const el = document.getElementById("reviews");
                  if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
                }}
              >
                <Icon name="star" size={12} />
                {rated ? (
                  <>
                    <b>{Number(p.averageRating).toFixed(1)}</b> ({p.ratingCount} {t("reviews")}) · {t("See reviews")}
                  </>
                ) : (
                  t("No ratings yet")
                )}
              </a>
              <span className="pp-meta">
                <Icon name="pin" size={13} />
                {p.serviceArea}
              </span>
            </div>
            <div className="pp-hero__meta">
              <span className="pp-meta">
                <Icon name="briefcase" size={14} />
                {p.experienceYears} {t("Years Experience")}
              </span>
              {p.startingRateEtb != null && (
                <span className="pp-meta">
                  <Icon name="cash" size={14} />
                  {t("From")} ETB {Number(p.startingRateEtb).toLocaleString("en-US")}
                </span>
              )}
            </div>
          </div>
        </div>
      </section>
      <div className="pp-layout">
        <div className="pp-col">
          <section className="pp-card">
            <h2 className="pp-title">
              <Icon name="idCard" size={20} />
              {t("About Me")}
            </h2>
            {p.qualificationSummary && <p className="pp-text">{p.qualificationSummary}</p>}
            <p className="pp-text">{p.professionalDescription}</p>
          </section>
          {(p.qualifications || []).length > 0 && (
            <section className="pp-card">
              <h2 className="pp-title">
                <Icon name="award" size={20} />
                {t("Qualifications")}
              </h2>
              <ul className="pp-text">
                {p.qualifications.map((q, i) => (
                  <li key={i}>
                    <b>{q.title}</b>
                    {[q.issuer, q.awardedYear].filter(Boolean).length > 0 &&
                      " · " + [q.issuer, q.awardedYear].filter(Boolean).join(", ")}
                  </li>
                ))}
              </ul>
            </section>
          )}
          {(p.skills || []).length > 0 && (
            <section className="pp-card">
              <div className="pp-card__head">
                <h2 className="pp-title">
                  <Icon name="tools" size={20} />
                  {t("Skills & Services")}
                </h2>
              </div>
              <ul className="pp-skills">
                {p.skills.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </section>
          )}
          <section className="pp-card">
            <h2 className="pp-title">
              <Icon name="cash" size={20} />
              {t("Services & Rates")}
            </h2>
            <p className="pp-text">{p.pricingSummary}</p>
          </section>
          {p.portfolioSummary && (
            <section className="pp-card">
              <h2 className="pp-title">
                <Icon name="images" size={20} />
                {t("Portfolio")}
              </h2>
              <p className="pp-text">{p.portfolioSummary}</p>
            </section>
          )}
          {(p.previousWork || []).length > 0 && (
            <section className="pp-card">
              <h2 className="pp-title">
                <Icon name="images" size={20} />
                {t("Previous work")}
              </h2>
              {p.previousWork.map((w, i) => (
                <div key={i} className="pp-work">
                  <b>{w.title}</b>
                  <p className="pp-text">{w.description}</p>
                  {w.imageUrl && <img src={publicPhotoSrc(w.imageUrl)} alt="" loading="lazy" />}
                </div>
              ))}
            </section>
          )}
          <section className="pp-card" id="reviews">
            <div className="pp-card__head pp-card__head--gap">
              <h2 className="pp-title">
                <Icon name="chat" size={20} />
                {t("Customer Reviews")}{" "}
                <small>
                  ({p.ratingCount} {t("Total")})
                </small>
              </h2>
              {rated && (
                <span className="pp-score">
                  <Stars value={p.averageRating} size={16} />
                  <b>{Number(p.averageRating).toFixed(1)}</b>
                  <small>{t("out of 5")}</small>
                </span>
              )}
            </div>
            <div className="pp-reviews">
              {reviews.length === 0 && <p className="pp-text">{t("No reviews yet.")}</p>}
              {reviews.map((r) => (
                <article key={r.id} className="pp-review">
                  <div className="pp-review__top">
                    <div className="pp-review__who">
                      {(r.reviewerName || (r.reviewer && r.reviewer.displayName)) && (
                        <ReviewerPhoto
                          url={r.profilePhotoUrl || (r.reviewer && r.reviewer.profilePhotoUrl)}
                          name={r.reviewerName || r.reviewer.displayName}
                        />
                      )}
                      <div>
                        {/* Signed in customers get the real name. Everyone else sees the anonymous label. */}
                        <h3>{r.reviewerName || (r.reviewer && r.reviewer.displayName) || r.reviewerLabel}</h3>
                        <p>{new Date(r.createdAt).toLocaleDateString(lang === "am" ? "am-ET" : "en-US")}</p>
                      </div>
                    </div>
                    <Stars value={r.rating} size={13} />
                  </div>
                  {r.comment && <p className="pp-review__text">“{r.comment}”</p>}
                </article>
              ))}
            </div>
            <div className="pp-reviews__foot">
              {rMore && (
                <button type="button" className="pp-more" onClick={moreReviews} disabled={rLoading}>
                  <Icon name="chevronDown" size={14} />
                  {t("View More Reviews")}
                </button>
              )}
              <p className="pp-verified-note">
                <Icon name="checkCircle" size={14} />
                {t("Only customers with a completed job can leave a review.")}
              </p>
            </div>
          </section>
        </div>
        <aside className="pp-aside">
          <section className="pp-hire">
            <div className="pp-hire__head">
              <div>
                <p className="pp-hire__eyebrow">{t("Fast Booking")}</p>
                <h2>{t("Hire This Provider")}</h2>
              </div>
              <span className="pp-hire__icon">
                <Icon name="bolt" size={18} />
              </span>
            </div>
            <div className="pp-info">
              <p className="pp-info__label">
                <Icon name="navigate" size={14} />
                {t("Service Coverage Area")}
              </p>
              <p className="pp-info__text">{p.serviceArea}</p>
            </div>
            <div className="pp-slots">
              <div className="pp-slots__head">
                <p className="pp-info__label">
                  <Icon name="calendar" size={14} />
                  {t("Weekly working hours")}
                </p>
              </div>
              {!p.available || week.length === 0 ? (
                <p className="pp-slots__note">{t("No weekly hours published.")}</p>
              ) : (
                week.map((r, i) => (
                  <div key={i} className="pp-slot">
                    <span>
                      <i />
                      {t(DAY_NAME[r.dayOfWeek])}
                    </span>
                    <span>
                      {fmt(r.startTime)} – {fmt(r.endTime)}
                    </span>
                  </div>
                ))
              )}
              <p className="pp-slots__note">{t("Availability is subject to confirmation via proposal.")}</p>
            </div>
            <div className="pp-hire__actions">
              <Link to={`/invite/${p.providerId}`} className="pp-btn pp-btn--dark">
                <Icon name="send" size={16} />
                {t("Invite Provider")}
              </Link>
            </div>
          </section>
          <section className="pp-safe">
            <h3>
              <Icon name="shieldCheck" size={16} />
              {t("LENNY SafeHire Protocol")}
            </h3>
            <ul>
              <li>
                <Icon name="checkCircle" size={14} />
                {t("A booking is confirmed after you accept the provider's proposal.")}
              </li>
              <li>
                <Icon name="eyeOff" size={14} />
                {t("Your exact address stays private until booking.")}
              </li>
              <li>
                <Icon name="idCard" size={14} />
                {t("Reviewed by LENNY. Not a background check.")}
              </li>
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}
