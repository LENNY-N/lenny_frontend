import { useEffect, useRef, useState } from "react";
import { useT } from "../utils/language.js";
import { listAdminCategories, createCategory, updateCategory } from "../api/admin.js";
import { requestError } from "../utils/requestErrors.js";
import { Status } from "../components/ManagementShared.jsx";

const EMPTY = { nameEn: "", nameAm: "", description: "" };
const namesValid = category => category.nameEn.trim().length >= 2 && category.nameAm.trim().length >= 2;
const payload = category => ({
  nameEn: category.nameEn.trim(),
  nameAm: category.nameAm.trim(),
  description: category.description.trim() || null,
  active: true,
});

function CategoryFields({ prefix, value, onChange, disabled }) {
  const t = useT();
  return <div className="au-category-fields">
    <div className="admin-field">
      <label htmlFor={prefix + "-en"}>{t("Name (English)")}</label>
      <input id={prefix + "-en"} required minLength={2} maxLength={120} value={value.nameEn}
        disabled={disabled} onChange={event => onChange({ ...value, nameEn: event.target.value })} />
    </div>
    <div className="admin-field">
      <label htmlFor={prefix + "-am"}>{t("Name (Amharic)")}</label>
      <input id={prefix + "-am"} required minLength={2} maxLength={120} value={value.nameAm}
        disabled={disabled} onChange={event => onChange({ ...value, nameAm: event.target.value })} />
    </div>
    <div className="admin-field">
      <label htmlFor={prefix + "-description"}>{t("Description")} ({t("Optional")})</label>
      <textarea id={prefix + "-description"} maxLength={1000} value={value.description}
        disabled={disabled} onChange={event => onChange({ ...value, description: event.target.value })} />
    </div>
  </div>;
}

