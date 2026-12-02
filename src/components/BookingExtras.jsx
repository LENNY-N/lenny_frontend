import { useT, useLanguage } from "../utils/language.js";
import { when } from "../utils/jobText.js";
import Icon from "./Icon.jsx";
// List of the dates of a weekly booking. Not shown for a single session.
export function Sessions({ booking }) {
  const t = useT();
  const [lang] = useLanguage();
  const list = booking.sessions || [];
  if (list.length < 2) return null;
  return (
    <div className="bx-sessions">
      <p className="bx-sessions__title">
        {list.length} {t("weekly sessions")}
      </p>
      <ol>
        {list.map((s, i) => (
          <li key={i}>
            {when(s.scheduledStart, lang, true)} – {when(s.scheduledEnd, lang, true)}
          </li>
        ))}
      </ol>
    </div>
  );
}
// Shows the job location: a map preview and an Open location link.
export function MapCard({ url, address, area }) {
  const t = useT();
  const ok = !!url && /^https:\/\//i.test(url);
  const q = address ? [address, area, "Addis Ababa, Ethiopia"].filter(Boolean).join(", ") : "";
  if (!ok && !q) return null;
  let host = "";
  try {
    host = new URL(url).hostname.replace(/^www\./, "");
  } catch {
    host = "";
  }
  return (
    <div className="bx-mapcard">
      {q && (
        <iframe
          className="bx-mapcard__frame"
          title={t("Map")}
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          src={`https://www.google.com/maps?q=${encodeURIComponent(q)}&output=embed`}
        />
      )}
      {ok && (
        <a className="bx-mapcard__link" href={url} target="_blank" rel="noopener noreferrer">
          <Icon name="pin" size={20} />
          <span>
            <b>{t("Open location")}</b>
            <small>{host}</small>
          </span>
        </a>
      )}
    </div>
  );
}
// Small label "Weekly x4" for weekly jobs.
export function WeeklyBadge({ count }) {
  const t = useT();
  if (!(count > 1)) return null;
  return (
    <p className="bx-weekly">
      {count} {t("weekly sessions")} · {t("The price covers every session.")}
    </p>
  );
}
