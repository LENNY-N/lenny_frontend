import { useEffect, useState } from "react";
import { fetchProtectedBlob } from "../api/client.js";
// Reviewer photo. The photo needs the token to load. If there is none it shows the first letter of the name.
export default function ReviewerPhoto({ url, name }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    if (!url) return;
    let alive = true;
    let made = "";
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
  if (src) return <img className="ps-row__photo" src={src} alt="" />;
  return <span className="ps-row__photo">{(name || "?").slice(0, 1).toUpperCase()}</span>;
}
