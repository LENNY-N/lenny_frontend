import { useRef } from "react";
import Icon from "./Icon.jsx";
import { useT } from "../utils/language.js";
import { ID_TYPES, IMAGE_TYPES, checkFile, needsBack } from "../utils/identityEvidence.js";
// File size in KB or MB.
const kb = (n) => (n >= 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB");
// The identity part of verification: document type, front, back (not for a passport) and a selfie.
// "value" holds the chosen files and "onChange" gets the new value. "onError" gets a message to show.
export default function IdentityEvidence({ value, onChange, onError, disabled = false }) {
  const t = useT();
  const refs = { front: useRef(null), back: useRef(null), selfie: useRef(null) };
  // Takes the chosen file after checking it.
  const pick = (key) => (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file || disabled) return;
    const bad = checkFile(file, IMAGE_TYPES);
    if (bad) return onError(t(bad));
    onError("");
    onChange({ ...value, [key]: file });
  };
  // One upload box.
  const slot = (key, title, hint) => (
    <div className="cv-slot">
      <p className="cv-lab">{t(title)}</p>
      {value[key] ? (
        <div className="cv-file">
          <Icon name="fileText" size={20} />
          <div>
            <b>{value[key].name}</b>
            <small>{kb(value[key].size)}</small>
          </div>
          <button type="button" className="fjd-link rm-red" disabled={disabled} onClick={() => onChange({ ...value, [key]: null })}>
            {t("Remove")}
          </button>
        </div>
      ) : (
        <button type="button" className="cv-drop" disabled={disabled} onClick={() => refs[key].current.click()}>
          <Icon name="upload" size={20} />
          <b>{t("Choose a file")}</b>
          <small>{t(hint)}</small>
        </button>
      )}
      <input ref={refs[key]} type="file" accept="image/png,image/jpeg" disabled={disabled} hidden onChange={pick(key)} />
    </div>
  );
  return (
    <>
      <div className="cv-slot">
        <label className="cv-lab" htmlFor="id-type">
          {t("Document type")}
        </label>
        <select
          id="id-type"
          className="cv-select"
          value={value.type}
          disabled={disabled}
          onChange={(e) => onChange({ ...value, type: e.target.value, back: needsBack(e.target.value) ? value.back : null })}
        >
          {ID_TYPES.map((x) => (
            <option key={x} value={x}>
              {t(x)}
            </option>
          ))}
        </select>
      </div>
      {slot("front", "Front of the ID", "JPG or PNG (max 5 MB)")}
      {needsBack(value.type) && slot("back", "Back of the ID", "JPG or PNG (max 5 MB)")}
      {slot("selfie", "Selfie", "JPG or PNG (max 5 MB)")}
    </>
  );
}
