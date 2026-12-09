import { useEffect, useRef } from "react";
import { Outlet, useLocation } from "react-router-dom";
import Header from "./Header.jsx";
import Footer from "./Footer.jsx";
import { useT } from "../utils/language.js";
// Frame of the public pages: header, page, footer.
export default function SiteLayout() {
  const t = useT();
  const { pathname, hash } = useLocation();
  const main = useRef(null);
  useEffect(() => {
    if (hash) {
      let anchor = hash.slice(1);
      try { anchor = decodeURIComponent(anchor); } catch {}
      document.getElementById(anchor)?.scrollIntoView();
    }
    else window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname, hash]);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const animation = main.current?.animate([
      { opacity: 0.65, transform: "translateY(6px)" },
      { opacity: 1, transform: "translateY(0)" },
    ], { duration: 260, easing: "cubic-bezier(0.23, 1, 0.32, 1)" });
    return () => animation?.cancel();
  }, [pathname]);
  return (
    <>
      <a className="skip-link" href="#main">
        {t("Skip to main content")}
      </a>
      <Header />
      <main id="main" ref={main}>
        <Outlet />
      </main>
      <Footer />
    </>
  );
}
