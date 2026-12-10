import { Clock3, CreditCard, ShieldCheck, WifiOff } from "lucide-react";
import { useEffect, useState } from "react";
import PaymentSheet from "./PaymentSheet";
import "./membership.css";

// Presentation only: payment status, retry eligibility and access remain server-owned.
export default function PaymentConfirmation({ open, planName, activating = false, onRetry, onClose }) {
  const [slow, setSlow] = useState(false);
  const [offline, setOffline] = useState(() => typeof navigator !== "undefined" && navigator.onLine === false);
  useEffect(() => {
    if (!open) { setSlow(false); return; }
    const timer = setTimeout(() => setSlow(true), 120000);
    const update = () => setOffline(navigator.onLine === false);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => { clearTimeout(timer); window.removeEventListener("online", update); window.removeEventListener("offline", update); };
  }, [open]);
  const retry = Boolean(onRetry) && !activating && !offline;
  const title = activating ? "Activating your membership" : retry ? "Payment not completed" : "Confirming your payment";
  return <PaymentSheet open={open} title="Payment status" variant="center" onClose={onClose}
    footer={<>
      {retry && <button type="button" className="mlm-primary" onClick={onRetry}>Try another payment method</button>}
      <button type="button" className="mlm-secondary" onClick={onClose}>Back to plans</button>
    </>}>
    <div className="mlm-confirmation-content" role="status" aria-live="polite" aria-atomic="true">
      <div className={`mlm-confirmation-symbol${retry ? " is-retry" : ""}`} aria-hidden="true">
        {!retry && <span className="mlm-confirmation-spinner"/>}
        {activating ? <ShieldCheck size={32}/> : retry ? <Clock3 size={30}/> : <CreditCard size={30}/>}
      </div>
      <h3>{title}</h3>
      {planName && <span className="mlm-activated-plan">{planName}</span>}
      <p>{activating ? "Your payment is verified. We're checking that your membership is ready to use." : retry ? "The previous attempt is not complete. You can retry using the existing checkout." : "We are securely checking your payment and will activate your plan as soon as confirmation arrives."}</p>
      {!retry && <div className="mlm-confirmation-track" aria-hidden="true"><span/></div>}
      <div className="mlm-confirmation-time"><Clock3 size={16}/><span>{slow ? "Taking longer than usual. We'll keep checking automatically." : "Usually a few seconds. In some cases it may take 2 minutes or longer."}</span></div>
      {offline && <div className="mlm-confirmation-time"><WifiOff size={17}/><span>You're offline. Checking will resume when your connection returns.</span></div>}
      <div className="mlm-confirmation-safe"><ShieldCheck size={19}/><span>{retry ? "If money was debited, wait for confirmation before retrying." : "Please don't pay again. No manual status check is needed."}</span></div>
      <small>{retry ? "Your existing order status is checked before retrying." : "You can go back or continue using the app. Payment recovery continues on the server."}</small>
    </div>
  </PaymentSheet>;
}
