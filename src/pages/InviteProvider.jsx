import { useParams } from "react-router-dom";
import RequestForm from "./RequestForm.jsx";
export default function InviteProvider() {
  const { id } = useParams();
  return <RequestForm providerId={id} />;
}
