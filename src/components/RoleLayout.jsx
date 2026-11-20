import CustomerLayout from "./CustomerLayout.jsx";
import ProviderLayout from "./ProviderLayout.jsx";
import useAuth from "../utils/auth.js";
export default function RoleLayout() {
  const [user] = useAuth();
  return user && user.role === "provider" ? <ProviderLayout /> : <CustomerLayout />;
}
