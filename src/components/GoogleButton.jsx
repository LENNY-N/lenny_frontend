import { useEffect, useRef } from "react";
import { useT, useLanguage } from "../utils/language.js";
let loading = null;
// Loads Google's sign-in script once.
function loadGoogle() {
  if (window.google && window.google.accounts && window.google.accounts.id) return Promise.resolve();
  if (!loading) {
    loading = new Promise((ok, fail) => {
      const s = document.createElement("script");
      s.src = "https://accounts.google.com/gsi/client";
      s.async = true;
      s.onload = ok;
      s.onerror = () => {
        loading = null;
        fail(new Error("Google script failed"));
      };
      document.head.appendChild(s);
    });
  }
  return loading;
}
// The official Google button. It gives us an ID token, and the parent sends it to the backend.
export default function GoogleButton({ clientId, signup, onToken, onError }) {
  const t = useT();
  const [lang] = useLanguage();
  const box = useRef(null);
  const on = useRef({ onToken, onError });
  on.current = { onToken, onError };
  useEffect(() => {
    let gone = false;
    loadGoogle()
      .then(() => {
        if (gone || !box.current) return;
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: (r) => r && r.credential && on.current.onToken(r.credential),
        });
        box.current.innerHTML = "";
        window.google.accounts.id.renderButton(box.current, {
          type: "standard",
          theme: "outline",
          size: "large",
          shape: "rectangular",
          logo_alignment: "center",
          text: signup ? "signup_with" : "signin_with",
          locale: lang === "am" ? "am" : "en",
          width: Math.min(400, box.current.offsetWidth || 360),
        });
      })
      .catch(() => !gone && on.current.onError(t("Couldn't reach Google. Check your connection.")));
    return () => {
      gone = true;
    };
  }, [clientId, signup, lang]);
  return <div ref={box} className="ax-gbtn" />;
}
