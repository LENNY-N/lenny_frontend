import { useState } from "react";
import { Link } from "react-router-dom";
import Icon from "../components/Icon.jsx";
import { useT } from "../utils/language.js";
// Why join as a provider.
const BENEFITS = [
  {
    icon: "briefcase",
    t: "Steady job requests",
    d: "Customers in Addis Ababa post jobs every day. Send a proposal to the ones you want.",
  },
  {
    icon: "lock",
    t: "Your price, paid directly",
    d: "You set your price in your proposal. Once the customer accepts, you agree the work and are paid directly by the customer.",
  },
  {
    icon: "calendarCheck",
    t: "You control your time",
    d: "Set your weekly availability and accept only the jobs that fit your schedule.",
  },
  { icon: "award", t: "Build your reputation", d: "Ratings and reviews from real customers help you win more work." },
];
// Steps to get started.
const STEPS = [
  ["Create your account", "Sign up with your phone number or email."],
  ["Build your profile", "Add your trade, experience, work photos and the areas of Addis Ababa you cover."],
  [
    "Get verified",
    "Upload an accepted ID document and your skill certificates. A LENNY administrator reviews them and marks you Approved, Rejected, or Pending.",
  ],
  [
    "Start sending proposals",
    "Once Approved, browse open jobs or answer direct invitations with your price, timeline, and conditions.",
  ],
];
// What a provider needs to join.
const NEEDS = [
  "An accepted ID: National ID (Fayda), Kebele ID, passport, or driver's license",
  "A skill certificate (TVET, college) or proof of experience",
  "A phone number for verification",
  "Basic tools for your trade",
  "A clear photo of your face for your profile",
];
// Questions and answers.
const FAQ = [
  [
    "Does it cost anything to join?",
    "No. Creating a profile and sending proposals is free. LENNY does not take a commission from your service price.",
  ],
  [
    "How do I get paid?",
    "You agree the price with the customer in your proposal and are paid directly by the customer. LENNY does not process, hold, or refund service payments.",
  ],
  [
    "What if the customer disputes the work?",
    "After you report completion, the customer confirms it or opens a support case. A LENNY administrator reviews the case, and the booking stays Under Review until it is resolved.",
  ],
  [
    "Is verification a background check?",
    "No. Verification is an internal LENNY check of your identity and skill documents. It is not a criminal-background or government-record check.",
  ],
  [
    "Why can't I send proposals yet?",
    "Only Approved providers can receive invitations and send proposals. If your status is Pending or Rejected, you can still browse and update your profile.",
  ],
  [
    "Can I work in more than one area?",
    "Yes. You choose the areas of Addis Ababa you cover and can change them any time. LENNY currently serves Addis Ababa only.",
  ],
];
// Public page for people who want to become a provider.
export default function Join() {
  const t = useT();
  const [jobs, setJobs] = useState(8);
  const [price, setPrice] = useState(1200);
  const [openFaq, setOpenFaq] = useState(0);
  const total = jobs * price;
  // Shows an amount in ETB.
  const fmt = (n) => t("ETB") + " " + n.toLocaleString("en-US");
  return (
    <div className="jn">
      <section className="jn-hero">
        <div>
          <p className="jn-eyebrow">{t("FOR SKILLED PROFESSIONALS")}</p>
          <h1>{t("Turn your skills into steady income in Addis Ababa")}</h1>
          <p>
            {t("Join verified plumbers, electricians, carpenters, painters and cleaners who find customers on LENNY.")}
          </p>
          <div className="jn-hero__btns">
            <Link to="/signup" className="jn-btn jn-btn--light">
              {t("Create provider account")}
              <Icon name="arrowRight" size={16} />
            </Link>
            <a href="#earn" className="jn-btn jn-btn--ghost">
              {t("See what you could earn")}
            </a>
          </div>
          <ul className="jn-checks">
            <li>
              <Icon name="check" size={14} />
              {t("Free to join")}
            </li>
            <li>
              <Icon name="check" size={14} />
              {t("No commission on your price")}
            </li>
            <li>
              <Icon name="check" size={14} />
              {t("Paid directly by customers")}
            </li>
          </ul>
        </div>
        <div className="jn-hero__card" aria-hidden="true">
          <small>{t("NEW JOB NEAR YOU")}</small>
          <h3>{t("Kitchen Sink Leak Repair")}</h3>
          <p>
            <Icon name="pin" size={13} />
            {t("Bole · Posted 2 hours ago")}
          </p>
          <div>
            <span>{t("Customer budget")}</span>
            <b>{t("ETB 800 – 1,500")}</b>
          </div>
          <div>
            <span>{t("Open to")}</span>
            <b className="jn-green">
              <Icon name="shieldCheck" size={13} />
              {t("Approved providers")}
            </b>
          </div>
        </div>
      </section>
      <section className="jn-sec">
        <h2>{t("Why providers choose LENNY")}</h2>
        <div className="jn-benefits">
          {BENEFITS.map((b) => (
            <div key={b.t}>
              <span>
                <Icon name={b.icon} size={22} />
              </span>
              <h3>{t(b.t)}</h3>
              <p>{t(b.d)}</p>
            </div>
          ))}
        </div>
      </section>
      <section id="earn" className="jn-earn">
        <div className="jn-earn__in">
          <div className="jn-earn__txt">
            <h2>{t("What could you earn?")}</h2>
            <p>{t("Move the sliders. This is an estimate only.")}</p>
          </div>
          <div className="jn-calc">
            <label>
              <span>
                {t("Jobs per month")} <b>{jobs}</b>
              </span>
              <input
                type="range"
                min="1"
                max="30"
                value={jobs}
                onChange={(e) => setJobs(Number(e.target.value))}
                aria-label={t("Jobs per month")}
              />
            </label>
            <label>
              <span>
                {t("Average price per job")} <b>{fmt(price)}</b>
              </span>
              <input
                type="range"
                min="300"
                max="5000"
                step="100"
                value={price}
                onChange={(e) => setPrice(Number(e.target.value))}
                aria-label={t("Average price per job")}
              />
            </label>
            <dl>
              <div>
                <dt>{t("LENNY commission")}</dt>
                <dd>{fmt(0)}</dd>
              </div>
              <div className="jn-calc__net">
                <dt>{t("Estimated monthly income")}</dt>
                <dd data-testid="net">{fmt(total)}</dd>
              </div>
            </dl>
          </div>
        </div>
      </section>
      <section className="jn-sec">
        <h2>{t("Get started in 4 steps")}</h2>
        <ol className="jn-steps">
          {STEPS.map(([ti, d], i) => (
            <li key={ti}>
              <span>{i + 1}</span>
              <h3>{t(ti)}</h3>
              <p>{t(d)}</p>
            </li>
          ))}
        </ol>
      </section>
      <section className="jn-sec jn-need">
        <div>
          <h2>{t("What you need")}</h2>
        </div>
        <ul>
          {NEEDS.map((n) => (
            <li key={n}>
              <Icon name="checkCircle" size={18} />
              {t(n)}
            </li>
          ))}
        </ul>
      </section>
      <section className="jn-sec jn-faq">
        <h2>{t("Questions providers ask")}</h2>
        <ul>
          {FAQ.map(([q, a], i) => (
            <li key={q} className={openFaq === i ? "is-open" : ""}>
              <button type="button" aria-expanded={openFaq === i} onClick={() => setOpenFaq(openFaq === i ? -1 : i)}>
                {t(q)}
                <Icon name={openFaq === i ? "chevronUp" : "chevronDown"} size={18} />
              </button>
              {openFaq === i && <p>{t(a)}</p>}
            </li>
          ))}
        </ul>
      </section>
      <section className="jn-final">
        <h2>{t("Ready to get your first job?")}</h2>
        <p>{t("Create your free provider account today.")}</p>
        <Link to="/signup" className="jn-btn jn-btn--light">
          {t("Create provider account")}
          <Icon name="arrowRight" size={16} />
        </Link>
        <small>
          {t("Already a provider?")} <Link to="/login">{t("Log in")}</Link>
        </small>
      </section>
    </div>
  );
}
