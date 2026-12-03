import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getPublicProvider } from "../api/profiles.js";
import { useT } from "../utils/language.js";
import RatingStars from "./RatingStars.jsx";
// Rating of a provider for a customer, like ★★★★☆ 4.5 (12 reviews). It links to the reviews on the provider page.
export default function ProviderRating({ providerId }) {
  const t = useT();
  const [p, setP] = useState(null);
  // A provider that cannot be loaded shows nothing.
  useEffect(() => {
    let alive = true;
    getPublicProvider(providerId)
      .then((d) => alive && setP(d))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [providerId]);
  if (!p) return null;
  const rated = p.averageRating !== null && p.averageRating !== void 0 && p.ratingCount > 0;
  return (
    <Link to={`/providers/${providerId}#reviews`} className="pr-link">
      {rated ? (
        <>
          <RatingStars value={p.averageRating} size={16} /> <b>{Number(p.averageRating).toFixed(1)}</b>{" "}
          <span>
            ({p.ratingCount} {t(p.ratingCount === 1 ? "review" : "reviews")})
          </span>
        </>
      ) : (
        <span>{t("No ratings yet")}</span>
      )}
    </Link>
  );
}
