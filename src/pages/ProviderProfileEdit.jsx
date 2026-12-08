import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Icon from "../components/Icon.jsx";
import Field from "../components/Field.jsx";
import useAuth, { updateSessionName } from "../utils/auth.js";
import useVerification, { setVerification } from "../utils/verification.js";
import { SUBCITIES, subCityLabel } from "../data/subcities.js";
import SkillPicker, { skillSuggestions } from "../components/SkillPicker.jsx";
import {
  QualificationsEditor,
  WorkEditor,
  toQualEntries,
  toWorkEntries,
  qualBody,
  workBody,
  checkQualifications,
  checkWork,
} from "../components/ProfileLists.jsx";
import { sections } from "../data/providerProfile.js";
import { useT, useLanguage } from "../utils/language.js";
import {
  GENDER_OPTIONS,
  maxDateOfBirth,
  minDateOfBirth,
  validateDateOfBirth,
  validateGender,
} from "../utils/personalInfo.js";
import { api } from "../api/client.js";
import { useOwnPhoto } from "../api/photo.js";
import {
  getCategories,
  categoryOptions,
  getAvailability,
  saveProviderProfile,
  uploadWorkPhoto,
  saveProviderCategories,
} from "../api/profiles.js";
// Days in the order of the week.
const DAYS = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"];
// Short day names.
const SHORT = {
  MONDAY: "Mon",
  TUESDAY: "Tue",
  WEDNESDAY: "Wed",
  THURSDAY: "Thu",
  FRIDAY: "Fri",
  SATURDAY: "Sat",
  SUNDAY: "Sun",
};
// Verification status from the backend to our names.
const STATUS = { APPROVED: "approved", REJECTED: "rejected", PENDING: "pending" };
// Shows a time like 8:00 AM.
const fmt = (t) => {
  const h = Number(String(t).slice(0, 2));
  return `${h % 12 || 12}:${String(t).slice(3, 5)} ${h >= 12 ? "PM" : "AM"}`;
};
// English name of a sub-city from its id.
const areaEn = (id) => SUBCITIES.find((s) => s.id === id).en;
const SECTIONS = sections
  .filter((s) => s.id !== "personal")
  .concat({ id: "personal", label: "Account", icon: "userCircle" });
