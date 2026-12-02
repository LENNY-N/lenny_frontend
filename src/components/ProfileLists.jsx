import { useEffect, useState } from "react";
import { useT } from "../utils/language.js";
import { fetchProtectedBlob } from "../api/client.js";
import { MAX_PHOTO_BYTES, PHOTO_TYPES } from "../api/photo.js";
import Icon from "./Icon.jsx";
// A provider can add up to 20 qualifications and 20 projects.
export const MAX_ENTRIES = 20;
// An empty qualification row. The random key lets React tell rows apart.
const blankQual = () => ({ key: Math.random(), title: "", issuer: "", year: "" });
// An empty project row.
const blankWork = () => ({ key: Math.random(), title: "", description: "", imageUrl: "", file: null });
// Backend data to form rows.
export const toQualEntries = (list) =>
  (list || []).map((q) => ({
    key: Math.random(),
    title: q.title || "",
    issuer: q.issuer || "",
    year: q.awardedYear ? String(q.awardedYear) : "",
  }));
// Backend data to form rows.
export const toWorkEntries = (list) =>
  (list || []).map((w) => ({
    key: Math.random(),
    title: w.title || "",
    description: w.description || "",
    imageUrl: w.imageUrl || "",
    file: null,
  }));
// Form rows to the backend format. Empty rows are removed and the year is made a number.
export const qualBody = (list) =>
  list
    .filter((q) => q.title.trim() || q.issuer.trim() || q.year)
    .map((q) => ({
      title: q.title.trim(),
      issuer: q.issuer.trim() || null,
      awardedYear: q.year === "" ? null : Number(q.year),
    }));
// Form rows to the backend format. Empty rows are removed.
export const workBody = (list) =>
  list
    .filter((w) => w.title.trim() || w.description.trim() || w.imageUrl.trim() || w.file)
    .map((w) => ({
      title: w.title.trim(),
      description: w.description.trim(),
      imageUrl: w.imageUrl.trim() || null,
    }));
// Checks the rows and gives an error message, or an empty text if all is fine.
export function checkQualifications(list) {
  for (const q of list) {
    if (!q.title.trim() || q.title.trim().length > 160)
      return "Enter a title (max 160 characters).";
    if (q.issuer.trim().length > 160) return "Issuer: max 160 characters.";
    if (q.year !== "" && !(Number.isInteger(Number(q.year)) && Number(q.year) >= 1900 && Number(q.year) <= 9999))
      return "Enter a year between 1900 and 9999.";
  }
  return "";
}
// Same check for the projects (a title is needed).
export function checkWork(list) {
  for (const w of list) {
    if (!w.title.trim() || w.title.trim().length > 160) return "Enter a title (max 160 characters).";
    if (!w.description.trim() || w.description.trim().length > 2e3)
      return "Enter a description (max 2000 characters).";
    if (w.imageUrl.trim().length > 2048) return "The image link is too long.";
    if (w.file && !PHOTO_TYPES.includes(w.file.type)) return "Use a JPG or PNG photo.";
    if (w.file && w.file.size > MAX_PHOTO_BYTES) return "Photo is larger than 10 MB.";
  }
  return "";
}
// Common box for both lists: add a row, change a row, remove a row.
function Shell({ title, hint, items, onChange, blank, addLabel, render }) {
  const t = useT();
  const update = (key, k, v) => onChange(items.map((x) => (x.key === key ? { ...x, [k]: v } : x)));
  return (
    <fieldset className="pl">
      <legend>{t(title)}</legend>
      <p className="pl-hint">{t(hint)}</p>
      {items.map((x) => (
        <div key={x.key} className="pl-row">
          <div className="pl-fields">{render(x, (k, v) => update(x.key, k, v))}</div>
          <button
            type="button"
            className="pl-remove"
            aria-label={t("Remove")}
            onClick={() => onChange(items.filter((y) => y.key !== x.key))}
          >
            <Icon name="x" size={14} />
          </button>
        </div>
      ))}
      {items.length < MAX_ENTRIES && (
        <button type="button" className="pl-add" onClick={() => onChange([...items, blank()])}>
          + {t(addLabel)}
        </button>
      )}
    </fieldset>
  );
}
// Form rows for title, school or company, and year.
export function QualificationsEditor({ items, onChange }) {
  const t = useT();
  return (
    <Shell
      title="Qualifications"
      hint="Certificates, licences or training that customers can see on your public profile."
      items={items}
      onChange={onChange}
      blank={blankQual}
      addLabel="Add a qualification"
      render={(x, set) => (
        <>
          <input
            type="text"
            maxLength="160"
            aria-label={t("Title")}
            placeholder={t("Title")}
            value={x.title}
            onChange={(e) => set("title", e.target.value)}
          />
          <input
            type="text"
            maxLength="160"
            aria-label={t("Issued by")}
            placeholder={`${t("Issued by")} (${t("Optional")})`}
            value={x.issuer}
            onChange={(e) => set("issuer", e.target.value)}
          />
          <input
            type="number"
            min="1900"
            max="9999"
            aria-label={t("Year")}
            placeholder={`${t("Year")} (${t("Optional")})`}
            value={x.year}
            onChange={(e) => set("year", e.target.value)}
          />
        </>
      )}
    />
  );
}
// Small picture for a project. A photo uploaded to LENNY needs the token to load, a normal https link does not.
function Thumb({ url, file }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    let alive = true;
    let made = "";
    if (file) {
      made = URL.createObjectURL(file);
      setSrc(made);
    } else if (url && url.startsWith("/")) {
      fetchProtectedBlob(url)
        .then((b) => {
          made = URL.createObjectURL(b);
          if (alive) setSrc(made);
          else URL.revokeObjectURL(made);
        })
        .catch(() => {});
    } else setSrc(url || "");
    return () => {
      alive = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [url, file]);
  return src ? <img className="pl-thumb" src={src} alt="" /> : null;
}
// Photo part of a project row: a picture with a Remove button, or a button to choose a JPG or PNG.
function WorkPhoto({ row, set }) {
  const t = useT();
  const has = row.file || row.imageUrl;
  return (
    <div className="pl-photo">
      {has ? (
        <>
          <Thumb url={row.imageUrl} file={row.file} />
          <button
            type="button"
            className="pl-photo__remove"
            onClick={() => (row.file ? set("file", null) : set("imageUrl", ""))}
          >
            {t("Remove photo")}
          </button>
        </>
      ) : (
        <label className="pl-photo__add">
          <Icon name="images" size={16} />
          {t("Add a photo")} ({t("Optional")})
          <input type="file" accept="image/jpeg,image/png" onChange={(e) => set("file", e.target.files[0] || null)} />
        </label>
      )}
    </div>
  );
}
// Form rows for the project title and description.
export function WorkEditor({ items, onChange }) {
  const t = useT();
  return (
    <Shell
      title="Previous work"
      hint="Past projects you want customers to see on your public profile."
      items={items}
      onChange={onChange}
      blank={blankWork}
      addLabel="Add a project"
      render={(x, set) => (
        <>
          <input
            type="text"
            maxLength="160"
            aria-label={t("Title")}
            placeholder={t("Title")}
            value={x.title}
            onChange={(e) => set("title", e.target.value)}
          />
          <textarea
            rows="3"
            maxLength="2000"
            aria-label={t("Description")}
            placeholder={t("Description")}
            value={x.description}
            onChange={(e) => set("description", e.target.value)}
          />
          <WorkPhoto row={x} set={set} />
        </>
      )}
    />
  );
}
