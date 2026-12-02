import { useParams } from "react-router-dom";
import RequestForm from "./RequestForm.jsx";
// Page to invite one provider. It is the job form with the provider already chosen.
export default function InviteProvider() {
  const { id } = useParams();
  return <RequestForm providerId={id} />;
}