// Provider own profile page with tabs. Each tab saves its own part.
export default function ProviderProfileEdit() {
  const t = useT();
  const navigate = useNavigate();
  const [lang] = useLanguage();
  const [account] = useAuth();
  const [verification] = useVerification();
  const [section, setSection] = useState("professional");
  const [state, setState] = useState("loading");
  const [loadError, setLoadError] = useState("");
  const [accountId, setAccountId] = useState("");
  const [cats, setCats] = useState([]);
  const [category, setCategory] = useState("");
  const [years, setYears] = useState("");
  const [bio, setBio] = useState("");
  const [skills, setSkills] = useState([]);
  const [areas, setAreas] = useState([]);
  const [pricing, setPricing] = useState("");
  const [portfolio, setPortfolio] = useState("");
  const [name, setName] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [gender, setGender] = useState("");
  const photo = useOwnPhoto();
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [rate, setRate] = useState("");
  const [quals, setQuals] = useState([]);
  const [works, setWorks] = useState([]);
  const [week, setWeek] = useState([]);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState("");
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [list, mine] = await Promise.all([getCategories(), api("/providers/me/categories")]);
        if (!alive) return;
        setCats(list);
        setCategory(mine && mine.length ? mine[0].id : "");
      } catch (e) {
        if (alive) {
          setLoadError(e.message);
          setState("failed");
        }
        return;
      }
      try {
        const p = await api("/providers/me/profile");
        if (!alive) return;
        setAccountId(p.accountId);
        setYears(String(p.experienceYears));
        setBio(p.professionalDescription || "");
        setSkills(p.skills || []);
        setAreas(
          (p.serviceArea || "")
            .split(",")
            .map((x) => x.trim())
            .filter(Boolean),
        );
        setPricing(p.pricingSummary || "");
        setPortfolio(p.portfolioSummary || "");
        setName(p.fullName || "");
        setDateOfBirth(p.dateOfBirth || "");
        setGender(p.gender || "");
        if (p.fullName) updateSessionName(p.fullName);
        setTitle(p.professionalTitle || "");
        setSummary(p.qualificationSummary || "");
        setRate(p.startingRateEtb == null ? "" : String(p.startingRateEtb));
        setQuals(toQualEntries(p.qualifications));
        setWorks(toWorkEntries(p.previousWork));
        setState("ready");
      } catch (e) {
        if (!alive) return;
        if (e.status === 404) setState("missing");
        else {
          setLoadError(e.message);
          setState("failed");
        }
      }
    })();
    api("/providers/me/verification")
      .then((v) => alive && v && STATUS[v.status] && setVerification(STATUS[v.status]))
      .catch(() => {});
    getAvailability()
      .then((a) => alive && setWeek(a && a.available ? a.ranges || [] : []))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  const options = categoryOptions(cats, lang);
  // Adds a service area.
  const addArea = (id) => {
    const en = id && areaEn(id);
    if (en && !areas.includes(en)) setAreas([...areas, en]);
  };
  // Area name in the chosen language.
  const areaLabel = (en) => {
    const s = SUBCITIES.find((x) => x.en === en);
    return s ? subCityLabel(s, lang) : en;
  };
  // Shows the saved message for a short time.
  function flash() {
    setToast("Changes saved");
    setTimeout(() => setToast(""), 2500);
  }
  // Runs the check for the tab, then saves the profile. The category is only sent from the tab that changes it.
  async function save(e, check, withCategory) {
    e.preventDefault();
    const n = check();
    setErrors(n);
    if (Object.keys(n).length) return;
    setSaving(true);
    try {
      // New project photos are uploaded first. The backend answers with the link of each saved photo, and that link goes into the profile.
      let rows = works;
      if (rows.some((w) => w.file)) {
        rows = [...rows];
        for (let i = 0; i < rows.length; i++) {
          if (!rows[i].file) continue;
          const saved = await uploadWorkPhoto(rows[i].title.trim(), rows[i].description.trim(), rows[i].file);
          rows[i] = { ...rows[i], imageUrl: saved.imageUrl, file: null };
        }
        setWorks(rows);
      }
      const body = {
        fullName: name.trim(),
        dateOfBirth,
        gender,
        experienceYears: Number(years),
        portfolioSummary: portfolio.trim() || null,
        pricingSummary: pricing.trim(),
        professionalDescription: bio.trim(),
        serviceArea: areas.join(", "),
        skills,
        qualifications: qualBody(quals),
        previousWork: workBody(rows),
      };
      if (title.trim()) body.professionalTitle = title.trim();
      if (summary.trim()) body.qualificationSummary = summary.trim();
      if (rate !== "") body.startingRateEtb = Number(rate);
      await saveProviderProfile(body);
      updateSessionName(name.trim());
      if (withCategory && category) await saveProviderCategories([category]);
      flash();
    } catch (ex) {
      setErrors({ form: ex.message });
    } finally {
      setSaving(false);
    }
  }
  // Checks every part of the profile before saving.
  const checkAll = () => {
    const n = {};
    const y = Number(years);
    if (years === "" || !Number.isInteger(y) || y < 0 || y > 80) n.years = "Enter a whole number from 0 to 80.";
    if (bio.trim().length < 20) n.bio = "Write at least 20 characters.";
    if (areas.length === 0 || areas.join(", ").length > 160) n.areas = "Pick at least one sub-city.";
    if (pricing.trim().length < 2) n.pricing = "Describe your services and rates.";
    if (pricing.length > 1e3) n.pricing = "Use 1000 characters or fewer.";
    if (name.trim().length < 2 || name.trim().length > 160) n.name = "Enter your full name (2 to 160 characters).";
    const dobErr = validateDateOfBirth(dateOfBirth);
    if (dobErr) n.dateOfBirth = dobErr;
    const genderErr = validateGender(gender);
    if (genderErr) n.gender = genderErr;
    if (section !== "professional" && (n.dateOfBirth || n.gender)) {
      n.form = n.dateOfBirth || n.gender;
    }
    if (title.trim() && (title.trim().length < 2 || title.trim().length > 160)) n.title = "Use 2 to 160 characters.";
    if (summary.trim() && (summary.trim().length < 2 || summary.trim().length > 240))
      n.summary = "Use 2 to 240 characters.";
    if (rate !== "" && !(Number(rate) >= 0 && /^\d{1,10}(\.\d{1,2})?$/.test(rate)))
      n.rate = "Enter an amount of 0 or more with up to 2 decimals.";
    const qe = checkQualifications(quals);
    if (qe) n.quals = qe;
    const we = checkWork(works);
    if (we) n.works = we;
    return n;
  };
  const vText = verification === "approved" ? "Approved" : verification === "pending" ? "Pending" : "Rejected";
  const errBox = errors.form && (
    <p className="rt-err" role="alert">
      {t(errors.form)}
    </p>
  );
  const saveBtn = (
    <div className="ppe-actions">
      <button type="submit" className="ppe-save" disabled={saving}>
        {t("Save Changes")}
      </button>
    </div>
  );
  return (
    <div className="ppe">
      <header className="ppe-head">
        <div>
          <h1>{t("My Professional Profile")}</h1>
        </div>
        {accountId && (
          <Link to={`/providers/${accountId}`} className="ppe-public">
            {t("View Public Profile")} <Icon name="external" size={15} />
          </Link>
        )}
      </header>
      <section className="ppe-hero">
        <div className="ppe-hero__who">
          <span className="ppe-avatar">{photo ? <img src={photo} alt="" /> : <Icon name="user" size={30} />}</span>
          <div>
            <h2>{name.trim() || (account ? account.email : "")}</h2>
            {state === "ready" && (
              <p>
                <Icon name="award" size={12} />
                {years} {t("Years of Experience")}
              </p>
            )}
          </div>
        </div>
        <div className="ppe-verify">
          <p>
            <Icon name="shield" size={18} />
            <span>
              <b>
                {t("Verification")}: {t(vText)}
              </b>
            </span>
          </p>
        </div>
      </section>
      <div className="ppe-layout">
        <aside>
          <nav className="ppe-nav">
            <small>{t("Profile Settings")}</small>
            {SECTIONS.map((s) => (
              <button
                key={s.id}
                type="button"
                className={section === s.id ? "is-on" : ""}
                onClick={() => setSection(s.id)}
              >
                <Icon name={s.icon} size={17} />
                {t(s.label)}
                <Icon name="chevronRight" size={14} />
              </button>
            ))}
          </nav>
          <div className="ppe-side">
            <h3>
              <Icon name="calendar" size={14} />
              {t("Availability")}
            </h3>
            {week.length === 0 ? (
              <p>{t("No weekly hours set yet.")}</p>
            ) : (
              DAYS.flatMap((d) => week.filter((r) => r.dayOfWeek === d)).map((r, i) => (
                <div key={i} className="ppe-slot">
                  <span>{t(SHORT[r.dayOfWeek])}</span>
                  <b>
                    {fmt(r.startTime)} – {fmt(r.endTime)}
                  </b>
                </div>
              ))
            )}
            <button type="button" className="ppe-manage" onClick={() => navigate("/provider/availability")}>
              {t("Manage Availability")} <Icon name="arrowRight" size={14} />
            </button>
          </div>
        </aside>
        <section className="ppe-panel">
          {state === "loading" && <p>{t("Loading…")}</p>}
          {state === "failed" && (
            <p className="rt-err" role="alert">
              {t("Could not load your profile.")} {t(loadError)}
            </p>
          )}
          {state === "missing" && section !== "verification" && section !== "personal" && (
            <div>
              <h2>{t("Finish your profile")}</h2>
              <p className="ppe-sub">{t("Your profile isn't set up yet.")}</p>
              <Link to="/onboarding/provider/profile" className="ppe-save ppe-link">
                {t("Set up my profile")}
              </Link>
            </div>
          )}
          {state === "ready" && section === "professional" && (
            <form onSubmit={(e) => save(e, checkAll, true)} noValidate>
              <h2>{t("Professional Details")}</h2>
              <div className="ppe-grid">
                <Field label="Primary Service Category">
                  <select value={category} onChange={(e) => setCategory(e.target.value)}>
                    <option value="">{t("Select a category")}</option>
                    {options.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Years of Experience" error={errors.years}>
                  <input
                    type="number"
                    min="0"
                    max="80"
                    step="1"
                    value={years}
                    onChange={(e) => setYears(e.target.value)}
                  />
                </Field>
              </div>
              <Field label="Full name" error={errors.name}>
                <input
                  id="pe-name"
                  type="text"
                  maxLength="160"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </Field>
              <div className="ppe-grid">
                <Field label="Date of Birth *" error={errors.dateOfBirth}>
                  <input
                    id="pe-dob"
                    type="date"
                    required
                    min={minDateOfBirth()}
                    max={maxDateOfBirth()}
                    value={dateOfBirth}
                    onChange={(e) => setDateOfBirth(e.target.value)}
                  />
                  <small>{t("Kept private and never shown to other users. Must be 18 or older.")}</small>
                </Field>
                <Field label="Gender *" error={errors.gender}>
                  <select
                    id="pe-gender"
                    required
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                  >
                    <option value="">{t("Select gender")}</option>
                    {GENDER_OPTIONS.map((g) => (
                      <option key={g.value} value={g.value}>
                        {t(g.label)}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              <Field label="Professional title" error={errors.title}>
                <input
                  type="text"
                  maxLength="160"
                  placeholder={t("For example: Licensed plumber")}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </Field>
              <Field label="Qualification summary" error={errors.summary}>
                <input type="text" maxLength="240" value={summary} onChange={(e) => setSummary(e.target.value)} />
              </Field>
              <Field label="About Me" error={errors.bio}>
                <textarea rows="5" maxLength={4e3} value={bio} onChange={(e) => setBio(e.target.value)} />
              </Field>
              <SkillPicker skills={skills} onChange={setSkills} suggestions={skillSuggestions(cats, category)} />
              <QualificationsEditor items={quals} onChange={setQuals} />
              {errors.quals && <p className="rt-err">{t(errors.quals)}</p>}
              <fieldset className="ppe-chips">
                <legend>{t("ob.coverage")}</legend>
                {areas.map((a) => (
                  <label key={a} className="is-on">
                    {areaLabel(a)}
                    <button
                      type="button"
                      aria-label={`Remove ${areaLabel(a)}`}
                      onClick={() => setAreas(areas.filter((x) => x !== a))}
                    >
                      <Icon name="x" size={11} />
                    </button>
                  </label>
                ))}
                <select aria-label={t("ob.addSubcity")} value="" onChange={(e) => addArea(e.target.value)}>
                  <option value="">+ {t("ob.addSubcity")}</option>
                  {SUBCITIES.filter((s) => !areas.includes(s.en)).map((s) => (
                    <option key={s.id} value={s.id}>
                      {subCityLabel(s, lang)}
                    </option>
                  ))}
                </select>
              </fieldset>
              {errors.areas && <p className="rt-err">{t(errors.areas)}</p>}
              {errBox}
              {saveBtn}
            </form>
          )}
          {state === "ready" && section === "rates" && (
            <form onSubmit={(e) => save(e, checkAll, false)} noValidate>
              <h2>{t("Services & Rates")}</h2>
              <p className="ppe-sub">
                {t(
                  "Rates are shown to customers as general pricing information. The final price is agreed in your proposal.",
                )}
              </p>
              <Field label="Starting rate (ETB)" error={errors.rate}>
                <input type="number" min="0" step="0.01" value={rate} onChange={(e) => setRate(e.target.value)} />
              </Field>
              <Field label="Services and indicative rates" error={errors.pricing}>
                <textarea rows="6" maxLength={1e3} value={pricing} onChange={(e) => setPricing(e.target.value)} />
              </Field>
              {errBox}
              {saveBtn}
            </form>
          )}
          {state === "ready" && section === "portfolio" && (
            <form onSubmit={(e) => save(e, checkAll, false)} noValidate>
              <h2>{t("Portfolio")}</h2>
              <Field label="Portfolio Summary">
                <textarea rows="6" maxLength={4e3} value={portfolio} onChange={(e) => setPortfolio(e.target.value)} />
              </Field>
              <WorkEditor items={works} onChange={setWorks} />
              {errors.works && <p className="rt-err">{t(errors.works)}</p>}
              {errBox}
              {saveBtn}
            </form>
          )}
          {section === "verification" && state !== "loading" && (
            <div>
              <h2>{t("Verification")}</h2>
              <p className="ppe-sub">
                {t(
                  "Verified by a LENNY administrator. Not a background check.",
                )}
              </p>
              <div className={"ppe-vstatus ppe-vstatus--" + verification}>
                <Icon
                  name={
                    verification === "approved"
                      ? "shieldCheck"
                      : verification === "pending"
                        ? "hourglass"
                        : "alertTriangle"
                  }
                  size={22}
                />
                <div>
                  <b>
                    {t("Status")}: {t(vText)}
                  </b>
                  <p>
                    {t(
                      verification === "approved"
                        ? "Your profile is public. You can receive invitations and send proposals."
                        : verification === "pending"
                          ? "Your profile stays private while an administrator reviews your documents."
                          : "Your profile is private. Update your documents and submit them again.",
                    )}
                  </p>
                </div>
              </div>
              {verification === "rejected" && (
                <Link to="/onboarding/provider/verify" className="ppe-save ppe-link">
                  {t("Update documents")}
                </Link>
              )}
            </div>
          )}
          {section === "personal" && state !== "loading" && (
            <div>
              <h2>{t("Account")}</h2>
              <p className="ppe-sub">{t("Email can't be changed here.")}</p>
              <div className="ppe-grid">
                <Field label="Email Address">
                  <input type="email" value={account ? account.email : ""} readOnly />
                </Field>
              </div>
            </div>
          )}
        </section>
      </div>
      {toast && (
        <div className="pv-toast" role="status">
          <Icon name="checkCircle" size={16} />
          {t(toast)}
        </div>
      )}
    </div>
  );
}
