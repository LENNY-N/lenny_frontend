import CustomerLayout from "./CustomerLayout.jsx";
import ProviderLayout from "./ProviderLayout.jsx";
import useAuth from "../utils/auth.js";
// Pages shared by both roles (messages, settings) use the provider layout for providers and the customer layout for everyone else.
export default function RoleLayout() {
  const [user] = useAuth();
  return user && user.role === "provider" ? <ProviderLayout /> : <CustomerLayout />;
}
