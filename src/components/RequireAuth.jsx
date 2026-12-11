import { Navigate, Outlet, useLocation } from "react-router-dom";
import useAuth, { homeFor } from "../utils/auth.js";
// Guard for a group of pages. Not logged in: go to login. Wrong role: go to the home of that role. Otherwise show the page.
export default function RequireAuth({ roles }) {
  const [user] = useAuth();
  const location = useLocation();
  if (!user) {
    // Retain the selected trade through login without forwarding unrelated query parameters.
    const category = location.pathname === "/providers" && new URLSearchParams(location.search).get("category");
    const from = category ? `/providers?${new URLSearchParams({ category })}` : location.pathname;
    return <Navigate to="/login" replace state={{ from }} />;
  }
  if (!roles.includes(user.role)) return <Navigate to={homeFor(user.role)} replace />;
  return <Outlet />;
}
