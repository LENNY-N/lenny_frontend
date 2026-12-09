// Only route administrators to screens supported by admin APIs.
export function notificationDestination(notification, role) {
  const type=notification.relatedEntityType; const id=notification.relatedEntityId;
  if(role==="admin") {
    if(id && type==="VERIFICATION") return `/admin/verifications?verificationId=${encodeURIComponent(id)}`;
    if(id && (type==="USER" || type==="ACCOUNT")) return `/admin/accounts/${encodeURIComponent(id)}`;
    if(id && type==="SUPPORT_CASE") return `/admin/support?caseId=${encodeURIComponent(id)}`;
    if(type==="REPORT") return "/admin/reports";
    return null;
  }
  if(type==="CONVERSATION" && id) return `/messages?c=${id}`;
  if(type==="VERIFICATION") return "/settings";
  if(role==="provider") return "/provider/jobs";
  if((type==="REQUEST" || type==="SERVICE_REQUEST") && id) return `/jobs/${id}`;
  return "/jobs";
}
