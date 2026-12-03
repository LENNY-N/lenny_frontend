import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Icon from "../components/Icon.jsx";
import VerificationBanner from "../components/VerificationBanner.jsx";
import PostingFee from "../components/PostingFee.jsx";
import useVerification from "../utils/verification.js";
import { useT, useLanguage } from "../utils/language.js";
import { SUBCITIES, subCityOption } from "../data/subcities.js";
import { getCategories, categoryOptions, getPublicProvider } from "../api/profiles.js";
import { createRequest, publishRequest, uploadAttachment, suggestCategory } from "../api/requests.js";
import { requestError } from "../utils/requestErrors.js";
import { isMapUrl } from "../utils/jobText.js";
import { TimeSelect } from "../components/TimeSelect.jsx";
// Biggest attachment, 10 MB.
const MAX_BYTES = 10 * 1024 * 1024;
// Allowed attachment types.
const TYPES = ["application/pdf", "image/jpeg", "image/png"];
// Urgency choices.
const URGENCY = [
  { id: "FLEXIBLE", title: "Flexible", sub: "Any time that suits the provider" },
  { id: "NORMAL", title: "Normal", sub: "Within the next few days" },
  { id: "URGENT", title: "Urgent", sub: "As soon as possible" },
];
// Empty form.
const EMPTY = {
  title: "",
  categoryId: "",
  description: "",
  urgency: "NORMAL",
  date: "",
  start: "",
  end: "",
  budgetMin: "",
  budgetMax: "",
  area: "",
  location: "",
  mapUrl: "",
  notes: "",
};
// Today as YYYY-MM-DD. A job cannot be set in the past.
const today = () => new Date().toISOString().slice(0, 10);
// Checks the form on the screen and gives an error for each wrong field. Nothing is sent if there are errors.
function validate(f, t) {
  const e = {};
  if (f.title.trim() && (f.title.trim().length < 2 || f.title.trim().length > 160))
    e.title = t("Use 2 to 160 characters.");
  if (!f.categoryId) e.categoryId = t("Choose a category");
  if (f.description.trim().length < 10) e.description = t("Describe the work in at least 10 characters");
  if (f.description.length > 4e3) e.description = t("Use 4000 characters or fewer.");
  if (!f.date) e.date = t("Choose a date");
  else if (f.date < today()) e.date = t("Choose a date that is today or later.");
  if ((f.start && !f.end) || (!f.start && f.end)) e.start = t("Enter both a start and an end time, or neither.");
  else if (f.start && f.end && f.start >= f.end) e.start = t("The end time must be after the start time.");
  const lo = f.budgetMin === "" ? null : Number(f.budgetMin);
  const hi = f.budgetMax === "" ? null : Number(f.budgetMax);
  if ((lo !== null && !(lo >= 0)) || (hi !== null && !(hi >= 0))) e.budgetMin = t("Enter a budget of 0 or more.");
  else if (lo !== null && hi !== null && hi < lo)
    e.budgetMin = t("The highest budget must be at least the lowest budget.");
  if (!f.area) e.area = t("Choose a sub-city");
  if (!f.location.trim() && !f.mapUrl.trim()) e.location = t("Enter the exact address or a Google Maps link.");
  else if (f.location.trim() && f.location.trim().length < 5)
    e.location = t("Enter the exact address (at least 5 characters).");
  if (f.mapUrl.trim() && !isMapUrl(f.mapUrl)) e.mapUrl = t("Enter a valid Google Maps link that starts with https://.");
  if (f.notes.length > 4e3) e.notes = t("Use 4000 characters or fewer.");
  return e;
}
// The job form. With a providerId it is an invitation to that provider, without it a normal job posting.
export default function RequestForm({ providerId }) {
  const invite = Boolean(providerId);
  const t = useT();
  const [lang] = useLanguage();
  const nav = useNavigate();
  const [verification] = useVerification();
  const approved = verification === "approved";
  const [cats, setCats] = useState([]);
  const [provider, setProvider] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [form, setForm] = useState(EMPTY);
  const [files, setFiles] = useState([]);
  const [errors, setErrors] = useState({});
  const [fileError, setFileError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sug, setSug] = useState(null);
  const [sugBusy, setSugBusy] = useState(false);
  const [done, setDone] = useState(null);
  const [feeFor, setFeeFor] = useState(null);
  const picker = useRef(null);
  const createdId = useRef(null);
  useEffect(() => {
    getCategories()
      .then(setCats)
      .catch((e) => setLoadError(requestError(e, t)));
    if (invite)
      getPublicProvider(providerId)
        .then(setProvider)
        .catch((e) => setLoadError(requestError(e, t)));
  }, [providerId]);
  const offered = new Set(((invite && provider && provider.categories) || []).map((c) => c.id));
  // Checks if the invited provider offers the chosen category.
  const providerOffers = (id) => {
    const top = cats.find((c) => c.id === id);
    return offered.has(id) || Boolean(top && (top.subcategories || []).some((s) => offered.has(s.id)));
  };
  const options = categoryOptions(cats, lang).filter((o) => !invite || (provider && providerOffers(o.id)));
  useEffect(() => {
    if (invite && options.length === 1 && !form.categoryId) setForm((f) => ({ ...f, categoryId: options[0].id }));
  }, [options.length, provider]);
  // Changes one field.
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  // Asks for a category from the description. The customer decides whether to use it.
  async function suggest() {
    setSugBusy(true);
    setSug(null);
    try {
      const r = await suggestCategory(form.description.trim());
      const hit = r.status === "suggested" && options.find((o) => o.id === r.suggestedCategoryId);
      setSug(hit ? { id: hit.id, label: hit.label } : { none: true });
    } catch (e) {
      setSug({ error: requestError(e, t) });
    } finally {
      setSugBusy(false);
    }
  }
  // Adds the chosen files after checking type and size.
  function addFiles(list) {
    let problem = "";
    const ok = [];
    for (const f of Array.from(list)) {
      if (!TYPES.includes(f.type)) problem = `${f.name}: ${t("Use a PDF, JPG or PNG file.")}`;
      else if (f.size > MAX_BYTES) problem = `${f.name}: ${t("File is larger than 10 MB.")}`;
      else ok.push(f);
    }
    setFileError(problem);
    setFiles((all) => [...all, ...ok]);
  }
  // Creates the job, uploads the files, and then publishes it (the posting fee opens). An invitation is not published and has no fee.
  async function submit(e) {
    e.preventDefault();
    if (!approved || busy) return;
    const found = validate(form, t);
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    setErrors({});
    try {
      let id = createdId.current;
      if (!id) {
        const sub = SUBCITIES.find((s) => s.id === form.area);
        const body = {
          type: invite ? "DIRECT_INVITATION" : "JOB_POSTING",
          categoryId: form.categoryId,
          description: form.description.trim(),
          generalArea: sub ? sub.en : form.area,
          preferredDate: form.date,
          urgency: form.urgency,
        };
        if (form.title.trim()) body.title = form.title.trim();
        if (form.location.trim()) body.exactLocation = form.location.trim();
        if (form.mapUrl.trim()) body.locationUrl = form.mapUrl.trim();
        if (invite) body.providerId = providerId;
        if (form.start && form.end) {
          body.preferredStartTime = form.start;
          body.preferredEndTime = form.end;
        }
        if (form.budgetMin !== "") body.budgetMin = Number(form.budgetMin);
        if (form.budgetMax !== "") body.budgetMax = Number(form.budgetMax);
        if (form.notes.trim()) body.specialInstructions = form.notes.trim();
        id = (await createRequest(body)).id;
        createdId.current = id;
      }
      let warn = "";
      for (const f of files) {
        try {
          await uploadAttachment(id, f);
        } catch (ex) {
          warn = `${f.name}: ${requestError(ex, t)}`;
        }
      }
      setFiles([]);
      if (invite) {
        setDone({ id, warn });
      } else {
        await publishRequest(id);
        setDone({ id, warn });
        setFeeFor(id);
      }
    } catch (ex) {
      setErrors({ form: requestError(ex, t) });
    } finally {
      setBusy(false);
    }
  }
  // Error text of one field.
  const err = (k) =>
    errors[k] && (
      <p className="pj-error" role="alert">
        {errors[k]}
      </p>
    );
  const catLabel = (options.find((o) => o.id === form.categoryId) || {}).label;
  return (
    <div className="pj">
      <header className="pj-head">
        <div className="pj-head__inner">
          <div>
            <nav className="pj-crumbs" aria-label={t("Breadcrumb")}>
              <Link to="/home">{t("Home")}</Link>
              <span>›</span>
              {invite && (
                <>
                  <Link to="/providers">{t("Find Providers")}</Link>
                  <span>›</span>
                </>
              )}
              <b>{invite ? t("Invite Provider") : t("Post a Job")}</b>
            </nav>
            <h1>{invite ? t("Invite Provider") : t("Post a Job")}</h1>
            {invite && <p>{t("Share your job details. A direct invitation is free.")}</p>}
          </div>
        </div>
      </header>
      <div style={{ maxWidth: 1200, margin: "16px auto 0", padding: "0 16px" }}>
        <VerificationBanner who="customer" action={invite ? "send invitations" : "publish jobs"} />
      </div>
      <div className="pj-body">
        <form className="pj-col" onSubmit={submit} noValidate>
          {loadError && (
            <p className="pj-error" role="alert">
              {loadError}
            </p>
          )}
          {invite && provider && (
            <section className="pj-card">
              <h2 className="pj-h2">{t("Provider")}</h2>
              <p className="pj-sub">
                {(provider.categories || [])
                  .map((c) => (lang === "am" ? c.name.am || c.name.en : c.name.en))
                  .join(" · ") || t("Service provider")}
              </p>
              <p>{provider.professionalDescription}</p>
            </section>
          )}
          <section className="pj-card">
            <h2 className="pj-h2">{t("Job Scope & Site Details")}</h2>
            <div className="pj-fields">
              <div className="pj-field">
                <label htmlFor="pj-title">
                  {t("Job title")} ({t("Optional")})
                </label>
                <input
                  id="pj-title"
                  type="text"
                  maxLength="160"
                  placeholder={t("For example: Fix a leaking kitchen tap")}
                  value={form.title}
                  onChange={(e) => set("title", e.target.value)}
                />
                {err("title")}
              </div>
              <div className="pj-field">
                <div className="pj-row">
                  <label htmlFor="pj-scope">
                    {t("Scope of Work / Description")} <b>*</b>
                  </label>
                  <span className="pj-hint">{t("Be specific about parts & severity")}</span>
                </div>
                <textarea
                  id="pj-scope"
                  rows="4"
                  value={form.description}
                  onChange={(e) => set("description", e.target.value)}
                />
                {err("description")}
              </div>
              <div className="pj-field">
                <label htmlFor="pj-cat">
                  {t("Service Category")} <b>*</b>
                </label>
                <div className="pj-select">
                  <select id="pj-cat" value={form.categoryId} onChange={(e) => set("categoryId", e.target.value)}>
                    <option value="">{t("Select a category")}</option>
                    {options.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>
                {err("categoryId")}
                {!invite && (
                  <div className="pj-sug">
                    <button
                      type="button"
                      className="pj-sug__btn"
                      disabled={sugBusy || form.description.trim().length < 10}
                      onClick={suggest}
                    >
                      {sugBusy ? t("Please wait…") : t("Suggest category")}
                    </button>
                    {sug && sug.id && (
                      <span className="pj-sug__res">
                        {sug.label}
                        <button
                          type="button"
                          className="pj-sug__use"
                          onClick={() => {
                            set("categoryId", sug.id);
                            setSug(null);
                          }}
                        >
                          {t("Use")}
                        </button>
                      </span>
                    )}
                    {sug && sug.none && <span className="pj-sug__res">{t("No suggestion. Choose a category.")}</span>}
                    {sug && sug.error && <span className="pj-sug__res">{sug.error}</span>}
                  </div>
                )}
              </div>
              <div className="pj-field">
                <p className="pj-label">{t("Urgency Level")}</p>
                <div className="pj-urgency" role="radiogroup" aria-label={t("Urgency level")}>
                  {URGENCY.map((u) => (
                    <label key={u.id} className={form.urgency === u.id ? "is-on" : ""}>
                      <input
                        type="radio"
                        name="urgency"
                        value={u.id}
                        checked={form.urgency === u.id}
                        onChange={() => set("urgency", u.id)}
                      />
                      <i />
                      <span>
                        <b>{t(u.title)}</b>
                        <small>{t(u.sub)}</small>
                      </span>
                    </label>
                  ))}
                </div>
              </div>
              <div className="pj-two">
                <div className="pj-field">
                  <label htmlFor="pj-date">
                    {t("Preferred Date")} <b>*</b>
                  </label>
                  <input
                    id="pj-date"
                    type="date"
                    min={today()}
                    value={form.date}
                    onChange={(e) => set("date", e.target.value)}
                  />
                  {err("date")}
                </div>
                <div className="pj-field">
                  <label htmlFor="pj-start">{t("Preferred Time Window")}</label>
                  <div className="pj-two">
                    <TimeSelect
                      id="pj-start"
                      label={t("Start time")}
                      value={form.start}
                      empty={t("Start time")}
                      onChange={(v) => set("start", v)}
                    />
                    <TimeSelect
                      id="pj-end"
                      label={t("End time")}
                      value={form.end}
                      empty={t("End time")}
                      onChange={(v) => set("end", v)}
                    />
                  </div>
                  <span className="pj-hint">{t("Optional")}</span>
                  {err("start")}
                </div>
              </div>
              <div className="pj-field">
                <p className="pj-label">{t("Expected Service Budget (ETB)")}</p>
                <div className="pj-two">
                  <div className="pj-money">
                    <span>{t("ETB")}</span>
                    <input
                      id="pj-bmin"
                      type="number"
                      min="0"
                      aria-label={t("Lowest budget")}
                      placeholder={t("From")}
                      value={form.budgetMin}
                      onChange={(e) => set("budgetMin", e.target.value)}
                    />
                  </div>
                  <div className="pj-money">
                    <span>{t("ETB")}</span>
                    <input
                      id="pj-bmax"
                      type="number"
                      min="0"
                      aria-label={t("Highest budget")}
                      placeholder={t("To")}
                      value={form.budgetMax}
                      onChange={(e) => set("budgetMax", e.target.value)}
                    />
                  </div>
                </div>
                <p className="pj-note">
                  {t("This is your estimated budget. Providers will send proposals with their own price.")}{" "}
                  {t("Optional")}
                </p>
                {err("budgetMin")}
              </div>
              <div className="pj-field">
                <label htmlFor="pj-area">
                  {t("area.label")} <b>*</b>
                </label>
                <div className="pj-select">
                  <select id="pj-area" value={form.area} onChange={(e) => set("area", e.target.value)}>
                    <option value="">{t("area.choose")}</option>
                    {SUBCITIES.map((s) => (
                      <option key={s.id} value={s.id}>
                        {subCityOption(s, lang)}
                      </option>
                    ))}
                  </select>
                </div>
                {err("area")}
              </div>
              <div className="pj-field">
                <label htmlFor="pj-address">{t("Exact Street Address / Landmark")}</label>
                <input
                  id="pj-address"
                  type="text"
                  maxLength="1000"
                  value={form.location}
                  onChange={(e) => set("location", e.target.value)}
                />
                <p className="pj-privacy">
                  <b>{t("Privacy Guaranteed:")}</b>{" "}
                  {t(
                    "Your address and phone stay private until a booking is confirmed.",
                  )}
                </p>
                {err("location")}
              </div>
              <div className="pj-field">
                <div className="pj-row">
                  <label htmlFor="pj-map">{t("Google Maps link")}</label>
                  <span className="pj-hint">{t("Optional if you entered an address")}</span>
                </div>
                <div className={"pj-mapbox" + (isMapUrl(form.mapUrl) ? " is-ok" : "")}>
                  <Icon name="pin" size={18} />
                  <input
                    id="pj-map"
                    type="url"
                    maxLength="2048"
                    placeholder="https://maps.app.goo.gl/..."
                    value={form.mapUrl}
                    onChange={(e) => set("mapUrl", e.target.value)}
                  />
                  {form.mapUrl.trim() && (
                    <button type="button" className="rm-red" onClick={() => set("mapUrl", "")}>
                      {t("Remove")}
                    </button>
                  )}
                </div>
                {isMapUrl(form.mapUrl) && (
                  <a className="pj-mapchip" href={form.mapUrl.trim()} target="_blank" rel="noopener noreferrer">
                    <Icon name="check" size={14} /> {t("Map link added")} · {t("Open location")}
                  </a>
                )}
                {err("mapUrl")}
              </div>
              <div className="pj-field">
                <div className="pj-row">
                  <label htmlFor="pj-notes">{t("Additional Access Notes")}</label>
                  <span className="pj-hint">{t("Optional")}</span>
                </div>
                <textarea id="pj-notes" rows="2" value={form.notes} onChange={(e) => set("notes", e.target.value)} />
                {err("notes")}
              </div>
              <div className="pj-field">
                <div className="pj-row">
                  <p className="pj-label">{t("Photos / Attachments")}</p>
                  <span className="pj-hint">{t("PDF, JPG or PNG up to 10 MB")}</span>
                </div>
                <div className="pj-files">
                  {files.map((f, i) => (
                    <div key={f.name + i} className="pj-file">
                      <span className="pj-file__name">
                        <b>{f.name}</b>
                        <small>{Math.max(1, Math.round(f.size / 1024))} KB</small>
                      </span>
                      <button
                        type="button"
                        aria-label={`${t("Remove")} ${f.name}`}
                        onClick={() => setFiles((all) => all.filter((_, j) => j !== i))}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                  <button type="button" className="pj-attach" onClick={() => picker.current && picker.current.click()}>
                    {files.length ? t("Attach Another Photo") : t("Attach a Photo")}
                  </button>
                  <input
                    ref={picker}
                    type="file"
                    multiple
                    accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
                    hidden
                    onChange={(e) => {
                      addFiles(e.target.files);
                      e.target.value = "";
                    }}
                  />
                </div>
                {fileError && <p className="pj-error">{fileError}</p>}
              </div>
            </div>
            {errors.form && (
              <p className="pj-error" role="alert">
                {errors.form}
              </p>
            )}
            <div className="pj-actions">
              <button
                type="submit"
                className={approved ? "pj-btn pj-btn--dark" : "pj-btn pj-btn--dark vg-locked"}
                disabled={!approved || busy}
                aria-busy={busy}
              >
                {busy ? t("Please wait…") : invite ? t("Send Invitation") : t("Continue to Posting Fee")}
              </button>
            </div>
          </section>
        </form>
        <aside className="pj-side">
          <section className="pj-sum">
            <h3>{catLabel || t("No category yet")}</h3>
            <dl className="pj-sum__list">
              <div>
                <dt>{t("Timing:")}</dt>
                <dd>{form.date || t("Not set")}</dd>
              </div>
              <div>
                <dt>{t("Est. Service Budget:")}</dt>
                <dd className="pj-sum__budget">
                  {form.budgetMin || form.budgetMax
                    ? `${t("ETB")} ${form.budgetMin || 0} – ${form.budgetMax || "…"}`
                    : t("Not set")}
                </dd>
              </div>
            </dl>
          </section>
          {!invite && (
            <section className="pj-cost">
              <p className="pj-cost__info">
                {t(
                  "The Posting Fee is separate from the provider's price. Your job stays a draft until it is paid.",
                )}
              </p>
            </section>
          )}
        </aside>
      </div>
      {done && (
        <div className="pj-modal" role="dialog" aria-modal="true">
          <div className="pj-modal__card">
            {invite ? (
              <>
                <span className="pj-modal__icon pj-modal__icon--ok">✓</span>
                <h2>{t("Invitation sent")}</h2>
                <p>
                  {t("The provider can now accept or decline your invitation. You will see the answer in My Jobs.")}
                </p>
                {done.warn && <p className="pj-error">{done.warn}</p>}
                <div className="pj-modal__actions">
                  <button type="button" className="pj-btn pj-btn--dark" onClick={() => nav(`/jobs/${done.id}`)}>
                    {t("View this job")}
                  </button>
                  <Link to="/jobs" className="pj-btn pj-btn--soft">
                    {t("Go to My Jobs")}
                  </Link>
                </div>
              </>
            ) : feeFor && !done.published ? (
              <>
                {done.warn && <p className="pj-error">{done.warn}</p>}
                <PostingFee
                  requestId={feeFor}
                  onPublished={() => setDone((d) => ({ ...d, published: true }))}
                  onClose={() => nav("/jobs/" + feeFor)}
                />
              </>
            ) : (
              <>
                <span className="pj-modal__icon pj-modal__icon--ok">✓</span>
                <h2>{t("Your job is open")}</h2>
                <p>
                  {t(
                    "Your Posting Fee was verified and your job is published. Approved providers can now send you proposals.",
                  )}
                </p>
                <div className="pj-modal__actions">
                  <button type="button" className="pj-btn pj-btn--dark" onClick={() => nav("/jobs/" + done.id)}>
                    {t("View this job")}
                  </button>
                  <Link to="/jobs" className="pj-btn pj-btn--soft">
                    {t("Go to My Jobs")}
                  </Link>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
