import { useEffect, useState } from "react";
import { fetchProtectedBlob } from "../api/client.js";
import { useT } from "../utils/language.js";
import { GENDERS } from "../utils/demographics.js";

// A work photo. The link needs the admin's sign-in, so the picture is fetched first.
function WorkImage({ url, onOpen }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    let alive = true;
    let made = "";
    setSrc("");
    if (!url) return undefined;
    if (!url.startsWith("/")) {
      setSrc(url);
      return undefined;
    }
    fetchProtectedBlob(url)
      .then((b) => {
        made = URL.createObjectURL(b);
        if (alive) setSrc(made);
        else URL.revokeObjectURL(made);
      })
      .catch(() => {});
    return () => {
      alive = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [url]);
  return src ? (
    <button type="button" className="ap-work__btn" onClick={() => onOpen(src)} aria-label="Enlarge photo">
      <img className="ap-work__img" src={src} alt="" />
    </button>
  ) : null;
}

// One label and value pair. Empty values show a dash.
function Row({ label, children, long }) {
  const t = useT();
  return (
    <div className="ap-row">
      <small>{t(label)}</small>
      {children ? <b className={long ? "ap-long" : undefined}>{children}</b> : <b className="ap-empty">{t("Not provided")}</b>}
    </div>
  );
}

// Contact line with a verified mark.
function Contact({ value, verified }) {
  const t = useT();
  if (!value) return null;
  return (
    <>
      {value}
      <span className={"ap-mark " + (verified ? "ap-ok" : "ap-no")}>{t(verified ? "Verified" : "Not verified")}</span>
    </>
  );
}

// Private details of the person who applied, shown to the admin next to their documents.
export default function ApplicantCard({ applicant }) {
  const t = useT();
  const [zoom, setZoom] = useState("");
  useEffect(() => {
    if (!zoom) return undefined;
    const onKey = (e) => e.key === "Escape" && setZoom("");
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [zoom]);
  if (!applicant) return null;
  const a = applicant;
  const p = a.providerProfile;
  const gender = GENDERS.find((g) => g.value === a.gender);
  return (
    <section className="admin-card ap">
      <h2>{t("Applicant")}</h2>
      <div className="ap-grid">
        <Row label="Full name">{a.fullName}</Row>
        <Row label="Date of birth">{a.dateOfBirth}</Row>
        <Row label="Gender">{gender ? t(gender.label) : a.gender}</Row>
        {!p && <Row label="Service area">{a.serviceArea}</Row>}
        <Row label="Email">
          <Contact value={a.email} verified={a.emailVerified} />
        </Row>
        <Row label="Phone">
          <Contact value={a.phone} verified={a.phoneVerified} />
        </Row>
      </div>
      {p && (
        <>
          <h3 className="ap-sep">{t("Professional details")}</h3>
          <div className="ap-grid">
            <Row label="Professional title">{p.professionalTitle}</Row>
            <Row label="Years of Experience">{p.experienceYears}</Row>
            <Row label="Service area">{a.serviceArea}</Row>
          </div>
          <h3 className="ap-sep">{t("Qualification summary")}</h3>
          {p.qualificationSummary ? (
            <p className="ap-text ap-prose">{p.qualificationSummary}</p>
          ) : (
            <p className="ap-none">{t("Not provided")}</p>
          )}
          <h3 className="ap-sep">{t("About")}</h3>
          {p.professionalDescription ? (
            <p className="ap-text ap-prose">{p.professionalDescription}</p>
          ) : (
            <p className="ap-none">{t("Not provided")}</p>
          )}
          {(p.skills || []).length > 0 && (
            <ul className="ap-chips">
              {p.skills.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          )}
          <h3 className="ap-sep">{t("Qualifications")}</h3>
          {(p.qualifications || []).length === 0 ? (
            <p className="ap-none">{t("No qualifications listed.")}</p>
          ) : (
            <ul className="ap-list">
              {p.qualifications.map((q, i) => (
                <li key={i}>
                  <b>{q.title}</b>
                  {(q.issuer || q.awardedYear) && (
                    <span>{[q.issuer, q.awardedYear].filter(Boolean).join(" · ")}</span>
                  )}
                </li>
              ))}
            </ul>
          )}
          {p.portfolioSummary && (
            <>
              <h3 className="ap-sep">{t("Portfolio")}</h3>
              <p className="ap-text">{p.portfolioSummary}</p>
            </>
          )}
          <h3 className="ap-sep">{t("Previous work")}</h3>
          {(p.previousWork || []).length === 0 ? (
            <p className="ap-none">{t("No previous work added.")}</p>
          ) : (
            <div className="ap-works">
              {p.previousWork.map((w, i) => (
                <figure key={i} className="ap-work">
                  <WorkImage url={w.imageUrl} onOpen={setZoom} />
                  <figcaption>
                    <b>{w.title}</b>
                    <span>{w.description}</span>
                  </figcaption>
                </figure>
              ))}
            </div>
          )}
        </>
      )}
      {zoom && (
        <div className="ap-zoom" role="dialog" aria-modal="true" onClick={() => setZoom("")}>
          <button type="button" className="ap-zoom__x" aria-label="Close" onClick={() => setZoom("")}>
            ×
          </button>
          <img src={zoom} alt="" onClick={(e) => e.stopPropagation()} />
        </div>
      )}
    </section>
  );
}
