import { useCallback, useEffect, useRef, useState } from "react";
import { Crown, RefreshCw } from "lucide-react";
import PaymentSheet from "./PaymentSheet";
import { isAppWebView, MEMBERSHIP_WEB_PATH } from "../../services/membershipMode.mjs";
import { canOpenMembership, openMembershipBrowser } from "../../services/membershipHandoff";
import { refreshMembership } from "../../services/refreshMembership";
import "./plans.css";
import "./membership.css";
export default function MembershipPrompt({ open, onClose, onRefresh, service = "premium", browserWelcome = false, onAccess }) {
  const [busy, setBusy] = useState(false), [message, setMessage] = useState("");
  const [showInstructions, setShowInstructions] = useState(false);
  const running = useRef(false), last = useRef(0), generation = useRef(0);
  const instructionsRef = useRef(null);
  const latest = useRef({onRefresh, onClose});
  latest.current = {onRefresh, onClose};
  const close = useCallback(() => latest.current.onClose?.(), []);
  const refresh = useCallback(async () => {
    if (running.current || Date.now() - last.current < 1500) return;
    running.current = true; last.current = Date.now(); setBusy(true); setMessage("");
    const attempt = generation.current;
    try {
      const value = await (latest.current.onRefresh || refreshMembership)();
      if (generation.current === attempt) setMessage(typeof value === "string" ? value : "Membership refreshed. Your current benefits are up to date.");
    } catch (e) { if (generation.current === attempt) setMessage(e?.message || "Could not refresh membership. Please try again."); }
    finally { running.current = false; if (generation.current === attempt) setBusy(false); }
  }, []);
  useEffect(() => {
    generation.current++; setMessage(""); setBusy(false); setShowInstructions(false);
    if (!open || browserWelcome || !isAppWebView()) return;
    const back = () => { if (!running.current) latest.current.onClose?.(); };
    const resume = () => { if (document.visibilityState !== "hidden" && Date.now() - last.current >= 30000) void refresh(); };
    last.current = Date.now();
    window.addEventListener("mlmlive-membership-back", back);
    window.addEventListener("mlmlive-membership-resume", resume);
    document.addEventListener("visibilitychange", resume);
    window.ReactNativeWebView?.postMessage(JSON.stringify({ type: "MEMBERSHIP_MODAL_GUARD", active: true }));
    return () => {
      generation.current++;
      window.removeEventListener("mlmlive-membership-back", back);
      window.removeEventListener("mlmlive-membership-resume", resume);
      document.removeEventListener("visibilitychange", resume);
      window.ReactNativeWebView?.postMessage(JSON.stringify({ type: "MEMBERSHIP_MODAL_GUARD", active: false }));
    };
  }, [open, browserWelcome, refresh]);
  const webWelcome = browserWelcome && !isAppWebView();
  const access = async () => {
    if (!canOpenMembership()) { setShowInstructions(value => !value); return; }
    if (running.current) return;
    running.current = true; setBusy(true); setMessage("");
    try { await openMembershipBrowser(); setMessage("Opening your browser. Return here after activation."); }
    catch (e) { setMessage(e?.message || "Unable to open membership. Please try again."); }
    finally { running.current = false; setBusy(false); }
  };
  useEffect(() => {
    if (open && showInstructions && !webWelcome) {
      const heading = instructionsRef.current;
      heading?.focus({ preventScroll: true });
      heading?.scrollIntoView({ block: "nearest" });
    }
  }, [open, showInstructions, webWelcome]);
  const title = webWelcome ? "Activate Membership" : showInstructions ? "Membership Guide" : "Premium Membership";
  return <PaymentSheet open={open} title={title} onClose={close} busy={busy}
    footer={<>
      {webWelcome ? <button type="button" className="mlm-primary mlm-membership-access" onClick={onAccess}><Crown size={18}/> Access Membership</button> : <>
        <button type="button" className="mlm-primary mlm-membership-access" disabled={busy} aria-expanded={showInstructions} onClick={access}><Crown size={18}/>{showInstructions ? "Back to Membership" : "Access Membership"}</button>
        <button type="button" className="mlm-secondary" disabled={busy} onClick={refresh}><RefreshCw size={18}/>{busy ? "Please wait…" : "Refresh Membership"}</button>
      </>}
      <button type="button" className="mlm-text-button" disabled={busy} onClick={close}>Close</button>
    </>}>
    <div className="mlm-membership-prompt">
      <span className="mlm-membership-crown"><Crown size={34}/></span>
      {!webWelcome && showInstructions ? <div className="mlm-membership-instructions" role="region" aria-labelledby="mlm-membership-guide-heading">
        <h3 id="mlm-membership-guide-heading" ref={instructionsRef} tabIndex={-1}>How to access membership</h3>
        <ol><li>Open your browser and enter our official website address:<span className="mlm-membership-address" dir="ltr">{"app.mlmlive.in" + MEMBERSHIP_WEB_PATH}</span></li><li>Sign in with your existing MLM LIVE account if needed.</li><li>After activating your membership, return to the app and tap Refresh Membership.</li></ol>
      </div> : <>
      <h3>{webWelcome ? "Unlock your premium services" : "Premium Members Only"}</h3>
      <p>{webWelcome ? "Explore our Poster Design and Video Editing memberships." : service === "video" ? "Video editing is available to members with eligible video credits." : service === "poster" ? "This premium design is available to members with an active Poster Design plan." : "Premium services are available to eligible MLM LIVE members."}</p>
      {!webWelcome && <><p>You can activate your membership on our official website using the same MLM LIVE account.</p><small>Already a member? Refresh to see your latest access.</small></>}
      </>}
      {message && <p role="status" aria-live="polite">{message}</p>}
    </div>
  </PaymentSheet>;
}
