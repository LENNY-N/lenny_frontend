import { Link } from "react-router-dom";
import logo from "../assets/logo.png";
import { useT, useLanguage } from "../utils/language.js";
// Footer of the public pages.
export default function Footer() {
  const t = useT();
  const [lang, setLang] = useLanguage();
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer__cols">
          <div className="footer__brand">
            <Link to="/" className="brand brand--small">
              <img src={logo} alt="" width="32" height="32" />
              <span className="brand__name brand__name--small">LENNY</span>
            </Link>
            <p>{t("Connecting customers with skilled service providers in Addis Ababa.")}</p>
          </div>
          <FooterCol
            title="Explore"
            items={[
              ["Find Providers", "/providers"],
              ["Browse Services", "/services"],
              ["Post a Job", "/post-job"],
            ]}
          />
          <FooterCol
            title="For Providers"
            items={[
              ["Become a Provider", "/join"],
              ["Find Jobs", "/join"],
            ]}
          />
          <FooterCol
            title="Support"
            items={[
              ["Help & Support", "/help"],
              ["Privacy Policy", "/privacy"],
              ["Terms of Service", "/terms"],
            ]}
          />
        </div>
        <div className="footer__bottom">
          <span>{t("© LENNY. All rights reserved.")}</span>
          <span className="lang">
            <span className="lang__label">{t("Language:")}</span>
            <button className={lang === "en" ? "lang__btn is-active" : "lang__btn"} onClick={() => setLang("en")}>
              English
            </button>
            <span className="lang__sep">|</span>
            <button className={lang === "am" ? "lang__btn is-active" : "lang__btn"} onClick={() => setLang("am")}>
              አማርኛ
            </button>
          </span>
        </div>
      </div>
    </footer>
  );
}
// One column of links in the footer.
function FooterCol({ title, items }) {
  const t = useT();
  return (
    <div>
      <h4>{t(title)}</h4>
      <ul>
        {items.map(([label, to]) => (
          <li key={label}>
            <Link to={to}>{t(label)}</Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
