import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import AuthShell from "../components/AuthShell.jsx";
import { useT } from "../utils/language.js";
import { verifyEmailToken } from "../utils/auth.js";
export default function VerifyEmail() {
  const t = useT();
  const [params] = useSearchParams();
  const token = params.get("token") || "";
  const [state, setState] = useState(token ? "working" : "bad");
  const [error, setError] = useState("");
  useEffect(() => {
    if (!token) return;
    verifyEmailToken(token).then((r) => {
      if (r.ok) setState("done");
      else {
        setError(r.error);
        setState("bad");
      }
    });
  }, [token]);
  const title =
    state === "done" ? "Email verified" : state === "working" ? "Verifying your email…" : "Could not verify";
  const subtitle =
    state === "done"
      ? "Your email is verified. You can log in now."
      : state === "working"
        ? "Please wait a moment."
        : error || "This verification link is not valid.";
  return <AuthShell title={t(title)} subtitle={t(subtitle)} foot={<Link to="/login">{t("← Back to log in")}</Link>} />;
}
