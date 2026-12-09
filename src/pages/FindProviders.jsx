import { useNavigate } from "react-router-dom";
import { tableNavigation } from "../utils/tableNavigation.js";
import { publicPhotoSrc } from "../api/photo.js";
import { useEffect, useRef, useState } from "react";
import Modal from "../components/Modal.jsx";
import { Link, useSearchParams } from "react-router-dom";
import VerificationBanner from "../components/VerificationBanner.jsx";
import useVerification from "../utils/verification.js";
import { useT, useLanguage } from "../utils/language.js";
import { SUBCITIES, subCityLabel } from "../data/subcities.js";
import { getCategories, listProviders, compareProviders } from "../api/profiles.js";
import crumbChevron from "../assets/fp-crumb-chevron.svg";
import shieldSm from "../assets/fp-shield.svg";
import sliders from "../assets/fp-sliders.svg";
import searchIcon from "../assets/fp-search.svg";
import pinLg from "../assets/fp-pin-lg.svg";
import chevronDown from "../assets/fp-chevron-down.svg";
import xDark from "../assets/fp-x.svg";
import filterIcon from "../assets/fp-filter-icon.svg";
import wrench from "../assets/fp-wrench.svg";
import selectArrows from "../assets/fp-select-arrows.svg";
import star from "../assets/fp-star.svg";
import shieldLg from "../assets/fp-shield-lg.svg";
import sortChevron from "../assets/fp-sort-chevron.svg";
import badgeCheck from "../assets/fp-badge-check.svg";
import cardPin from "../assets/fp-card-pin.svg";
import cardBrief from "../assets/fp-card-brief.svg";
import cardStar from "../assets/fp-card-star.svg";
import inviteIcon from "../assets/fp-invite.svg";
import pagePrev from "../assets/fp-page-prev.svg";
import pageNext from "../assets/fp-page-next.svg";
import useRefresh from "../utils/useRefresh.js";
// Providers per page.
const PAGE_SIZE = 6;
// Filters when nothing is chosen.
const DEFAULTS = { categoryId: "", area: "", minRating: 0, date: "", minYears: 0, available: false };
// Sort choices and how to ask the backend for them.
const SORTS = {
  recommended: "updatedAt,desc",
  rating: "rating,desc",
  experience: "experience,desc",
};
// Category name in the chosen language.
const catName = (c, lang) => (c ? (lang === "am" ? c.name.am || c.name.en : c.name.en || c.name.am) : "");
// Cuts a long bio to 90 characters.
const snippet = (s, n = 90) => (s && s.length > n ? s.slice(0, n).trim() + "…" : s || "");
// Find providers page: filters, search, sort, compare and the provider cards.
export default function FindProviders() {
  const openProvider = useNavigate();
  const t = useT();
  const [lang] = useLanguage();
  const [verification] = useVerification();
  const approved = verification === "approved";
  const [params] = useSearchParams();
  const [cats, setCats] = useState([]);
  const [showF, setShowF] = useState(false);
  const [draft, setDraft] = useState(DEFAULTS);
  const [applied, setApplied] = useState(DEFAULTS);
  const [keyword, setKeyword] = useState("");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("recommended");
  const [page, setPage] = useState(0);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [picked, setPicked] = useState([]);
  const [comparing, setComparing] = useState(false);
  const [compared, setCompared] = useState(null);
  const [cmpError, setCmpError] = useState("");
  useEffect(() => {
    getCategories()
      .then((list) => {
        setCats(list);
        const wanted = (params.get("category") || "").toLowerCase();
        const hit = wanted && list.find((c) => c.name.en.toLowerCase() === wanted);
        if (hit) {
          setDraft((d) => ({ ...d, categoryId: hit.id }));
          setApplied((d) => ({ ...d, categoryId: hit.id }));
        }
      })
      .catch(() => {});
  }, []);
  // The backend can rank by match only with a category and a sub-city, and without a date, because a date needs a time window.
  const matchable = Boolean(applied.categoryId && applied.area && !applied.date);
  // The search with the filters now chosen.
  const search = () =>
    listProviders({
      categoryId: applied.categoryId,
      serviceArea: applied.area,
      minRating: applied.minRating,
      minExperience: applied.minYears,
      available: applied.available,
      requestedDate: applied.date,
      q: query.trim(),
      // The backend ranks by match only when a category and a sub-city are chosen. Otherwise we sort by the latest update.
      sort: sort === "recommended" && matchable ? "recommended" : SORTS[sort],
      page,
      size: PAGE_SIZE,
    });
  // Counts the searches, so a late answer to an old search is ignored.
  const searchNo = useRef(0);
  useEffect(() => {
    let alive = true;
    searchNo.current += 1;
    setData(null);
    setError("");
    search()
      .then((d) => alive && setData(d))
      .catch((e) => alive && setError(e.message));
    return () => {
      alive = false;
    };
  }, [applied, query, sort, page, matchable]);
  // The list follows changes in providers by itself and keeps the filters, the page and the compare ticks.
  useRefresh(() => {
    if (!data || comparing) return;
    const mine = searchNo.current;
    search()
      .then((d) => mine === searchNo.current && setData(d))
      .catch(() => {});
  });
  // Changes one filter in the draft. The list changes only when Apply is clicked.
  const set = (key, value) => setDraft((d) => ({ ...d, [key]: value }));
  // Adds or removes a provider from the compare list. Up to 5 can be chosen.
  function togglePick(id) {
    setPicked((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : cur.length >= 3 ? cur : [...cur, id]));
  }
  // Applies all the filters and the search text.
  function applyAll(e) {
    if (e) e.preventDefault();
    setApplied(draft);
    setQuery(keyword);
    setPage(0);
  }
  // Clears all filters.
  function resetAll() {
    setDraft(DEFAULTS);
    setApplied(DEFAULTS);
    setKeyword("");
    setQuery("");
    setPage(0);
  }
  // Removes one applied filter (the small chips).
  function removeApplied(changes) {
    const next = { ...applied, ...changes };
    setApplied(next);
    setDraft(next);
    setPage(0);
  }
  // Asks the backend to compare the chosen providers and opens the table.
  async function openCompare() {
    setComparing(true);
    setCompared(null);
    setCmpError("");
    try {
      setCompared(await compareProviders(picked));
    } catch (e) {
      setCmpError(e.message);
    }
  }
  const allCats = cats.flatMap((c) => [c, ...(c.subcategories || [])]);
  const selectedCat = allCats.find((c) => c.id === applied.categoryId);
  // Finds the sub-city name in the chosen language.
  const areaFor = (en) => {
    const s = SUBCITIES.find((x) => x.en === en);
    return s ? subCityLabel(s, lang) : en;
  };
  const items = data ? data.items : [];
  const totalPages = data ? Math.max(1, data.totalPages) : 1;
  // Main category of a provider, used as the card title.
  const title = (p) => catName((p.categories || [])[0], lang) || t("Service provider");
  return (
    <div className="fp">
      <VerificationBanner who="customer" action="invite providers" />
      <section className="fp-head">
        <div>
          <p className="fp-crumbs">
            <span>{t("Marketplace")}</span>
            <img data-theme-icon src={crumbChevron} alt="" width="4.317" height="7" />
            <span className="fp-crumbs__now">{t("Service Providers")}</span>
          </p>
          <h1>{t("Find Service Providers")}</h1>
        </div>
        <div className="fp-kpis">
          <span className="fp-kpi">
            <img data-theme-icon src={shieldSm} alt="" width="10.667" height="13.333" />
            {t("Verified by LENNY")}
          </span>
        </div>
      </section>
      <form className="fp-search" onSubmit={applyAll}>
        <button type="submit" className="fp-search__btn">
          <img src={sliders} alt="" width="15" height="15" />
          {t("Find Matches")}
        </button>
        <div className="fp-search__field">
          <img data-theme-icon className="fp-search__icon" src={searchIcon} alt="" width="16.5" height="16.5" />
          <input
            type="text"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder={t("Search the services and prices providers list (e.g. pipe repair)")}
            aria-label={t("Search providers")}
          />
        </div>
        <div className="fp-search__field fp-search__field--select">
          <img data-theme-icon className="fp-search__icon" src={pinLg} alt="" width="13.333" height="16.667" />
          <select value={draft.area} onChange={(e) => set("area", e.target.value)} aria-label={t("Sub-city")}>
            <option value="">{t("Addis Ababa (All Sub-cities)")}</option>
            {SUBCITIES.map((a) => (
              <option key={a.id} value={a.en}>
                {subCityLabel(a, lang)}
              </option>
            ))}
          </select>
          <img data-theme-icon className="fp-search__chev" src={chevronDown} alt="" width="10" height="6.167" />
        </div>
      </form>
      <div className="fp-applied">
        <span className="fp-applied__label">{t("Applied:")}</span>
        {selectedCat && (
          <span className="fp-chip">
            {catName(selectedCat, lang)}
            <button
              type="button"
              aria-label={`Remove ${catName(selectedCat, lang)} filter`}
              onClick={() => removeApplied({ categoryId: "" })}
            >
              <img data-theme-icon src={xDark} alt="" width="8.167" height="8.167" />
            </button>
          </span>
        )}
        <span className="fp-chip">
          {applied.area ? areaFor(applied.area) : t("All Addis Sub-Cities")}
          {applied.area && (
            <button type="button" aria-label="Remove sub-city filter" onClick={() => removeApplied({ area: "" })}>
              <img data-theme-icon src={xDark} alt="" width="8.167" height="8.167" />
            </button>
          )}
        </span>
        {applied.minRating > 0 && (
          <span className="fp-chip">
            {applied.minRating.toFixed(1)}+ {t("rating")}
            <button type="button" aria-label="Remove rating filter" onClick={() => removeApplied({ minRating: 0 })}>
              <img data-theme-icon src={xDark} alt="" width="8.167" height="8.167" />
            </button>
          </span>
        )}
        {applied.minYears > 0 && (
          <span className="fp-chip">
            {applied.minYears}+ {t("yrs experience")}
            <button type="button" aria-label="Remove experience filter" onClick={() => removeApplied({ minYears: 0 })}>
              <img data-theme-icon src={xDark} alt="" width="8.167" height="8.167" />
            </button>
          </span>
        )}
        {applied.available && (
          <span className="fp-chip">
            {t("Available for bookings")}
            <button
              type="button"
              aria-label="Remove availability filter"
              onClick={() => removeApplied({ available: false })}
            >
              <img data-theme-icon src={xDark} alt="" width="8.167" height="8.167" />
            </button>
          </span>
        )}
        <button type="button" className="fp-clear" onClick={resetAll}>
          {t("Clear filters")}
        </button>
      </div>
      <button type="button" className="fp-filter-toggle" aria-expanded={showF} onClick={() => setShowF((v) => !v)}>
        {showF ? t("Hide filters") : t("Filters")}
      </button>
      <div className="fp-work">
        <aside className={"fp-aside" + (showF ? " is-open" : "")}>
          <div className="fp-filters">
            <div className="fp-filters__head">
              <h2>
                <img data-theme-icon src={filterIcon} alt="" width="15" height="10" />
                {t("Refine Search")}
              </h2>
              <button type="button" className="fp-reset" onClick={resetAll}>
                {t("Reset")}
              </button>
            </div>
            <div className="fp-block">
              <p className="fp-block__title">{t("Category")}</p>
              <div className="fp-cats">
                <button
                  type="button"
                  className={draft.categoryId === "" ? "fp-cat-row is-active" : "fp-cat-row"}
                  onClick={() => set("categoryId", "")}
                >
                  <span>{t("All Categories")}</span>
                </button>
                {cats.map((c) => {
                  const open =
                    draft.categoryId === c.id || (c.subcategories || []).some((s) => s.id === draft.categoryId);
                  return open ? (
                    <div key={c.id} className="fp-cat-open">
                      <div className="fp-cat-open__top">
                        <button type="button" className="fp-cat-open__name" onClick={() => set("categoryId", c.id)}>
                          <img data-theme-icon src={wrench} alt="" width="12.225" height="14.663" />
                          {catName(c, lang)}
                        </button>
                      </div>
                      {(c.subcategories || []).length > 0 && (
                        <div className="fp-subs">
                          {c.subcategories.map((s) => (
                            <button
                              key={s.id}
                              type="button"
                              className={draft.categoryId === s.id ? "fp-sub is-active" : "fp-sub"}
                              onClick={() => set("categoryId", draft.categoryId === s.id ? c.id : s.id)}
                            >
                              {catName(s, lang)}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    <button key={c.id} type="button" className="fp-cat-row" onClick={() => set("categoryId", c.id)}>
                      <span>{catName(c, lang)}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            <hr />
            <div className="fp-block">
              <label className="fp-block__title" htmlFor="fp-city">
                {t("Addis Ababa Sub-City")}
              </label>
              <div className="fp-select">
                <select id="fp-city" value={draft.area} onChange={(e) => set("area", e.target.value)}>
                  <option value="">{t("All Sub-Cities")}</option>
                  {SUBCITIES.map((a) => (
                    <option key={a.id} value={a.en}>
                      {subCityLabel(a, lang)}
                    </option>
                  ))}
                </select>
                <img data-theme-icon src={selectArrows} alt="" width="7.5" height="14.917" />
              </div>
            </div>
            <hr />
            <div className="fp-block">
              <p className="fp-block__title">{t("Minimum Rating")}</p>
              <div className="fp-ratings">
                {[
                  [0, "Any"],
                  [4, "4.0+"],
                  [3, "3.0+"],
                ].map(([value, label]) => (
                  <button
                    key={label}
                    type="button"
                    className={draft.minRating === value ? "fp-rating is-active" : "fp-rating"}
                    onClick={() => set("minRating", value)}
                  >
                    {value > 0 && <img src={star} alt="" width="12.5" height="11.875" />}
                    {t(label)}
                  </button>
                ))}
              </div>
            </div>
            <hr />
            <div className="fp-block fp-block--tight">
              <label className="fp-block__title" htmlFor="fp-date">
                {t("Preferred Service Date")}
              </label>
              <input
                id="fp-date"
                className="fp-date"
                type="date"
                value={draft.date}
                onChange={(e) => set("date", e.target.value)}
              />
              <label className="fp-compare">
                <input type="checkbox" checked={draft.available} onChange={(e) => set("available", e.target.checked)} />
                <span>{t("Only providers available for bookings")}</span>
              </label>
            </div>
            <hr />
            <div className="fp-block fp-block--tight">
              <label className="fp-block__title" htmlFor="fp-years">
                {t("Minimum Experience")}
              </label>
              <div className="fp-select">
                <select id="fp-years" value={draft.minYears} onChange={(e) => set("minYears", Number(e.target.value))}>
                  <option value={0}>{t("Any experience")}</option>
                  <option value={2}>{t("2+ years")}</option>
                  <option value={5}>{t("5+ years")}</option>
                  <option value={8}>{t("8+ years")}</option>
                </select>
                <img data-theme-icon src={selectArrows} alt="" width="7.5" height="14.917" />
              </div>
              <p className="fp-note fp-note--wrap">{t("Only Approved providers are shown.")}</p>
            </div>
            <div className="fp-filters__actions">
              <button type="button" className="fp-apply" onClick={applyAll}>
                {t("Apply Filters")}
              </button>
              <button type="button" className="fp-clearall" onClick={resetAll}>
                {t("Clear All")}
              </button>
            </div>
          </div>
          <div className="fp-trust">
            <span className="fp-trust__icon">
              <img data-theme-icon src={shieldLg} alt="" width="13.333" height="16.667" />
            </span>
            <div>
              <h3>{t("Verified by LENNY")}</h3>
              <p>
                {t(
                  "Verified by a LENNY administrator. Not a background check.",
                )}
              </p>
            </div>
          </div>
        </aside>
        <section className="fp-main">
          <div className="fp-results-head">
            <div className="fp-results-head__left">
              <h2>{t("Available Providers")}</h2>
              <span className="fp-pill fp-pill--grey">
                {data ? data.totalItems : 0} {t("in Addis Ababa")}
              </span>
            </div>
            <div className="fp-sort">
              <label htmlFor="fp-sort">{t("Sort By:")}</label>
              <div className="fp-sort__select">
                <select
                  id="fp-sort"
                  value={sort}
                  onChange={(e) => {
                    setSort(e.target.value);
                    setPage(0);
                  }}
                >
                  <option value="recommended">{matchable ? t("Best match") : t("Recently updated")}</option>
                  <option value="rating">{t("Highest Rated")}</option>
                  <option value="experience">{t("Most experienced")}</option>
                </select>
                <img data-theme-icon src={sortChevron} alt="" width="9" height="5.55" />
              </div>
            </div>
          </div>
          {error ? (
            <p className="fp-empty" role="alert">
              {t("Could not load providers.")} {t(error)}
            </p>
          ) : !data ? (
            <p className="fp-empty">{t("Loading…")}</p>
          ) : items.length === 0 ? (
            <p className="fp-empty">{t("No providers match these filters. Try clearing some of them.")}</p>
          ) : (
            <div className="fp-grid">
              {items.map((p) => (
                <article key={p.providerId} className="fp-card">
                  <div className="fp-card__top">
                    <div className="fp-card__who">
                      <div className="fp-card__who-left">
                        {p.profilePhotoUrl && (
                          <img className="photo-card" src={publicPhotoSrc(p.profilePhotoUrl)} alt="" />
                        )}
                        <div>
                          <h3>{title(p)}</h3>
                          <p className="fp-card__title">{snippet(p.professionalDescription, 70)}</p>
                        </div>
                      </div>
                      {p.verificationApproved && (
                        <span className="fp-verified">
                          <img data-theme-icon src={badgeCheck} alt="" width="11.917" height="11.375" />
                          {t("Verified")}
                        </span>
                      )}
                    </div>
                    {p.recommendation && (
                      <p className="fp-match">
                        {t("Match")} {Math.round(Number(p.recommendation.matchScore))}/100
                      </p>
                    )}
                    <div className="fp-meta">
                      <span>
                        <img data-theme-icon src={cardPin} alt="" width="10" height="12.5" />
                        {p.serviceArea}
                      </span>
                      <span className="fp-meta__dot">•</span>
                      <span>
                        <img data-theme-icon src={cardBrief} alt="" width="13.125" height="13.125" />
                        {p.experienceYears} {t("yrs experience")}
                      </span>
                    </div>
                    <div className="fp-rating-box">
                      <span className="fp-rating-box__left">
                        <img src={cardStar} alt="" width="13.333" height="12.667" />
                        {p.averageRating === null || p.averageRating === void 0 ? (
                          <span>{t("No ratings yet")}</span>
                        ) : (
                          <>
                            <b>{Number(p.averageRating).toFixed(1)}</b>
                            <span>
                              ({p.ratingCount} {t("reviews")})
                            </span>
                          </>
                        )}
                      </span>
                    </div>
                    <ul className="fp-skills">
                      {(p.skills || []).map((s) => (
                        <li key={s}>{s}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="fp-card__foot">
                    <div className="fp-rate-row">
                      <span>{t("Services & rates:")}</span>
                      <span className="fp-rate-row__price">
                        <small className="fp-dark">{snippet(p.pricingSummary, 80)}</small>
                      </span>
                    </div>
                    <label className="fp-compare">
                      <input
                        type="checkbox"
                        checked={picked.includes(p.providerId)}
                        disabled={!picked.includes(p.providerId) && picked.length >= 3}
                        onChange={() => togglePick(p.providerId)}
                      />
                      <span>
                        {t("Compare")}
                        {!picked.includes(p.providerId) && picked.length >= 3 ? " " + t("(max 3)") : ""}
                      </span>
                    </label>
                    <div className="fp-card__actions">
                      <Link to={`/providers/${p.providerId}`} className="fp-btn fp-btn--light">
                        {t("View Profile")}
                      </Link>
                      <Link
                        to={`/invite/${p.providerId}`}
                        className={approved ? "fp-btn fp-btn--dark" : "fp-btn fp-btn--dark vg-locked"}
                        aria-disabled={!approved}
                        tabIndex={approved ? 0 : -1}
                      >
                        <img src={inviteIcon} alt="" width="12.667" height="10.667" />
                        {t("Invite Provider")}
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
          <nav className="fp-pager" aria-label="Pagination">
            <button
              type="button"
              className="fp-pager__btn fp-pager__btn--prev"
              disabled={page === 0}
              onClick={() => setPage(page - 1)}
            >
              <img data-theme-icon src={pagePrev} alt="" width="5.55" height="9" />
              {t("Previous")}
            </button>
            {Array.from({ length: totalPages }, (_, i) => i).map((n) => (
              <button
                key={n}
                type="button"
                className={n === page ? "fp-pager__num is-active" : "fp-pager__num"}
                onClick={() => setPage(n)}
              >
                {n + 1}
              </button>
            ))}
            <button
              type="button"
              className="fp-pager__btn"
              disabled={!data || !data.hasNext}
              onClick={() => setPage(page + 1)}
            >
              {t("Next")}
              <img data-theme-icon src={pageNext} alt="" width="5.55" height="9" />
            </button>
          </nav>
          <div className="fp-policy">
            <span className="fp-policy__icon">
              <img data-theme-icon src={shieldLg} alt="" width="13.333" height="17.5" />
            </span>
            <div>
              <h3>{t("Privacy & Direct Invite Policy")}</h3>
              <p>
                {t(
                  "A direct invitation is free. Your phone and address stay private until booking.",
                )}
              </p>
            </div>
          </div>
        </section>
      </div>
      {picked.length > 0 && (
        <div className="fp-cmpbar" role="region" aria-label="Provider comparison">
          <span>
            {picked.length} {t("selected (2 to 3 to compare)")}
          </span>
          <button type="button" className="fp-btn fp-btn--light" onClick={() => setPicked([])}>
            {t("Clear")}
          </button>
          <button type="button" className="fp-btn fp-btn--dark" disabled={picked.length < 2} onClick={openCompare}>
            {t("Compare providers")}
          </button>
        </div>
      )}
      {comparing && (
        <Modal title={t("Compare providers")} width={820} onClose={() => setComparing(false)}>
          {cmpError ? (
            <p className="rt-err" role="alert">
              {t(cmpError)}
            </p>
          ) : !compared ? (
            <p>{t("Loading…")}</p>
          ) : (
            <div className="fp-cmp-scroll">
              <table className="fp-cmp">
                <thead>
                  <tr>
                    <th />
                    {compared.map((p) => (
                      <th key={p.providerId}><Link to={`/providers/${p.providerId}`}>{title(p)}</Link></th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[
                    [t("Verification"), () => t("Approved by LENNY")],
                    [t("Service area"), (p) => p.serviceArea],
                    [t("Experience"), (p) => p.experienceYears + " " + t("years")],
                    [
                      t("Rating"),
                      (p) =>
                        p.averageRating === null || p.averageRating === void 0
                          ? t("No ratings yet")
                          : Number(p.averageRating).toFixed(1) + " (" + p.ratingCount + " " + t("reviews") + ")",
                    ],
                    [t("Skills"), (p) => (p.skills || []).join(", ")],
                    [t("Services & rates:"), (p) => p.pricingSummary],
                  ].map(([label, fn]) => (
                    <tr key={label}>
                      <th scope="row">{label}</th>
                      {compared.map((p) => (
                        <td key={p.providerId} {...tableNavigation(()=>openProvider(`/providers/${p.providerId}`))}>{fn(p)}</td>
                      ))}
                    </tr>
                  ))}

                </tbody>
              </table>
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}
