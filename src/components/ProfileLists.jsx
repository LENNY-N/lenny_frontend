import { useT } from "../utils/language.js";
import Icon from "./Icon.jsx";
export const MAX_ENTRIES = 20;
const blankQual = () => ({ key: Math.random(), title: "", issuer: "", year: "" });
const blankWork = () => ({ key: Math.random(), title: "", description: "", imageUrl: "" });
export const toQualEntries = (list) =>
  (list || []).map((q) => ({
    key: Math.random(),
    title: q.title || "",
    issuer: q.issuer || "",
    year: q.awardedYear ? String(q.awardedYear) : "",
  }));
export const toWorkEntries = (list) =>
  (list || []).map((w) => ({
    key: Math.random(),
    title: w.title || "",
    description: w.description || "",
    imageUrl: w.imageUrl || "",
  }));
export const qualBody = (list) =>
  list
    .filter((q) => q.title.trim() || q.issuer.trim() || q.year)
    .map((q) => ({
      title: q.title.trim(),
      issuer: q.issuer.trim() || null,
      awardedYear: q.year === "" ? null : Number(q.year),
    }));
export const workBody = (list) =>
  list
    .filter((w) => w.title.trim() || w.description.trim() || w.imageUrl.trim())
    .map((w) => ({
      title: w.title.trim(),
      description: w.description.trim(),
      imageUrl: w.imageUrl.trim() || null,
    }));
export function checkQualifications(list) {
  for (const q of list) {
    if (!q.title.trim() || q.title.trim().length > 160)
      return "Each qualification needs a title of up to 160 characters.";
    if (q.issuer.trim().length > 160) return "The issuer must be 160 characters or fewer.";
    if (q.year !== "" && !(Number.isInteger(Number(q.year)) && Number(q.year) >= 1900 && Number(q.year) <= 9999))
      return "Enter a year between 1900 and 9999.";
  }
  return "";
}
export function checkWork(list) {
  for (const w of list) {
    if (!w.title.trim() || w.title.trim().length > 160) return "Each project needs a title of up to 160 characters.";
    if (!w.description.trim() || w.description.trim().length > 2e3)
      return "Each project needs a description of up to 2000 characters.";
    if (w.imageUrl.trim().length > 2048) return "The image link is too long.";
  }
  return "";
}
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
          <input
            type="url"
            maxLength="2048"
            aria-label={t("Image link")}
            placeholder={`${t("Image link")} (${t("Optional")})`}
            value={x.imageUrl}
            onChange={(e) => set("imageUrl", e.target.value)}
          />
        </>
      )}
    />
  );
}
