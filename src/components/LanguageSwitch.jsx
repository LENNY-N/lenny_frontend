import useLanguage, { useT } from "../utils/language.js";
// Button to change between English and Amharic.
export default function LanguageSwitch() {
  const [lang, setLang] = useLanguage();
  const t = useT();
  return (
    <span className="lsw" role="group" aria-label={t("Language")}>
      <button
        type="button"
        className={lang === "en" ? "is-on" : ""}
        aria-pressed={lang === "en"}
        onClick={() => setLang("en")}
      >
        EN
      </button>
      <button
        type="button"
        className={lang === "am" ? "is-on" : ""}
        aria-pressed={lang === "am"}
        onClick={() => setLang("am")}
      >
        አማ
      </button>
    </span>
  );
}
