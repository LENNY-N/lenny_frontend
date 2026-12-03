import { useEffect, useState } from "react";
import { api, fetchProtectedBlob } from "../api/client.js";
import { useT, useLanguage } from "../utils/language.js";
import Icon from "./Icon.jsx";
import RatingStars from "./RatingStars.jsx";
import CustomerReviews from "./CustomerReviews.jsx";
// Card with the customer name that the provider sees. The data comes from a link the backend gave.
export default function CustomerCard({ url, fallbackName }) {
  const t = useT();
  const [lang] = useLanguage();
  const [c, setC] = useState(null);
  const [photo, setPhoto] = useState("");
  const [open, setOpen] = useState(false);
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
  const district =
    c && c.district
      ? lang === "am" && c.district.nameAm
        ? c.district.nameAm
        : c.district.name
      : "";
  const area = [c && c.generalArea, district]
    .filter((v, i, a) => v && a.indexOf(v) === i)
    .join(" · ");
  const rated = c && c.averageRating !== null && c.averageRating !== void 0;
  return (
    <>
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
          {area && <span className="cc__area">{area}</span>}
          {c && (
            <span className="cc__rating">
              {rated ? (
                <>
                  <RatingStars value={c.averageRating} size={15} />{" "}
                  <b>{Number(c.averageRating).toFixed(1)}</b> ({c.reviewCount}{" "}
                  {t(c.reviewCount === 1 ? "review" : "reviews")})
                </>
              ) : (
                t("No ratings yet")
              )}
            </span>
          )}
          {c && rated && c.reviewCount > 0 && c.customerId && (
            <button
              type="button"
              className="cc__more"
              onClick={() => setOpen(true)}
            >
              {t("See reviews")}
            </button>
          )}
        </div>
      </div>
      {open && (
        <CustomerReviews
          customerId={c.customerId}
          name={name}
          average={c.averageRating}
          count={c.reviewCount}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
