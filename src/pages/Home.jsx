import { useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import useHomeMotion from "../utils/useHomeMotion.js";
import useAuth from "../utils/auth.js";
import hero from "../assets/auth-professional.webp";
import Icon from "../components/Icon.jsx";
import "./Home.css";
import AddisSkyline from "../components/AddisSkyline.jsx";
import arrow16 from "../assets/arrow-right-16.svg";
import arrow20 from "../assets/arrow-right-20.svg";
import TradeIllustration, { trades } from "../components/TradeIllustration.jsx";
import check from "../assets/check.svg";
import wayFind from "../assets/way-find.svg";
import wayPost from "../assets/way-post.svg";
import trustProfiles from "../assets/trust-profiles.svg";
import trustVerified from "../assets/trust-verified.svg";
import trustReviews from "../assets/trust-reviews.svg";
import { useT } from "../utils/language.js";
// The three trust points.
const TRUST = [
  {
    icon: trustProfiles,
    title: "Provider Profiles",
    text: "Review professional skills, experience, and previous work.",
  },
  {
    icon: trustVerified,
    title: "Verification Status",
    text: "See when a provider's submitted verification has been approved by the platform.",
  },
  { icon: trustReviews, title: "Reviews", text: "Read feedback from customers who have completed jobs." },
];
// Benefits shown on the page.
const BENEFITS = [
  "Showcase your skills and experience",
  "Discover jobs in your service area",
  "Receive invitations and submit proposals",
];
// Public home page.
export default function Home() {
  const t = useT();
  const [user] = useAuth();
  const navigate = useNavigate();
  const page = useRef(null);
  useHomeMotion(page);
  // Logged in users go straight to the page. Others sign up first and then continue there.
  const go = (to) => (user ? { to } : { to: "/signup", state: { from: to } });
  return (
    <div className="home-page" ref={page}>
      <section className="hero" id="overview">
        <div className="hero__grid">
          <div className="hero__copy">
            <h1>{t("Find skilled help")} <span>{t("in Addis Ababa.")}</span></h1>
            <p className="hero__lead">
              {t("Choose a local professional or post a job and compare proposals from providers near you.")}
            </p>
            <form className="service-finder" role="search" onSubmit={(event) => {
              event.preventDefault();
              const term = event.currentTarget.elements.service.value.trim();
              navigate(term ? `/services?q=${encodeURIComponent(term)}` : "/services");
            }}>
              <Icon name="search" size={21} />
              <input type="search" name="service" maxLength={100}
                placeholder={t("What service do you need today?")} aria-label={t("Search services")} />
              <button type="submit" aria-label={t("Search services")}>
                <Icon name="arrowRight" size={22} />
              </button>
            </form>
            <div className="hero__actions">
              <Link {...go("/providers")}>{t("Find a Provider")}</Link>
              <Link {...go("/post-job")}>{t("Post a Job")}</Link>
            </div>
            <AddisSkyline />
          </div>
          <div className="hero__visual">
            <div className="hero__card">
              <img
                className="hero__img"
                src={hero}
                width="1024" height="1536" fetchpriority="high"
                alt={t("Skilled professional working on residential maintenance in Addis Ababa")}
              />
            </div>
          </div>
        </div>
      </section>
      <section className="section section--white" id="services">
        <div className="container container--stack">
          <div className="section__head section__head--row">
            <div>
              <h2>{t("Browse Services")}</h2>
            </div>
            <Link to="/services" className="textlink">
              {t("View All Services")} <img data-theme-icon src={arrow16} alt="" width="16" height="16" />
            </Link>
          </div>
          <div className="trade-directory">
            {trades.map((name) => (
              <Link key={name} to={`/providers?category=${encodeURIComponent(name === "Cleaning" ? "House Cleaning" : name)}`}>
                <TradeIllustration name={name} />
                <span>{t(name)}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>
      <section className="section section--tint section--bordered" id="how-it-works">
        <div className="container container--stack container--center">
          <div className="section__head section__head--center">
            <h2>{t("How It Works")}</h2>
            <p>{t("Choose a provider yourself or let providers come to you.")}</p>
          </div>
          <div className="ways">
            <article className="way">
              <div>
                <span className="way__icon">
                  <img data-theme-icon src={wayFind} alt="" width="28" height="28" />
                </span>
                <h3>{t("Find a Provider")}</h3>
                <p>
                  {t(
                    "Browse professional profiles, compare experience and reviews, and invite the right person for your job.",
                  )}
                </p>
              </div>
              <Link {...go("/providers")} className="way__link">
                {t("Browse Providers")} <img data-theme-icon src={arrow20} alt="" width="20" height="20" />
              </Link>
            </article>
            <article className="way">
              <div>
                <span className="way__icon">
                  <img data-theme-icon src={wayPost} alt="" width="28" height="28" />
                </span>
                <h3>{t("Post a Job")}</h3>
                <p>
                  {t(
                    "Describe what you need, receive proposals from interested professionals, and choose the offer that works for you.",
                  )}
                </p>
              </div>
              <Link {...go("/post-job")} className="way__link">
                {t("Post a Job")} <img data-theme-icon src={arrow20} alt="" width="20" height="20" />
              </Link>
            </article>
          </div>
        </div>
      </section>
      <section className="section section--white" id="why-lenny">
        <div className="container container--stack container--center">
          <div className="section__head section__head--center">
            <h2>{t("What to look for in a provider")}</h2>
          </div>
          <div className="trust">
            {TRUST.map((tr) => (
              <div key={tr.title} className="trust__item">
                <span className="trust__icon">
                  <img src={tr.icon} alt="" width="24" height="24" />
                </span>
                <h3>{t(tr.title)}</h3>
                <p>{t(tr.text)}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="providers" id="for-providers">
        <div className="providers__card">
          <div className="providers__content">
            <h2>{t("Grow Your Opportunities with LENNY")}</h2>
            <p>
              {t(
                "Create your professional profile, showcase your skills, discover available jobs, and connect with customers looking for your services.",
              )}
            </p>
            <ul className="benefits">
              {BENEFITS.map((b) => (
                <li key={b}>
                  <span className="benefits__tick">
                    <img data-theme-icon src={check} alt="" width="14" height="14" />
                  </span>
                  {t(b)}
                </li>
              ))}
            </ul>
          </div>
          <Link to="/join" className="btn btn--primary btn--lg">
            {t("Join as a Service Provider")}
          </Link>
        </div>
      </section>
    </div>
  );
}
