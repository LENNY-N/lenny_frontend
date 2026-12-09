import { useCallback, useEffect, useState } from "react";
import { useT } from "../utils/language.js";
import { listAdminCategories, createCategory, updateCategory } from "../api/admin.js";
import { requestError } from "../utils/requestErrors.js";
// Empty form for a new category.
const EMPTY = { nameEn: "", nameAm: "", parentId: "", description: "" };
// Admin page to manage the service categories and subcategories.
export default function AdminSettings() {
  const t = useT();
  const [cats, setCats] = useState(null);
  const [f, setF] = useState(EMPTY);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [edit, setEdit] = useState(null);
  const load = useCallback(
    () =>
      listAdminCategories()
        .then(setCats)
        .catch((e) => {
          setCats([]);
          setError(requestError(e, t));
        }),
    [],
  );
  useEffect(() => {
    load();
  }, [load]);
  // Creates a category (or a subcategory when a parent is chosen). English and Amharic names are needed.
  async function add(e) {
    e.preventDefault();
    if (f.nameEn.trim().length < 2 || f.nameAm.trim().length < 2) {
      setError(t("Enter the name in English and Amharic."));
      return;
    }
    setBusy(true);
    setError("");
    try {
      await createCategory({
        nameEn: f.nameEn.trim(),
        nameAm: f.nameAm.trim(),
        active: true,
        parentId: f.parentId || null,
        description: f.description.trim() || null,
      });
      setF(EMPTY);
      setNotice(t("Category added."));
      load();
    } catch (ex) {
      setError(requestError(ex, t));
    } finally {
      setBusy(false);
    }
  }
  // Turns a category on or off.
  async function toggle(c) {
    setError("");
    try {
      await updateCategory(c.id, { active: !c.active });
      load();
    } catch (ex) {
      setError(requestError(ex, t));
    }
  }
  // Saves the new names and description.
  async function saveEdit(e) {
    e.preventDefault();
    if (edit.nameEn.trim().length < 2 || edit.nameAm.trim().length < 2) {
      setError(t("Enter the name in English and Amharic."));
      return;
    }
    setBusy(true);
    setError("");
    try {
      await updateCategory(edit.id, {
        nameEn: edit.nameEn.trim(),
        nameAm: edit.nameAm.trim(),
        description: edit.description.trim(),
      });
      setEdit(null);
      setNotice(t("Category updated."));
      load();
    } catch (ex) {
      setError(requestError(ex, t));
    } finally {
      setBusy(false);
    }
  }
  // One category row. Subcategories are drawn inside it with more indent.
  const row = (c, depth) =>
    edit && edit.id === c.id ? (
      <li key={c.id} style={{ marginLeft: depth * 20 }} className="admin-cats__edit">
        <form onSubmit={saveEdit} noValidate>
          <div className="admin-field">
            <label htmlFor="ce-en">{t("Name (English)")}</label>
            <input
              id="ce-en"
              maxLength="120"
              value={edit.nameEn}
              onChange={(e) => setEdit({ ...edit, nameEn: e.target.value })}
            />
          </div>
          <div className="admin-field">
            <label htmlFor="ce-am">{t("Name (Amharic)")}</label>
            <input
              id="ce-am"
              maxLength="120"
              value={edit.nameAm}
              onChange={(e) => setEdit({ ...edit, nameAm: e.target.value })}
            />
          </div>
          <div className="admin-field">
            <label htmlFor="ce-desc">
              {t("Description")} ({t("Optional")})
            </label>
            <input
              id="ce-desc"
              maxLength="1000"
              value={edit.description}
              onChange={(e) => setEdit({ ...edit, description: e.target.value })}
            />
          </div>
          <div className="admin-cats__btns">
            <button type="submit" className="fjd-btn" disabled={busy}>
              {t("Save")}
            </button>
            <button type="button" className="fjd-btn admin-cats__cancel" onClick={() => setEdit(null)}>
              {t("Cancel")}
            </button>
          </div>
        </form>
      </li>
    ) : (
      <li key={c.id} style={{ marginLeft: depth * 20 }}>
        <b>{c.name.en}</b> · {c.name.am} · {c.active ? t("Active") : t("Inactive")}{" "}
        <button
          type="button"
          className="fjd-link admin-cats__edit-btn"
          onClick={() => {
            setError("");
            setNotice("");
            setEdit({ id: c.id, nameEn: c.name.en || "", nameAm: c.name.am || "", description: c.description || "" });
          }}
        >
          {t("Edit")}
        </button>
        <button type="button" className="fjd-link" onClick={() => toggle(c)}>
          {c.active ? t("Deactivate") : t("Activate")}
        </button>
      </li>
    );
  return (
    <div className="admin-page">
      <h2 className="admin-title">{t("Add a service category")}</h2>
      {error && (
        <p className="pj-error" role="alert">
          {error}
        </p>
      )}
      {notice && <p role="status">{notice}</p>}
      <form className="admin-card admin-form" onSubmit={add} noValidate>
        <div className="admin-field">
          <label htmlFor="ct-en">{t("Name (English)")}</label>
          <input id="ct-en" maxLength="120" value={f.nameEn} onChange={(e) => setF({ ...f, nameEn: e.target.value })} />
        </div>
        <div className="admin-field">
          <label htmlFor="ct-am">{t("Name (Amharic)")}</label>
          <input id="ct-am" maxLength="120" value={f.nameAm} onChange={(e) => setF({ ...f, nameAm: e.target.value })} />
        </div>
        <div className="admin-field">
          <label htmlFor="ct-parent">{t("Parent category")}</label>
          <select id="ct-parent" value={f.parentId} onChange={(e) => setF({ ...f, parentId: e.target.value })}>
            <option value="">{t("None (top level)")}</option>
            {(cats || []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name.en}
              </option>
            ))}
          </select>
        </div>
        <div className="admin-field">
          <label htmlFor="ct-desc">
            {t("Description")} ({t("Optional")})
          </label>
          <input
            id="ct-desc"
            maxLength="1000"
            value={f.description}
            onChange={(e) => setF({ ...f, description: e.target.value })}
          />
        </div>
        <button type="submit" className="fjd-btn admin-form__btn" disabled={busy}>
          {t("Add category")}
        </button>
      </form>
      {cats === null && <p>{t("Loading…")}</p>}
      {cats && cats.length === 0 && <p className="empty">{t("No categories yet. Add the first one above.")}</p>}
      <ul className="admin-cats">
        {(cats || []).map((c) => (
          <li key={c.id} className="admin-cats__group">
            <ul>
              {row(c, 0)}
              {(c.subcategories || []).map((s) => row(s, 1))}
            </ul>
          </li>
        ))}
      </ul>
    </div>
  );
}
