import { useEffect, useState } from "react";
import { listMyReviews } from "../api/reviews.js";
import useRefresh from "./useRefresh.js";
// The reviews the user received, as a map from booking id to the review, so a job can show the rating it got.
// Returns null until loaded. A failed load keeps what is already there.
export default function useReceivedReviews() {
  const [map, setMap] = useState(null);
  function load() {
    listMyReviews(0, 100)
      .then((p) => {
        const m = {};
        (p.items || []).forEach((r) => {
          if (r.bookingId) m[r.bookingId] = r;
        });
        setMap(m);
      })
      .catch(() => {});
  }
  useEffect(load, []);
  useRefresh(load);
  return map;
}
