import { useEffect, useState } from "react";
import { CheckCircle2, Smartphone } from "lucide-react";
import PaymentSheet from "./PaymentSheet";
import { APP_RETURN_URL, scheduleAutomaticAppReturn } from "../../services/membershipReturn.mjs";
import "./membership.css";
export default function MembershipActivated({open, result, onClose}) {
  const [attempted, setAttempted] = useState(false);
  useEffect(() => { if (!open) setAttempted(false); }, [open]);
  // Only mounted after the live purchase and its active grant are verified.
  useEffect(() => {
    if (!open || !result?.purchaseId) return;
    return scheduleAutomaticAppReturn(window);
  }, [open, result?.purchaseId]);
  return <PaymentSheet open={open} title="Membership activated" variant="center" onClose={onClose}
    footer={<>
      <a href={APP_RETURN_URL} onClick={() => setAttempted(true)} className="mlm-primary mlm-go-to-app"><Smartphone size={19}/> Go To App</a>
      <button type="button" className="mlm-stay-web" onClick={onClose}>Stay On Web Version</button>
      {attempted && <small className="mlm-app-return-help" role="status">If the app does not open, return to MLM LIVE from your phone.</small>}
    </>}>
    <div className="mlm-activated-content">
      <img className="mlm-activated-logo" src="/mlmboo2l.png" alt="MLM LIVE" width="60" height="60"/>
      <span className="mlm-activated-check"><CheckCircle2 size={38} strokeWidth={1.8}/></span>
      <h3>You're all set!</h3>
      <p>Your payment is verified and your membership is active.</p>
      {result?.plan?.PlanName && <span className="mlm-activated-plan">{result.plan.PlanName}</span>}
      <p className="mlm-activated-note">Continue in the app to enjoy your premium benefits.</p>
    </div>
  </PaymentSheet>;
}
