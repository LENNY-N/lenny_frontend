import { useId } from "react";
import { useT } from "../utils/language.js";
import { backPolicy, DOCUMENTS, fileProblem, IDENTITY_MIME_TYPES, SUPPORT_MIME_TYPES } from "../utils/kyc.js";

export function KycFileField({ label, value, onChange, onError, supportsPdf = false, optional = false }) {
  const t = useT();
  const id = useId();
  return (
    <div className="kyc-file">
      <label htmlFor={id}>{t(label)} {optional && <small>({t("Optional")})</small>}</label>
      <input
        id={id}
        type="file"
        accept={(supportsPdf ? SUPPORT_MIME_TYPES : IDENTITY_MIME_TYPES).join(",")}
        aria-describedby={id + "-hint"}
        onChange={(event) => {
          const file = event.target.files[0];
          event.target.value = "";
          if (!file) return;
          const problem = fileProblem(file, supportsPdf);
          onError(problem);
          if (!problem) onChange(file);
        }}
      />
      <small id={id + "-hint"}>{t(supportsPdf ? "PDF, JPG or PNG (max 5 MiB)" : "JPG or PNG (max 5 MiB)")}</small>
      {value && (
        <div className="kyc-file-selection">
          <span>{value.name}</span>
          <button type="button" className="fjd-link rm-red" onClick={() => onChange(null)}>{t("Remove")}</button>
        </div>
      )}
    </div>
  );
}

export default function KycIdentityFields({ value, onChange, onError }) {
  const t = useT();
  const id = useId();
  const policy = backPolicy(value.type);
  const set = (key) => (file) => onChange({ ...value, [key]: file });
  return (
    <div className="kyc-fields">
      <label htmlFor={id}>{t("Identity document type")}</label>
      <select id={id} value={value.type} onChange={(event) => {
        onError("");
        onChange({ ...value, type: event.target.value, front: null, back: null });
      }}>
        <option value="">{t("Select an identity document type.")}</option>
        {DOCUMENTS.map(({ type }) => <option key={type} value={type}>{t(type)}</option>)}
      </select>
      <KycFileField label="Identity front" value={value.front} onChange={set("front")} onError={onError} />
      {policy && policy !== "single-sided" && (
        <KycFileField
          label="Identity back"
          value={value.back}
          onChange={set("back")}
          onError={onError}
        />
      )}
      <KycFileField label="Selfie" value={value.selfie} onChange={set("selfie")} onError={onError} />
    </div>
  );
}
