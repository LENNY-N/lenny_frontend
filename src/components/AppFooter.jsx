import { Link } from "react-router-dom";
import logo from "../assets/logo.png";
import globe from "../assets/cust-globe.svg";
import { useT } from "../utils/language.js";
// Support links, the same for both roles.
const SUPPORT = [
  ["Help & Support", "/help"],
  ["Privacy Policy", "/privacy"],
  ["Terms of Service", "/terms"],
];
// Footer columns for each role. The links are different because the pages are different.
const COLUMNS = {
  customer: [
    [
      "Explore",
      [
        ["Find Providers", "/providers"],
        ["Browse Services", "/services"],
        ["Post a Job", "/post-job"],
      ],
    ],
    [
      "For Providers",
      [
        ["Become a Provider", "/join"],
        ["Find Jobs", "/join"],
      ],
    ],
    ["Support", SUPPORT],
  ],
  provider: [
    [
      "Explore",
      [
        ["Find Jobs", "/find-jobs"],
        ["My Jobs", "/provider/jobs"],
        ["Messages", "/messages"],
      ],
    ],
    [
      "My Account",
      [
        ["My Profile", "/provider/profile"],
        ["Availability", "/provider/availability"],
        ["Reviews", "/reviews"],
      ],
    ],
    ["Support", SUPPORT],
  ],
};
// One footer for customers and providers.
export default function AppFooter({ role = "customer" }) {
  const t = useT();
  return (
    <footer className="cust-footer">
      <div className="cust-footer__inner">
        <div className="cust-footer__cols">
          <div>
            <div className="cust-footer__brand">
              <img src={logo} alt="" width="32" height="32" />
              <span>LENNY</span>
            </div>
            <p className="cust-footer__about">
              {t("Connecting customers with skilled service providers in Addis Ababa.")}
            </p>
          </div>
          {COLUMNS[role].map(([title, items]) => (
            <div key={title}>
              <h3>{t(title)}</h3>
              <ul>
                {items.map(([label, to]) => (
                  <li key={label}>
                    <Link to={to}>{t(label)}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="cust-footer__bottom">
          <span>{t("© 2026 LENNY. All rights reserved. Addis Ababa, Ethiopia.")}</span>
          <span className="cust-footer__lang">
            <img data-theme-icon src={globe} alt="" width="13.333" height="13.333" />
            {t("English")}
          </span>
        </div>
      </div>
    </footer>
  );
}
