import { Link } from "react-router-dom";
import AuthShell from "../components/AuthShell.jsx";
import { useT } from "../utils/language.js";
export default function ForgotPassword() {
  const t = useT();
  return (
    <AuthShell
      title={t("Forgot your password?")}
      subtitle={t("Password reset is not available yet. Please ask a LENNY administrator for help.")}
      foot={<Link to="/login">{t("← Back to log in")}</Link>}
    />
  );
}
