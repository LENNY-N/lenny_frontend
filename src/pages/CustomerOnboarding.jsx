import EmailBanner from "../components/EmailBanner.jsx";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import logo from "../assets/logo.png";
import Icon from "../components/Icon.jsx";
import Field from "../components/Field.jsx";
import { OnbFooter, OnbProgress } from "../components/OnboardingLayout.jsx";
import ThemeToggle from "../components/ThemeToggle.jsx";
import LanguageSwitch from "../components/LanguageSwitch.jsx";
import { SUBCITIES, subCityOption } from "../data/subcities.js";
import { useT, useLanguage } from "../utils/language.js";
import useAuth, { updateSessionName } from "../utils/auth.js";
import { toE164 } from "../utils/phone.js";
import DemographicsFields from "../components/DemographicsFields.jsx";
import { checkBirthDate, checkGender } from "../utils/demographics.js";
import { getDistricts, getCustomerProfile, saveCustomerProfile } from "../api/profiles.js";
// One-step onboarding for a new customer: name and area.
export default function CustomerOnboarding() {
  const navigate = useNavigate();
  const t = useT();
  const [lang] = useLanguage();
  const [account] = useAuth();
  const [districts, setDistricts] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [form, setForm] = useState({ name: "", phone: "", area: "", dob: "", gender: "" });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    let alive = true;
    getDistricts()
      .then((list) => alive && setDistricts(list))
      .catch((e) => alive && setLoadError(e.message));
    getCustomerProfile()
      .then(
        (p) =>
          alive &&
          setForm({
            name: p.fullName || "",
            phone: p.phone || "",
            area: p.serviceAreaId || "",
            dob: p.dateOfBirth || "",
            gender: p.gender || "",
          }),
      )
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  // Sub-city name in the chosen language.
  const districtLabel = (d) => {
    const known = SUBCITIES.find((s) => s.id === d.id);
    return known ? subCityOption(known, lang) : d.name;
  };
  // Saves the customer profile and goes to the home page.
  async function next(e) {
    e.preventDefault();
    const err = {};
    const name = form.name.trim();
    if (name.length < 2) err.name = "Enter your full name.";
    if (name.length > 160) err.name = "Use 160 characters or fewer.";
    const phone = toE164(form.phone);
    if (phone === null) err.phone = "Enter a valid phone number, like 91 234 5678.";
    if (!form.area) err.area = "Choose your sub-city.";
    const dobErr = checkBirthDate(form.dob);
    if (dobErr) err.dob = dobErr;
    const genderErr = checkGender(form.gender);
    if (genderErr) err.gender = genderErr;
    setErrors(err);
    if (Object.keys(err).length > 0) return;
    setSaving(true);
    try {
      await saveCustomerProfile({
        fullName: name,
        email: account.email,
        phone: phone || null,
        preferredLanguage: lang === "am" ? "AM" : "EN",
        serviceAreaId: form.area,
        dateOfBirth: form.dob,
        gender: form.gender,
      });
      updateSessionName(name);
      navigate("/home");
    } catch (ex) {
      setErrors({ form: ex.message });
    } finally {
      setSaving(false);
    }
  }
  return (
    <div className="ob ob--customer">
      <header className="ob-header">
        <div className="ob-header__inner">
          <Link to="/" className="ob-brand" aria-label="LENNY home">
            <img src={logo} alt="" width="32" height="32" />
            <b>{t("LENNY")}</b>
          </Link>
          <span style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <ThemeToggle />
            <LanguageSwitch />
            <Link to="/" className="ob-back">
              <Icon name="arrowLeft" size={14} />
              {t("Back to Home")}
            </Link>
          </span>
        </div>
      </header>
      <main className="ob-main">
        <div className="co">
          <EmailBanner />
          <section className="co-card co-intro">
            <small>{t("STEP 1 OF 2: CUSTOMER ONBOARDING")}</small>
            <h1>{t("co.welcome")}</h1>
            <OnbProgress current={1} labels={["Profile Setup", "Complete"]} />
          </section>
          <form className="co-card co-form" onSubmit={next} noValidate>
            <div className="co-grid">
              <Field label="Full Name *" error={errors.name}>
                <span className="co-input">
                  <Icon name="user" size={16} />
                  <input
                    value={form.name}
                    maxLength={160}
                    autoComplete="name"
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                  />
                </span>
                <small>{t("Your full name as it appears on your ID")}</small>
              </Field>
              <div className="pv-field">
                <span className="co-label">{t("Email Address")}</span>
                <span className="co-input co-input--ro">
                  <Icon name="mailOpen" size={16} />
                  <input value={account ? account.email : ""} readOnly aria-label={t("Email Address")} />
                </span>
                <small>{t("Email can't be changed here.")}</small>
              </div>
              <Field label="Phone Number (optional)" error={errors.phone}>
                <span className="co-input">
                  <Icon name="phone" size={16} />
                  <input
                    value={form.phone}
                    inputMode="tel"
                    placeholder="+251 91 234 5678"
                    autoComplete="tel"
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  />
                </span>
              </Field>
            </div>
            <DemographicsFields
              className="co-grid dm-row"
              dob={form.dob}
              gender={form.gender}
              onDob={(v) => setForm({ ...form, dob: v })}
              onGender={(v) => setForm({ ...form, gender: v })}
              errors={errors}
            />
            <Field label={t("co.subcity")} error={errors.area}>
              <span className="co-input">
                <Icon name="pin" size={16} />
                <select value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })}>
                  <option value="">{districts ? t("Select your sub-city") : t("Loading…")}</option>
                  {(districts || []).map((d) => (
                    <option key={d.id} value={d.id}>
                      {districtLabel(d)}
                    </option>
                  ))}
                </select>
              </span>
            </Field>
            {loadError && (
              <p className="co-error" role="alert">
                {t("Could not load the sub-cities.")} {t(loadError)}
              </p>
            )}
            <p className="co-privacy">
              <Icon name="lock" size={14} />
              <span>
                <b>{t("Privacy First:")}</b>{" "}
                {t(
                  "Shared only after a booking is confirmed.",
                )}
              </span>
            </p>
            <p className="co-privacy">
              <Icon name="shieldCheck" size={14} />
              <span>{t("co.review")}</span>
            </p>
            {errors.form && (
              <p className="co-error" role="alert">
                {t(errors.form)}
              </p>
            )}
            <div className="co-actions">
              <button type="submit" className="co-next" disabled={saving || !districts}>
                {t("common.continue")}
                <Icon name="arrowRight" size={15} />
              </button>
            </div>
          </form>
        </div>
      </main>
      <OnbFooter />
    </div>
  );
}
