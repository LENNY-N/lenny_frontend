import { Link, useNavigate } from "react-router-dom";
import Icon from "../components/Icon.jsx";
import { useT } from "../utils/language.js";
export default function NotFound() {
  const navigate = useNavigate();
  const t = useT();
  return (
    <div className="nf">
      <p className="nf-code">404</p>
      <h1>{t("We could not find that page")}</h1>
      <p>{t("The link may be old or the address was typed wrong. Try one of these instead.")}</p>
      <div className="nf-btns">
        <Link to="/" className="nf-btn nf-btn--dark">
          <Icon name="home" size={16} />
          {t("Go to home")}
        </Link>
        <Link to="/services" className="nf-btn">
          <Icon name="search" size={16} />
          {t("Browse services")}
        </Link>
        <Link to="/help" className="nf-btn">
          <Icon name="helpCircle" size={16} />
          {t("Get help")}
        </Link>
      </div>
      <button type="button" className="nf-back" onClick={() => navigate(-1)}>
        <Icon name="arrowLeft" size={14} />
        {t("Go back")}
      </button>
    </div>
  );
}
