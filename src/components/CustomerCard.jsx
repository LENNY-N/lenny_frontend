import { useEffect, useState } from "react";
import { api, fetchProtectedBlob } from "../api/client.js";
import { useT, useLanguage } from "../utils/language.js";
import { genderLabel } from "../utils/personalInfo.js";
import Icon from "./Icon.jsx";
// Card with the customer name that the provider sees. The data comes from a link the backend gave.
export default function CustomerCard({ url, fallbackName }) {
  const t = useT();
  const [lang] = useLanguage();
  const [c, setC] = useState(null);
  const [photo, setPhoto] = useState("");
  useEffect(() => {
    if (!url) return;
    let alive = true;
    let made = "";
    setC(null);
    setPhoto("");
    api(url.replace(/^\/api\/v1/, ""))
      .then((d) => {
        if (!alive) return;
        setC(d);
        if (d.profilePhotoUrl)
          fetchProtectedBlob(d.profilePhotoUrl)
            .then((b) => {
              made = URL.createObjectURL(b);
              if (alive) setPhoto(made);
              else URL.revokeObjectURL(made);
            })
            .catch(() => {});
      })
      .catch(() => {});
    return () => {
      alive = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [url]);
  // If the profile cannot be loaded we show the name we already had.
  const name = (c && c.fullName) || fallbackName;
  if (!name) return null;
  const district = c && c.district ? (lang === "am" && c.district.nameAm ? c.district.nameAm : c.district.name) : "";
  const area = [c && c.generalArea, district].filter((v, i, a) => v && a.indexOf(v) === i).join(" · ");
  const gender = c ? genderLabel(c.gender, t) : "";
  const meta = [gender, area].filter(Boolean).join(" · ");
  const rated = c && c.averageRating !== null && c.averageRating !== void 0;
  return (
    <div className="cc">
      {photo ? (
        <img className="cc__photo" src={photo} alt="" />
      ) : (
        <span className="cc__photo">
          <Icon name="user" size={22} />
        </span>
      )}
      <div>
        <b>{name}</b>
        {meta && <span>{meta}</span>}
        {c && (
          <span>
            <Icon name="star" size={12} />{" "}
            {rated ? `${Number(c.averageRating).toFixed(1)} (${c.reviewCount})` : t("No ratings yet")}
          </span>
        )}
      </div>
    </div>
  );
}
