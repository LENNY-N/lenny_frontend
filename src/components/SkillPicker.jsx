import { useState } from "react";
import Icon from "./Icon.jsx";
import { useT } from "../utils/language.js";
// At most 30 skills.
const MAX_SKILLS = 30;
// A skill can be 60 characters long at most.
const MAX_LEN = 60;
// Suggested skills for the chosen category. Empty for now, the provider types their own.
export function skillSuggestions(cats, categoryId) {
  for (const c of cats || []) {
    const subs = c.subcategories || [];
    if (c.id === categoryId || subs.some((s) => s.id === categoryId)) return subs.map((s) => s.name.en).filter(Boolean);
  }
  return [];
}
// Add and remove skills as small tags. Duplicates and very short skills are ignored.
export default function SkillPicker({ skills, onChange, suggestions = [] }) {
  const t = useT();
  const [text, setText] = useState("");
  // Checks if the skill is already added, ignoring capital letters.
  const has = (s) => skills.some((x) => x.toLowerCase() === s.toLowerCase());
  // Adds a skill after trimming it and checking the limits.
  const add = (raw) => {
    const s = raw.trim().replace(/\s+/g, " ").slice(0, MAX_LEN);
    if (s.length < 2 || has(s) || skills.length >= MAX_SKILLS) return;
    onChange([...skills, s]);
  };
  const submit = () => {
    add(text);
    setText("");
  };
  const open = suggestions.filter((s) => !has(s));
  return (
    <div className="sk">
      <p className="sk-lab">{t("Skills")}</p>
      <div className="sk-chips">
        {skills.map((s) => (
          <span key={s} className="sk-chip">
            {s}
            <button
              type="button"
              aria-label={t("Remove") + " " + s}
              onClick={() => onChange(skills.filter((x) => x !== s))}
            >
              <Icon name="x" size={11} />
            </button>
          </span>
        ))}
        {skills.length === 0 && <small>{t("No skills added yet.")}</small>}
      </div>
      <div className="sk-add">
        <input
          value={text}
          maxLength={MAX_LEN}
          placeholder={t("Type a skill, for example: Pipe repair")}
          aria-label={t("Skills")}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              submit();
            }
          }}
        />
        <button type="button" onClick={submit} disabled={skills.length >= MAX_SKILLS}>
          {t("Add")}
        </button>
      </div>
      {open.length > 0 && (
        <div className="sk-sug">
          <small>{t("Suggested for your category")}</small>
          <div>
            {open.map((s) => (
              <button key={s} type="button" onClick={() => add(s)}>
                + {s}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
