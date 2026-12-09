import { useEffect } from "react";

// Content is visible by default; reveal it once without delaying interaction.
export default function useHomeMotion(ref) {
  useEffect(() => {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    if (reduced.matches || !window.IntersectionObserver) return;
    const animations = new Set();
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(({ target, isIntersecting }) => {
        if (!isIntersecting) return;
        observer.unobserve(target);
        const animation = target.animate([
          { opacity: 0.45, transform: "translateY(18px)" },
          { opacity: 1, transform: "translateY(0)" },
        ], { duration: 520, easing: "cubic-bezier(0.23, 1, 0.32, 1)" });
        animations.add(animation);
        animation.finished.then(() => animations.delete(animation), () => animations.delete(animation));
      });
    }, { threshold: 0.12 });
    ref.current?.querySelectorAll(".ways, .providers__card").forEach((el) => observer.observe(el));
    const stop = () => { if (reduced.matches) { observer.disconnect(); animations.forEach((a) => a.cancel()); } };
    reduced.addEventListener("change", stop);
    return () => { observer.disconnect(); animations.forEach((a) => a.cancel()); reduced.removeEventListener("change", stop); };
  }, [ref]);
}
