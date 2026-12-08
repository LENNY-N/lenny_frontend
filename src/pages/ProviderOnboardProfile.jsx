import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Icon from "../components/Icon.jsx";
import Field from "../components/Field.jsx";
import { OnbProgress } from "../components/OnboardingLayout.jsx";
import { SUBCITIES, subCityLabel } from "../data/subcities.js";
import { useT, useLanguage } from "../utils/language.js";
import { basisOptions } from "../data/onboardingProvider.js";
import SkillPicker, { skillSuggestions } from "../components/SkillPicker.jsx";
import { getCategories, categoryOptions, saveProviderProfile, saveProviderCategories } from "../api/profiles.js";
import { updateSessionName } from "../utils/auth.js";
import {
  GENDER_OPTIONS,
  maxDateOfBirth,
  minDateOfBirth,
  validateDateOfBirth,
  validateGender,
} from "../utils/personalInfo.js";
// Longest bio the backend accepts.
const MAX_BIO = 4e3;
// Shortest bio we accept.
const MIN_BIO = 20;
// Step 1 of provider onboarding: name, category, experience, skills, bio, areas and price.
export default function ProviderOnboardProfile() {
  const navigate = useNavigate();
  const t = useT();
  const [lang] = useLanguage();
  const [cats, setCats] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [f, setF] = useState({
    name: "",
    dateOfBirth: "",
    gender: "",
    category: "",
    years: "",
    bio: "",
    portfolio: "",
    title: "",
    summary: "",
  });
  const [skills, setSkills] = useState([]);
  const [areas, setAreas] = useState([]);
  const [services, setServices] = useState([{ id: 1, item: "", rate: "", basis: "Per Job" }]);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    let alive = true;
    getCategories()
      .then((list) => alive && setCats(list))
      .catch((e) => alive && setLoadError(e.message));
    return () => {
      alive = false;
    };
  }, []);
  const options = cats ? categoryOptions(cats, lang) : [];
  // Changes one field.
  const set = (k, v) => setF({ ...f, [k]: v });
  // Adds a sub-city the provider works in.
  const addArea = (id) => {
    if (id && !areas.includes(id)) setAreas([...areas, id]);
  };
  // Sub-city name in the chosen language.
  const areaName = (id) =>
    subCityLabel(
      SUBCITIES.find((x) => x.id === id),
      lang,
    );
  // Changes a price row.
  const setRow = (id, k, v) => setServices(services.map((r) => (r.id === id ? { ...r, [k]: v } : r)));
  // Adds an empty price row.
  const addRow = () => setServices([...services, { id: Date.now(), item: "", rate: "", basis: "Per Job" }]);
  const serviceArea = areas.map((id) => SUBCITIES.find((x) => x.id === id).en).join(", ");
  const pricingSummary = services.map((r) => `${r.item.trim()}: ${Number(r.rate)} ETB (${r.basis})`).join("; ");
  // Checks the form and saves the profile and the category, then goes to verification.
  async function next(e) {
    e.preventDefault();
    const err = {};
    const years = Number(f.years);
    if (f.name.trim().length < 2 || f.name.trim().length > 160)
      err.name = "Enter your full name (2 to 160 characters).";
    const dobErr = validateDateOfBirth(f.dateOfBirth);
    if (dobErr) err.dateOfBirth = dobErr;
    const genderErr = validateGender(f.gender);
    if (genderErr) err.gender = genderErr;
    if (!f.category) err.category = "Choose a service category.";
    if (f.years === "" || !Number.isInteger(years) || years < 0 || years > 80)
      err.years = "Enter a whole number from 0 to 80.";
    if (skills.length === 0) err.skills = "Add at least one skill.";
    if (f.title.trim() && (f.title.trim().length < 2 || f.title.trim().length > 160))
      err.title = "Use 2 to 160 characters.";
    if (f.summary.trim() && (f.summary.trim().length < 2 || f.summary.trim().length > 240))
      err.summary = "Use 2 to 240 characters.";
    if (f.bio.trim().length < MIN_BIO) err.bio = "Write at least 20 characters.";
    if (areas.length === 0 || serviceArea.length > 160) err.areas = "Pick at least one sub-city.";
    if (services.length === 0 || services.some((r) => !r.item.trim() || !(Number(r.rate) > 0)))
      err.services = "Each service needs a name and a rate above 0.";
    else if (pricingSummary.length > 1e3) err.services = "Too many services. Remove some or shorten the names.";
    setErrors(err);
    if (Object.keys(err).length > 0) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    setSaving(true);
    try {
      const body = {
        fullName: f.name.trim(),
        dateOfBirth: f.dateOfBirth,
        gender: f.gender,
        experienceYears: years,
        portfolioSummary: f.portfolio.trim() || null,
        pricingSummary,
        professionalDescription: f.bio.trim(),
        serviceArea,
        skills,
      };
      if (f.title.trim()) body.professionalTitle = f.title.trim();
      if (f.summary.trim()) body.qualificationSummary = f.summary.trim();
      await saveProviderProfile(body);
      updateSessionName(f.name.trim());
      await saveProviderCategories([f.category]);
      navigate("/onboarding/provider/verify");
    } catch (ex) {
      setErrors({ form: ex.message });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setSaving(false);
    }
  }
  return (
    <form className="op" onSubmit={next} noValidate>
      <section className="op-top">
        <div className="op-top__row">
          <div>
            <span className="op-pill">{t("ONBOARDING")}</span>
            <h2>{t("ob.step1")}</h2>
          </div>
          <p>
            <i />
            {t("Profile Details Active")} <span>/</span> {t("25% Complete")}
          </p>
        </div>
        <OnbProgress current={1} labels={["Profile", "Verification", "Availability", "Complete"]} />
      </section>
      <h1 className="op-title">{t("ob.profileTitle")}</h1>
      {(Object.keys(errors).length > 0 || loadError || (cats && options.length === 0)) && (
        <p className="op-alert" role="alert">
          <Icon name="alertTriangle" size={16} />
          {errors.form
            ? t(errors.form)
            : loadError
              ? `${t("Could not load the service categories.")} ${t(loadError)}`
              : cats && options.length === 0
                ? t("No service categories yet.")
                : t("Check the highlighted fields.")}
        </p>
      )}
      <section className="op-card">
        <h3 className="op-h">
          <span>
            <Icon name="tools" size={18} />
          </span>
          <div>
            {t("1. Professional Information")}
          </div>
        </h3>
        <div className="op-two">
          <Field label="Primary Service Category" error={errors.category}>
            <select value={f.category} onChange={(e) => set("category", e.target.value)}>
              <option value="">{cats ? t("Select a category") : t("Loading…")}</option>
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
              value={f.years}
              onChange={(e) => set("years", e.target.value)}
            />
          </Field>
        </div>
        <Field label="Full name" error={errors.name}>
          <input
            id="op-name"
            type="text"
            maxLength="160"
            value={f.name}
            onChange={(e) => set("name", e.target.value)}
          />
        </Field>
        <div className="op-two">
          <Field label="Date of Birth *" error={errors.dateOfBirth}>
            <input
              id="op-dob"
              type="date"
              required
              min={minDateOfBirth()}
              max={maxDateOfBirth()}
              value={f.dateOfBirth}
              onChange={(e) => set("dateOfBirth", e.target.value)}
            />
            <small>{t("Kept private and never shown to other users. Must be 18 or older.")}</small>
          </Field>
          <Field label="Gender *" error={errors.gender}>
            <select
              id="op-gender"
              required
              value={f.gender}
              onChange={(e) => set("gender", e.target.value)}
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
        <div className="op-two">
          <Field label="Professional title" error={errors.title}>
            <input type="text" maxLength="160" value={f.title} onChange={(e) => set("title", e.target.value)} />
          </Field>
          <Field label="Qualification summary" error={errors.summary}>
            <input type="text" maxLength="240" value={f.summary} onChange={(e) => set("summary", e.target.value)} />
          </Field>
        </div>
        <SkillPicker skills={skills} onChange={setSkills} suggestions={skillSuggestions(cats, f.category)} />
        {errors.skills && <p className="op-err">{t(errors.skills)}</p>}
        <Field label="Professional Bio" error={errors.bio}>
          <textarea rows="4" maxLength={MAX_BIO} value={f.bio} onChange={(e) => set("bio", e.target.value)} />
        </Field>
        <p className="op-count">
          <span>
            {f.bio.length} / {MAX_BIO} chars
          </span>
        </p>
        <p className="op-lab2">{t("ob.coverage")}</p>
        <div className="op-areas">
          {areas.map((a) => (
            <span key={a}>
              <i />
              {areaName(a)}
              <button
                type="button"
                aria-label={`Remove ${areaName(a)}`}
                onClick={() => setAreas(areas.filter((x) => x !== a))}
              >
                <Icon name="x" size={11} />
              </button>
            </span>
          ))}
          <select
            className="op-addarea"
            aria-label={t("ob.addSubcity")}
            value=""
            onChange={(e) => addArea(e.target.value)}
          >
            <option value="">+ {t("ob.addSubcity")}</option>
            {SUBCITIES.filter((s) => !areas.includes(s.id)).map((s) => (
              <option key={s.id} value={s.id}>
                {subCityLabel(s, lang)}
              </option>
            ))}
          </select>
        </div>
        {errors.areas && <p className="op-err">{t(errors.areas)}</p>}
      </section>
      <section className="op-card">
        <h3 className="op-h">
          <span>
            <Icon name="cash" size={18} />
          </span>
          <div>
            {t("2. Services & Indicative Rates")}
          </div>
        </h3>
        <p className="op-note">
          <Icon name="info" size={15} />
          <span>
            <b>{t("Note:")}</b>{" "}
            {t(
              "Indicative rates give customers a baseline. Final prices are set in your proposals.",
            )}
          </span>
        </p>
        <div className="op-rates">
          <div className="op-rate op-rate--h">
            <span>{t("SERVICE ITEM")}</span>
            <span>{t("INDICATIVE RATE (ETB)")}</span>
            <span>{t("RATE BASIS")}</span>
            <span>{t("ACTION")}</span>
          </div>
          {services.map((r) => (
            <div key={r.id} className="op-rate">
              <input
                value={r.item}
                placeholder={t("Service name")}
                onChange={(e) => setRow(r.id, "item", e.target.value)}
                aria-label={t("Service item")}
              />
              <span className="op-etb">
                <em>{t("ETB")}</em>
                <input
                  type="number"
                  min="0"
                  value={r.rate}
                  onChange={(e) => setRow(r.id, "rate", e.target.value)}
                  aria-label={t("Rate")}
                />
              </span>
              <select
                value={r.basis}
                onChange={(e) => setRow(r.id, "basis", e.target.value)}
                aria-label={t("Rate basis")}
              >
                {basisOptions.map((b) => (
                  <option key={b}>{b}</option>
                ))}
              </select>
              <button
                type="button"
                className="op-remove"
                onClick={() => setServices(services.filter((x) => x.id !== r.id))}
              >
                <Icon name="trash" size={13} />
                {t("Remove")}
              </button>
            </div>
          ))}
        </div>
        {errors.services && <p className="op-err">{t(errors.services)}</p>}
        <button type="button" className="op-add" onClick={addRow}>
          {t("+ Add Another Service")}
        </button>
      </section>
      <section className="op-card">
        <h3 className="op-h">
          <span>
            <Icon name="images" size={18} />
          </span>
          <div>
            {t("3. Portfolio")} <em>{t("Optional")}</em>
          </div>
        </h3>
        <Field label="Portfolio Summary">
          <textarea
            rows="4"
            maxLength={MAX_BIO}
            value={f.portfolio}
            onChange={(e) => set("portfolio", e.target.value)}
          />
        </Field>
      </section>
      <div className="op-actions">
        <Link to="/join" className="op-back">
          <Icon name="arrowLeft" size={14} />
          {t("common.back")}
        </Link>
        <button type="submit" className="op-next" disabled={saving || !cats}>
          {t("ob.saveContinue")}
          <Icon name="arrowRight" size={15} />
        </button>
        <p>
          <Link to="/provider">{t("Save & Exit")}</Link>
        </p>
      </div>
    </form>
  );
}
