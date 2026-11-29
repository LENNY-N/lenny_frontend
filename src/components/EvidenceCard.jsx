import { useEffect, useState } from "react";
import { fetchProtectedBlob } from "../api/client.js";
import { useT } from "../utils/language.js";
import { when } from "../utils/jobText.js";
const kb = (n) => (n >= 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB");
const label = (s) =>
  String(s || "")
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/^./, (c) => c.toUpperCase());
export default function EvidenceCard({ ev, lang, title }) {
  const t = useT();
  const [url, setUrl] = useState("");
  const [failed, setFailed] = useState(false);
  const isImage = /^image\//.test(ev.contentType || "");
  const isPdf = ev.contentType === "application/pdf";
  const caption = title ? t(title) : label(ev.type);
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
          <a href={url} target="_blank" rel="noopener noreferrer" title={t("Open full size")}>
            <img src={url} alt={caption} />
          </a>
        )}
        {url && isPdf && <iframe src={url} title={caption} />}
        {url && !isImage && !isPdf && (
          <a className="fjd-btn" href={url} download={ev.originalFilename}>
            {t("Download file")}
          </a>
        )}
      </div>
      <figcaption>
        <b>{caption}</b>
        <span>{ev.originalFilename}</span>
        <small>
          {kb(ev.sizeBytes || 0)} · {when(ev.uploadedAt, lang, true)}
        </small>
      </figcaption>
    </figure>
  );
}
