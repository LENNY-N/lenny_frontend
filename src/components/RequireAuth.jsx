import { Navigate, Outlet, useLocation } from "react-router-dom";
import useAuth, { homeFor } from "../utils/auth.js";
export default function RequireAuth({ roles }) {
  const [user] = useAuth();
  const location = useLocation();
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (!roles.includes(user.role)) return <Navigate to={homeFor(user.role)} replace />;
  return <Outlet />;
}
