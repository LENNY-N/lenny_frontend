import { useT } from "../utils/language.js";
// A label, an input and the error text under it.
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
