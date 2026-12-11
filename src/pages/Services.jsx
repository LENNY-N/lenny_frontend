import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Icon from "../components/Icon.jsx";
import { useT, useLanguage } from "../utils/language.js";
import { getCategories } from "../api/profiles.js";
import { LoadError } from "../components/Recovery.jsx";
// Popular services on the page.
const POPULAR = [
  "Pipe Leak Repair",
  "Circuit Breakers",
  "Home Deep Clean",
  "Interior Wall Painting",
  "Refrigerator Repair",
  "Door & Lock Repair",
];
// Public services page with the categories from the backend.
export default function Services() {
  const t = useT();
  const [lang] = useLanguage();
  const am = lang === "am";
  const [cats, setCats] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  function load() {
    setLoading(true);
    setError("");
    return getCategories()
      .then((list) =>
        setCats(
          list.map((c) => ({
            code: c.id,
            name: c.name.en,
            am: c.name.am,
            icon: "wrench",
            subs: (c.subcategories || []).map((x) => x.name.en),
            providers: null,
            fee: null,
          })),
        ),
      )
      .catch(e => setError(e.message || t("Couldn’t load services. Please try again.")))
      .finally(() => setLoading(false));
  }
  useEffect(() => { load(); }, []);
  const [params] = useSearchParams();
  const [q, setQ] = useState(() => params.get("q") || "");
  const [cat, setCat] = useState("all");
  const [openCode, setOpenCode] = useState(null);
  const term = q.trim().toLowerCase();
  const shown = cats.filter(
    (c) =>
      (cat === "all" || c.code === cat) &&
      (!term ||
        `${c.name} ${c.am} ${c.subs.join(" ")} ${c.subs.map((x) => t(x)).join(" ")}`.toLowerCase().includes(term)),
  );
  return (
    <div className="sv">
      <section className="sv-hero">
        <p className="sv-eyebrow">{t("SERVICES IN ADDIS ABABA")}</p>
        <h1>{t("Find the right professional for any home job")}</h1>
        <label className="sv-search">
          <Icon name="search" size={19} />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t("Search a service, like “pipe leak” or “painting”")}
            aria-label={t("Search services")}
          />
          {q && (
            <button type="button" onClick={() => setQ("")} aria-label={t("Clear search")}>
              <Icon name="x" size={16} />
            </button>
          )}
        </label>
        <p className="sv-pop">
          <span>{t("Popular:")}</span>
          {POPULAR.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => {
                setQ(p);
                setCat("all");
              }}
            >
              {t(p)}
            </button>
          ))}
        </p>
      </section>
      <section className="sv-body">
        <div className="sv-pills" role="tablist" aria-label={t("Trade")}>
          <button
            type="button"
            role="tab"
            aria-selected={cat === "all"}
            className={cat === "all" ? "is-on" : ""}
            onClick={() => setCat("all")}
          >
            {t("All trades")}
          </button>
          {cats.map((c) => (
            <button
              key={c.code}
              type="button"
              role="tab"
              aria-selected={cat === c.code}
              className={cat === c.code ? "is-on" : ""}
              onClick={() => setCat(c.code)}
            >
              <Icon name={c.icon} size={15} />
              {t(c.name.split(" & ")[0].replace(" Services", ""))}
            </button>
          ))}
        </div>
        {error && <LoadError message={error} onRetry={load} busy={loading} />}
        {loading && <p className="home-loading" role="status">{t("Loading…")}</p>}
        {!loading && !error && shown.length === 0 && (
          <div className="sv-empty">
            <Icon name="search" size={30} />
            <h2>{t("No services match “{q}”").replace("{q}", q)}</h2>
            <p>{t("Try a shorter word, or pick a trade above.")}</p>
            <button
              type="button"
              onClick={() => {
                setQ("");
                setCat("all");
              }}
            >
              {t("Show all services")}
            </button>
          </div>
        )}
        <div className="sv-grid">
          {shown.map((c) => {
            const expanded = openCode === c.code || !!term;
            const subs = expanded ? c.subs : c.subs.slice(0, 4);
            return (
              <article key={c.code} className="sv-card">
                <div className="sv-card__top">
                  <span>
                    <Icon name={c.icon} size={24} />
                  </span>
                  <div>
                    <h2>{am ? c.am : c.name}</h2>
                    <p>{am ? c.name : c.am}</p>
                  </div>
                </div>
                {c.providers !== null && (
                  <p className="sv-card__meta">
                    <span>
                      <Icon name="shieldCheck" size={14} />
                      {c.providers} {t("Approved providers")}
                    </span>
                    <span>
                      <Icon name="cash" size={14} />
                      {t("Posting Fee")} {t("ETB")} {c.fee}
                    </span>
                  </p>
                )}
                <ul className="sv-tags">
                  {subs.map((s) => (
                    <li key={s} className={term && s.toLowerCase().includes(term) ? "is-hit" : ""}>
                      {t(s)}
                    </li>
                  ))}
                </ul>
                {!expanded && c.subs.length > 4 && (
                  <button type="button" className="sv-more" onClick={() => setOpenCode(c.code)}>
                    {t("+{n} more services").replace("{n}", c.subs.length - 4)}
                  </button>
                )}
                <div className="sv-card__btns">
                  <Link to={`/post-job?cat=${c.code}`} className="sv-btn sv-btn--dark">
                    {t("Post a job")}
                  </Link>
                  <Link to={`/providers?category=${encodeURIComponent(c.name)}`} className="sv-btn">
                    {t("Find providers")}
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      </section>
      <section className="sv-how">
        <h2>{t("How hiring works")}</h2>
        <ol>
          <li>
            <span>1</span>
            <b>{t("Post a job or invite")}</b>
            {t("Pay a one-time Posting Fee to publish a job, or invite a provider directly for free.")}
          </li>
          <li>
            <span>2</span>
            <b>{t("Compare proposals")}</b>
            {t("Approved providers send their price, timeline, and conditions.")}
          </li>
          <li>
            <span>3</span>
            <b>{t("Accept one and book")}</b>
            {t("Your phone number and exact address are shared after the booking is confirmed.")}
          </li>
          <li>
            <span>4</span>
            <b>{t("Confirm and rate")}</b>
            {t("Confirm the work is done, pay your provider directly, and leave a review.")}
          </li>
        </ol>
        <Link to="/post-job" className="sv-btn sv-btn--dark sv-how__cta">
          {t("Post a job now")}
          <Icon name="arrowRight" size={15} />
        </Link>
      </section>
    </div>
  );
}
