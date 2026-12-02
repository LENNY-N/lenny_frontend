import { useEffect, useState } from "react";
import { fetchProtectedBlob } from "../api/client.js";
import { useT } from "../utils/language.js";
// Shows a file over the page with a Back button. Esc or a click outside also closes it.
export function Viewer({ url, type, name, onClose }) {
  const t = useT();
  useEffect(() => {
    const key = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);
  const image = /^image\//.test(type || "");
  const pdf = type === "application/pdf";
  return (
    <div className="fv" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="fv-bar" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="fv-back" onClick={onClose} autoFocus>
          ← {t("Back")}
        </button>
      </div>
      <div className="fv-body">
        {image && <img src={url} alt={name || ""} onClick={(e) => e.stopPropagation()} />}
        {pdf && <iframe src={url} title={name || ""} />}
        {!image && !pdf && (
          <a className="fv-download" href={url} download={name} onClick={(e) => e.stopPropagation()}>
            {t("Download file")}
          </a>
        )}
      </div>
    </div>
  );
}
// Opens a protected file in the viewer. Returns the element to render and the function that opens a file.
export default function useFileViewer() {
  const [file, setFile] = useState(null);
  const close = () => {
    setFile((f) => {
      if (f) URL.revokeObjectURL(f.url);
      return null;
    });
  };
  async function open(path, name) {
    const b = await fetchProtectedBlob(path);
    setFile({ url: URL.createObjectURL(b), type: b.type, name });
  }
  return [file && <Viewer url={file.url} type={file.type} name={file.name} onClose={close} />, open];
}
