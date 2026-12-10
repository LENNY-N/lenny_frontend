import { useRef, useState } from "react";
import { useT } from "../utils/language.js";
import { SUPPORTING_TYPES, supportingFileProblem, supportingLimit, supportingTypeLabel } from "../utils/providerEvidence.js";
import Icon from "./Icon.jsx";

const fileSize = (bytes) => bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;

export default function SupportingEvidenceUpload({ value, onChange, identityType, onError, disabled }) {
  const t = useT();
  const input = useRef(null);
  const nextId = useRef(0);
  const [type, setType] = useState("CERTIFICATE");
  const limit = supportingLimit(identityType);
  function pick(event) {
    const files = Array.from(event.target.files || []);
    event.target.value = "";
    if (!files.length || disabled) return;
    if (value.length + files.length > limit) return onError("Too many supporting documents. Remove a file before submitting.");
    for (const file of files) {
      const problem = supportingFileProblem(file);
      if (problem) return onError(problem);
    }
    onError("");
    onChange([...value, ...files.map((file) => ({ file, type, identifier: `supporting-${++nextId.current}` }))]);
  }
  return <section className="ov-card">
    <h3 className="ov-h">{t("Supporting documents")} <small>{t("Optional")}</small></h3>
    <p>{t("Add a CV, certificates, qualifications or references. Portfolio projects are managed separately.")}</p>
    <label className="cv-lab" htmlFor="supporting-document-type">{t("Document type")}</label>
    <select className="cv-select" id="supporting-document-type" value={type} onChange={(event) => setType(event.target.value)} disabled={disabled}>
      {SUPPORTING_TYPES.map((kind) => <option key={kind} value={kind}>{t(supportingTypeLabel(kind))}</option>)}
    </select>
    <button type="button" className="ov-drop" onClick={() => input.current.click()} disabled={disabled || value.length >= limit}>
      <Icon name="upload" size={22} /><b>{t("Add supporting documents")}</b><small>{t("PDF, JPG or PNG (max 5 MB)")}</small>
    </button>
    <input ref={input} type="file" aria-label={t("Supporting document files")} accept="application/pdf,image/png,image/jpeg" multiple hidden onChange={pick} disabled={disabled} />
    <p aria-live="polite">{value.length} / {limit} {t("Supporting documents")}</p>
    {value.map((item) => <div className="ov-file" key={item.identifier}>
      <span className="ov-file__ic"><Icon name="fileText" size={22} /></span>
      <div className="ov-file__body"><b>{item.file.name}</b><small>{t(supportingTypeLabel(item.type))} · {fileSize(item.file.size)}</small></div>
      <button type="button" className="ov-btn ov-btn--red" aria-label={`${t("Remove")} ${item.file.name}`} onClick={() => onChange(value.filter((document) => document.identifier !== item.identifier))} disabled={disabled}>{t("Remove")}</button>
    </div>)}
  </section>;
}
