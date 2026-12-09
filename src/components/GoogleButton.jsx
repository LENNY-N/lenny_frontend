import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { getThemeSnapshot, subscribeTheme } from "../utils/theme.js";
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
      const failLoad = () => {
        clearTimeout(timer);
        s.remove();
        loading = null;
        fail(new Error("Google script failed"));
      };
      const timer = setTimeout(failLoad, 15000);
      s.onload = () => { clearTimeout(timer); ok(); };
      s.onerror = failLoad;
      document.head.appendChild(s);
    });
  }
  return loading;
}
// The official Google button. It gives us an ID token, and the parent sends it to the backend.
export default function GoogleButton({ clientId, signup, onToken, onError }) {
  const t = useT();
  const [lang] = useLanguage();
  const { theme } = useSyncExternalStore(subscribeTheme, getThemeSnapshot, getThemeSnapshot);
  const box = useRef(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const on = useRef({ onToken, onError });
  on.current = { onToken, onError };
  useEffect(() => {
    let gone = false;
    loadGoogle().then(() => {
      if (!gone) window.google.accounts.id.initialize({
        client_id: clientId,
        callback: (r) => r && r.credential && on.current.onToken(r.credential),
      });
    }).catch(() => {});
    return () => { gone = true; };
  }, [clientId, attempt]);
  useEffect(() => {
    let gone = false;
    loadGoogle()
      .then(() => {
        if (gone || !box.current) return;
        box.current.innerHTML = "";
        window.google.accounts.id.renderButton(box.current, {
          type: "standard",
          theme: theme === "dark" ? "filled_black" : "outline",
          size: "large",
          shape: "rectangular",
          logo_alignment: "center",
          text: signup ? "signup_with" : "signin_with",
          locale: lang === "am" ? "am" : "en",
          width: Math.min(400, box.current.offsetWidth || 360),
        });
      })
      .catch(() => { if (!gone) { setFailed(true); on.current.onError(t("Couldn't reach Google. Check your connection.")); } });
    return () => {
      gone = true;
    };
  }, [clientId, signup, lang, theme, attempt]);
  return <>{failed && <button type="button" className="ax-google" onClick={() => { setFailed(false); setAttempt(n => n + 1); }}>{t("Retry Google sign-in")}</button>}<div ref={box} className="ax-gbtn" /></>;
}
