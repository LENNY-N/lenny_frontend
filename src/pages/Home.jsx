import { useRef } from "react";
import { Link } from "react-router-dom";
import useHomeMotion from "../utils/useHomeMotion.js";
import useAuth from "../utils/auth.js";
import hero from "../assets/auth-professional.webp";
import Icon from "../components/Icon.jsx";
import "./Home.css";
import checkSmall from "../assets/check-small.svg";
import verified from "../assets/verified.svg";
import arrow16 from "../assets/arrow-right-16.svg";
import arrow20 from "../assets/arrow-right-20.svg";
import chevron from "../assets/chevron-right.svg";
import check from "../assets/check.svg";
import wayFind from "../assets/way-find.svg";
import wayPost from "../assets/way-post.svg";
import catPlumbing from "../assets/cat-plumbing.svg";
import catElectrical from "../assets/cat-electrical.svg";
import catCleaning from "../assets/cat-cleaning.svg";
import catCarpentry from "../assets/cat-carpentry.svg";
import catAppliance from "../assets/cat-appliance.svg";
import catPainting from "../assets/cat-painting.svg";
import trustProfiles from "../assets/trust-profiles.svg";
import trustVerified from "../assets/trust-verified.svg";
import trustReviews from "../assets/trust-reviews.svg";
import { useT } from "../utils/language.js";
// Popular categories shown on the home page.
const CATEGORIES = [
  { name: "Plumbing", icon: catPlumbing },
  { name: "Electrical", icon: catElectrical },
  { name: "Cleaning", icon: catCleaning },
  { name: "Carpentry", icon: catCarpentry },
  { name: "Appliance Repair", icon: catAppliance },
  { name: "Painting", icon: catPainting },
];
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
  const page = useRef(null);
  useHomeMotion(page);
  // Logged in users go straight to the page. Others sign up first and then continue there.
  const go = (to) => (user ? { to } : { to: "/signup", state: { from: to } });
  return (
    <div className="home-page" ref={page}>
      <section className="hero" id="overview">
        <div className="hero__grid">
          <div className="hero__copy">
            <h1>{t("Find the right professional for your job.")}</h1>
            <p className="hero__lead">
              {t(
                "Connect with skilled service providers in Addis Ababa. Browse professionals or post a job and receive proposals.",
              )}
            </p>
            <div className="hero__actions">
              <Link {...go("/providers")} className="btn btn--primary">
                {t("Find a Provider")}
                <Icon name="arrowRight" size={18} />
              </Link>
              <Link {...go("/post-job")} className="btn btn--outline">
                {t("Post a Job")}
              </Link>
            </div>
            <p className="hero__note">
              <img data-theme-icon src={checkSmall} alt="" width="16" height="16" />
              {t("Plumbing, electrical, cleaning, carpentry, and more.")}
            </p>
            <a className="hero__explore" href="#services">
              {t("Explore services")} <Icon name="chevronDown" size={16} />
            </a>
          </div>
          <div className="hero__visual">
            <div className="hero__card">
              <img
                className="hero__img"
                src={hero}
                width="1024" height="1536" fetchpriority="high"
                alt={t("Skilled professional working on residential maintenance in Addis Ababa")}
              />
              <div className="hero__overlay">
                <div>
                  <p className="hero__caption-label">{t("Verified Professional Network")}</p>
                  <p className="hero__overlay-title">{t("Vetted trades across all Addis Ababa sub-cities")}</p>
                </div>
                <span className="hero__overlay-icon">
                  <img data-theme-icon src={verified} alt="" width="16" height="16" />
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>
      <section className="section section--white" id="services">
        <div className="container container--stack">
          <div className="section__head section__head--row">
            <div>
              <h2>{t("Browse Services")}</h2>
              <p>{t("Explore professionals by service category.")}</p>
            </div>
            <Link to="/services" className="textlink">
              {t("View All Services")} <img data-theme-icon src={arrow16} alt="" width="16" height="16" />
            </Link>
          </div>
          <div className="cats">
            {CATEGORIES.map((c) => (
              <Link key={c.name} to={`/providers?category=${encodeURIComponent(c.name)}`} className="cat">
                <span className="cat__left">
                  <span className="cat__icon">
                    <img src={c.icon} alt="" width="24" height="24" />
                  </span>
                  <span className="cat__name">{t(c.name)}</span>
                </span>
                <img data-theme-icon src={chevron} alt="" width="20" height="20" />
              </Link>
            ))}
          </div>
        </div>
      </section>
      <section className="section section--tint section--bordered" id="how-it-works">
        <div className="container container--stack container--center">
          <div className="section__head section__head--center">
            <h2>{t("Two Simple Ways to Get Help")}</h2>
            <p>{t("Choose the hiring method that best fits your schedule and requirements.")}</p>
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
            <h2>{t("Hire with More Confidence")}</h2>
            <p>{t("Clear information to help you evaluate and choose the right partner.")}</p>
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
