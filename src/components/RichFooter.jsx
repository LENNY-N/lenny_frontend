import { Link } from "react-router-dom";
import logo from "../assets/logo.png";
import { useT } from "../utils/language.js";
const COLS = [
  { title: "Addis Sub-Cities", items: ["Bole", "Kirkos", "Yeka", "Arada", "Nifas Silk-Lafto", "Lideta & Gullele"] },
  {
    title: "Explore Services",
    items: [
      "Certified Electricians",
      "Emergency Plumbing",
      "Appliance & HVAC Repair",
      "Carpentry & Metalwork",
      "Home & Office Cleaning",
      "Solar & Generator Maintenance",
    ],
  },
  {
    title: "For Providers & Legal",
    items: [
      "Join as a Provider",
      "Safety & Verification Protocol",
      "Posting Fee Schedule",
      "Customer Terms of Service",
      "Privacy Policy",
      "Support & Reports (Addis)",
    ],
  },
];
export default function RichFooter() {
  const t = useT();
  return (
    <footer className="rf">
      <div className="rf-inner">
        <div className="rf-cols">
          <div>
            <div className="rf-brand">
              <img src={logo} alt="" width="32" height="32" />
              <span>LENNY</span>
            </div>
            <p className="rf-about">
              {t(
                "Addis Ababa's premier marketplace for verified trade professionals. Reliable electricians, plumbers, technicians, and specialized home services on-demand with institutional-grade trust.",
              )}
            </p>
          </div>
          {COLS.map((c) => (
            <div key={c.title}>
              <h3>{t(c.title)}</h3>
              <ul>
                {c.items.map((it) => (
                  <li key={it}>
                    <Link to="/help">{t(it)}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="rf-bottom">
          <span>{t("© 2026 LENNY Services Technologies PLC. Addis Ababa, Ethiopia. All rights reserved.")}</span>
        </div>
      </div>
    </footer>
  );
}
