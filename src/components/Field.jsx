import { useT } from "../utils/language.js";
export default function Field({ label, error, children }) {
  const t = useT();
  return (
    <label className="pv-field">
      <span>{t(label)}</span>
      {children}
      {error && <em>{t(error)}</em>}
    </label>
  );
}
