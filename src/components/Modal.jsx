import { useEffect } from "react";
import Icon from "./Icon.jsx";
import { useT } from "../utils/language.js";
// Popup window. Pressing Escape or clicking outside closes it.
export default function Modal({ title, onClose, children, width = 480 }) {
  const t = useT();
  // Adds the Escape key listener and removes it when the popup closes.
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="pv-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="pv-modal" style={{ maxWidth: width }} role="dialog" aria-modal="true" aria-label={title}>
        <div className="pv-modal__head">
          <h2>{title}</h2>
          <button type="button" onClick={onClose} aria-label={t("Close")}>
            <Icon name="x" size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