export default function AdminSettings() {
  const t = useT();
  const [categories, setCategories] = useState(null);
  const [kind, setKind] = useState("category");
  const [parentId, setParentId] = useState("");
  const [form, setForm] = useState(EMPTY);
  const [children, setChildren] = useState([]);
  const [edit, setEdit] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const formRef = useRef(null);
  const nextChild = useRef(0);

  async function load() {
    try {
      setCategories(await listAdminCategories());
    } catch (exception) {
      setError(requestError(exception, t));
    }
  }
  useEffect(() => { load(); }, []);

  async function mutate(action, success) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await action();
      setNotice(t(success));
      await load();
    } catch (exception) {
      setError(requestError(exception, t));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  function add(event) {
    event.preventDefault();
    if (!namesValid(form) || (kind === "category" && children.some(child => !namesValid(child)))) {
      setError(t("Enter the name in English and Amharic."));
      return;
    }
    if (kind === "subcategory" && !categories?.some(category => category.id === parentId)) {
      setError(t("Choose a parent category."));
      return;
    }
    mutate(async () => {
      await createCategory({
        ...payload(form),
        parentId: kind === "subcategory" ? parentId : null,
        subcategories: kind === "category" ? children.map(payload) : [],
      });
      setForm(EMPTY);
      setChildren([]);
    }, kind === "subcategory" ? "Subcategory added." : "Category added.");
  }

  function startSubcategory(category) {
    setKind("subcategory");
    setParentId(category.id);
    setError("");
    setNotice("");
    formRef.current?.scrollIntoView({ block: "start" });
    document.getElementById("new-category-en")?.focus();
  }

  function saveEdit(event) {
    event.preventDefault();
    if (!namesValid(edit)) {
      setError(t("Enter the name in English and Amharic."));
      return;
    }
    mutate(async () => {
      await updateCategory(edit.id, {
        nameEn: edit.nameEn.trim(), nameAm: edit.nameAm.trim(), description: edit.description.trim(),
      });
      setEdit(null);
    }, "Category updated.");
  }

  function row(category, isChild) {
    return <li key={category.id} className={isChild ? "au-subcategory" : "au-root-category"}>
      {edit?.id === category.id ? <form onSubmit={saveEdit}>
        <CategoryFields prefix="edit-category" value={edit} onChange={setEdit} disabled={busy} />
        <div className="mg-actions">
          <button type="submit" className="au-primary" disabled={busy}>{t(busy ? "Saving…" : "Save")}</button>
          <button type="button" disabled={busy} onClick={() => setEdit(null)}>{t("Cancel")}</button>
        </div>
      </form> : <div className="au-category-row">
        <div><strong>{category.name.en}</strong><span lang="am">{category.name.am}</span>
          <small>{t(category.active ? "Active" : "Inactive")}</small></div>
        <div className="mg-actions">
          {!isChild && <button type="button" disabled={busy} onClick={() => startSubcategory(category)}>{t("Add subcategory")}</button>}
          <button type="button" disabled={busy} onClick={() => {
            setEdit({ id: category.id, nameEn: category.name.en, nameAm: category.name.am, description: category.description || "" });
            setError(""); setNotice("");
          }}>{t("Edit")}</button>
          <button type="button" disabled={busy} onClick={() => mutate(
            () => updateCategory(category.id, { active: !category.active }), "Category updated.",
          )}>{t(category.active ? "Deactivate" : "Activate")}</button>
        </div>
      </div>}
      {!isChild && <ul className="au-subcategories" aria-label={t("Subcategories")}>
        {category.subcategories.map(child => row(child, true))}
        {category.subcategories.length === 0 && <li className="au-not-provided">{t("No subcategories yet.")}</li>}
      </ul>}
    </li>;
  }

  return <div className="admin-page">
    <Status error={error} notice={notice} />
    {error && <button type="button" disabled={busy} onClick={() => { setError(""); load(); }}>{t("Refresh")}</button>}
    <form ref={formRef} className="admin-card au-category-form" onSubmit={add}>
      <h2>{t("Add a service category")}</h2>
      <div className="admin-field">
        <label htmlFor="category-kind">{t("Add")}</label>
        <select id="category-kind" disabled={busy} value={kind} onChange={event => { setKind(event.target.value); setError(""); }}>
          <option value="category">{t("Category")}</option>
          <option value="subcategory">{t("Subcategory")}</option>
        </select>
      </div>
      {kind === "subcategory" && <div className="admin-field">
        <label htmlFor="category-parent">{t("Parent category")}</label>
        <select id="category-parent" required disabled={busy} value={parentId} onChange={event => setParentId(event.target.value)}>
          <option value="">{t("Choose a parent category.")}</option>
          {(categories || []).map(category => <option key={category.id} value={category.id}>
            {category.name.en} · {category.name.am}{category.active ? "" : " (" + t("Inactive") + ")"}
          </option>)}
        </select>
      </div>}
      <CategoryFields prefix="new-category" value={form} onChange={setForm} disabled={busy} />
      {kind === "category" && <fieldset className="au-category-children" disabled={busy}>
        <legend>{t("Subcategories")} ({t("Optional")})</legend>
        {children.map((child, index) => <fieldset key={child.key} className="au-category-child">
          <legend>{t("Subcategory")} {index + 1}</legend>
          <CategoryFields prefix={"child-" + child.key} value={child} onChange={value => setChildren(items => items.map(item => item.key === child.key ? value : item))} disabled={busy} />
          <button type="button" onClick={() => setChildren(items => items.filter(item => item.key !== child.key))}>{t("Remove subcategory")}</button>
        </fieldset>)}
        <button type="button" disabled={busy || children.length >= 50} onClick={() => setChildren(items => [...items, { ...EMPTY, key: nextChild.current++ }])}>{t("Add subcategory")}</button>
      </fieldset>}
      <button type="submit" className="au-primary" disabled={busy || categories === null}>
        {t(busy ? "Saving…" : kind === "subcategory" ? "Add subcategory" : "Add category")}
      </button>
    </form>
    <h2>{t("Service categories")}</h2>
    {categories === null && !error && <p role="status">{t("Loading…")}</p>}
    {categories?.length === 0 && <p>{t("No categories yet. Add the first one above.")}</p>}
    <ul className="admin-cats au-category-catalog">{(categories || []).map(category => row(category, false))}</ul>
  </div>;
}
