import Field from "./Field.jsx";
import { useT } from "../utils/language.js";
import { GENDERS, GENDER_OPTIONS, today } from "../utils/demographics.js";

// Date of birth and gender, shown side by side. The parent keeps the values and the error text.
export default function DemographicsFields({ dob, gender, onDob, onGender, errors = {}, className = "dm-row" }) {
  const t = useT();
  // A value saved earlier that is no longer offered stays selectable so it is not wiped.
  const saved = GENDERS.find((g) => g.value === gender && !GENDER_OPTIONS.includes(g));
  const options = saved ? [...GENDER_OPTIONS, saved] : GENDER_OPTIONS;
  return (
    <div className={className}>
      <Field label="Date of birth *" error={errors.dob}>
        <input
          type="date"
         
          value={dob}
          min="1900-01-01"
          max={today()}
          autoComplete="bday"
          onChange={(e) => onDob(e.target.value)}
        />
      </Field>
      <Field label="Gender *" error={errors.gender}>
        <select className="dm-gender" value={gender} onChange={(e) => onGender(e.target.value)}>
          <option value="">{t("Select")}</option>
          {options.map((g) => (
            <option key={g.value} value={g.value}>
              {t(g.label)}
            </option>
          ))}
        </select>
      </Field>
    </div>
  );
}
