import { useState } from "react";
import { Link } from "react-router-dom";
import Icon from "../components/Icon.jsx";
import { TERMS, PRIVACY } from "../data/legal.js";
import { useT } from "../utils/language.js";
// Makes a link name from a title.
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-");
// Terms and Privacy pages. The same component shows the text for each one.
export default function LegalPage({ doc }) {
  const t = useT();
  const d = doc === "privacy" ? PRIVACY : TERMS;
  const other =
    doc === "privacy" ? { to: "/terms", label: "Terms of Service" } : { to: "/privacy", label: "Privacy Policy" };
  const [active, setActive] = useState(slug(d.sections[0][0]));
  // Scrolls to the chosen section.
  function go(id) {
    setActive(id);
    document.getElementById("lc-" + id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  return (
    <div className="lc">
      <nav className="lc-crumb" aria-label={t("Breadcrumb")}>
        <Link to="/">{t("Home")}</Link>
        <Icon name="chevronRight" size={12} />
        <b>{t(d.title)}</b>
      </nav>
      <header className="lc-head">
        <h1>{t(d.title)}</h1>
        <p>
          {t("Last updated")} {t(d.updated)}
        </p>
      </header>
      <div className="lc-grid">
        <aside className="lc-toc" aria-label={t("On this page")}>
          <p>{t("ON THIS PAGE")}</p>
          <ol>
            {d.sections.map(([st]) => {
              const id = slug(st);
              return (
                <li key={id}>
                  <button type="button" className={active === id ? "is-on" : ""} onClick={() => go(id)}>
                    {t(st)}
                  </button>
                </li>
              );
            })}
          </ol>
          <Link to={other.to} className="lc-other">
            <Icon name="fileText" size={15} />
            {t(other.label)}
          </Link>
        </aside>
        <article className="lc-doc">
          <p className="lc-intro">{t(d.intro)}</p>
          {d.sections.map(([st, body], i) => (
            <section key={st} id={"lc-" + slug(st)}>
              <h2>
                <span>{i + 1}</span>
                {t(st)}
              </h2>
              <p>{t(body)}</p>
            </section>
          ))}
          <p className="lc-foot">
            <Icon name="headset" size={16} />
            <span>
              {t("Questions? Visit")} <Link to="/help">{t("Help & Support")}</Link>.
            </span>
          </p>
        </article>
      </div>
    </div>
  );
}
