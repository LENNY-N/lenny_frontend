import { useEffect, useState } from "react";
import { fetchProtectedBlob } from "../api/client.js";
import { useT } from "../utils/language.js";
import { when } from "../utils/jobText.js";
import { Viewer } from "./FileViewer.jsx";
// File size in KB or MB.
const kb = (n) => (n >= 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB");
// Makes the document type readable.
const label = (s) =>
  String(s || "")
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/^./, (c) => c.toUpperCase());
// Shows one uploaded document to the admin. Images and PDFs open inside the page.
export default function EvidenceCard({ ev, lang }) {
  const t = useT();
  const [url, setUrl] = useState("");
  const [failed, setFailed] = useState(false);
  const [big, setBig] = useState(false);
  const isImage = /^image\//.test(ev.contentType || "");
  const isPdf = ev.contentType === "application/pdf";
  useEffect(() => {
    let alive = true;
    let made = "";
    setUrl("");
    setFailed(false);
    fetchProtectedBlob(ev.downloadPath)
      .then((b) => {
        if (!alive) return;
        made = URL.createObjectURL(b);
        setUrl(made);
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [ev.downloadPath]);
  return (
    <figure className="ev">
      <div className="ev-view">
        {failed && <p className="ev-note">{t("Could not load this file.")}</p>}
        {!failed && !url && <p className="ev-note">{t("Loading…")}</p>}
        {url && isImage && (
          <button type="button" className="ev-open" title={t("Open full size")} onClick={() => setBig(true)}>
            <img src={url} alt={label(ev.type)} />
          </button>
        )}
        {url && isPdf && <iframe src={url} title={label(ev.type)} />}
        {url && !isImage && !isPdf && (
          <a className="fjd-btn" href={url} download={ev.originalFilename}>
            {t("Download file")}
          </a>
        )}
      </div>
      {big && <Viewer url={url} type={ev.contentType} name={label(ev.type)} onClose={() => setBig(false)} />}
      <figcaption>
        <b>{label(ev.type)}</b>
        <span>{ev.originalFilename}</span>
        <small>
          {kb(ev.sizeBytes || 0)} · {when(ev.uploadedAt, lang, true)}
        </small>
      </figcaption>
    </figure>
  );
}
