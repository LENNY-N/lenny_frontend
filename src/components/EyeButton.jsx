import Icon from "./Icon.jsx";
import { useT } from "../utils/language.js";
// Show or hide button for a password field.
export default function EyeButton({ shown, onToggle }) {
  const t = useT();
  return (
    <button type="button" className="ax-eye" aria-label={shown ? t("Hide password") : t("Show password")} onClick={onToggle}>
      <Icon name={shown ? "eyeOff" : "eye"} size={18} />
    </button>
  );
}
