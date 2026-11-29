import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { Crown, RefreshCw } from "lucide-react";
import PaymentSheet from "./PaymentSheet";
import { isAppWebView } from "../../services/membershipMode.mjs";
import { openMembershipBrowser } from "../../services/membershipHandoff";
import { refreshMembership } from "../../services/refreshMembership";
import { membershipCheckResult } from "../../services/membershipReturn.mjs";
import "./plans.css";
import "./membership.css";
export default function MembershipPrompt({ open, onClose, onRefresh, service = "premium", browserWelcome = false, onAccess }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false), [message, setMessage] = useState("");
  const running = useRef(false), generation = useRef(0), lastResume = useRef(-Infinity), pendingResume = useRef(false);
  const latest = useRef({onRefresh, onClose, service});
  latest.current = {onRefresh, onClose, service};
  const close = useCallback(() => latest.current.onClose?.(), []);
  const run = useCallback(async (openBrowser = false) => {
    if (running.current) return;
    running.current = true; setBusy(true); setMessage("");
    const attempt = generation.current;
    try {
      // Always ask the server on a deliberate refresh, repeat tap or return.
      const value = await (latest.current.onRefresh || refreshMembership)({ fresh: true });
      if (generation.current !== attempt) return;
      const result = membershipCheckResult(value, latest.current.service);
      if (result.active) { pendingResume.current = false; close(); return; }
      setMessage(result.message || "You need to activate Premium Service first.");
      if (openBrowser) await openMembershipBrowser();
    } catch (e) {
      if (generation.current === attempt) setMessage(e?.message || "Could not refresh membership. Please try again.");
    } finally {
      running.current = false;
      if (generation.current === attempt) {
        setBusy(false);
        // A native foreground event can arrive before the browser-open ACK.
        if (pendingResume.current) { pendingResume.current = false; queueMicrotask(() => { if (generation.current === attempt) void run(false); }); }
      }
    }
  }, [close]);
  const refresh = useCallback(() => { void run(false); }, [run]);
  useEffect(() => {
    generation.current++; pendingResume.current = false; lastResume.current = -Infinity; setMessage(""); setBusy(false);
    if (!open || browserWelcome || !isAppWebView()) return;
    const back = () => { if (!running.current) close(); };
    // Coalesce native and DOM foreground notifications, not deliberate taps.
    // No old 30-second delay after a successful purchase.
    const resume = () => {
      if (document.visibilityState === "hidden" || Date.now() - lastResume.current < 1000) return;
      lastResume.current = Date.now();
      if (running.current) pendingResume.current = true; else refresh();
    };
    const visible = () => { if (document.visibilityState === "visible") resume(); };
    window.addEventListener("mlmlive-membership-back", back);
    window.addEventListener("mlmlive-membership-resume", resume);
    document.addEventListener("visibilitychange", visible);
    window.ReactNativeWebView?.postMessage(JSON.stringify({ type: "MEMBERSHIP_MODAL_GUARD", active: true }));
    // Reopening after Close/Cancel must not use a cached inactive membership.
    // Schedule to avoid running twice during React StrictMode effect replay.
    const attempt = generation.current;
    queueMicrotask(() => { if (generation.current === attempt) refresh(); });
    return () => {
      generation.current++; pendingResume.current = false;
      window.removeEventListener("mlmlive-membership-back", back);
      window.removeEventListener("mlmlive-membership-resume", resume);
      document.removeEventListener("visibilitychange", visible);
      window.ReactNativeWebView?.postMessage(JSON.stringify({ type: "MEMBERSHIP_MODAL_GUARD", active: false }));
    };
  }, [open, browserWelcome, refresh, close]);
  const webWelcome = browserWelcome && !isAppWebView();
  const access = async () => {
    if (running.current) return;
    if (!isAppWebView()) {
      if (browserWelcome && onAccess) onAccess();
      else { close(); navigate("/subscription"); }
      return;
    }
    // Already activated? Close the popup; do not issue another login token.
    await run(true);
  };
  const title = webWelcome ? "Activate Membership" : "Premium Membership";
  return <PaymentSheet open={open} title={title} onClose={close} busy={busy}
    footer={<>
      {webWelcome ? <button type="button" className="mlm-primary mlm-membership-access" onClick={access}><Crown size={18}/> Access Membership</button> : <>
        <button type="button" className="mlm-primary mlm-membership-access" disabled={busy} onClick={access}><Crown size={18}/>{busy ? "Please wait…" : "Access Membership"}</button>
        <button type="button" className="mlm-secondary" disabled={busy} onClick={refresh}><RefreshCw size={18}/>Refresh Membership</button>
      </>}
      <button type="button" className="mlm-text-button" disabled={busy} onClick={close}>Close</button>
    </>}>
    <div className="mlm-membership-prompt">
      <span className="mlm-membership-crown"><Crown size={34}/></span>
      <h3>{webWelcome ? "Unlock your premium services" : "Premium Members Only"}</h3>
      <p>{webWelcome ? "Explore our Poster Design and Video Editing memberships." : service === "video" ? "Video editing is available to members with eligible video credits." : service === "poster" ? "This premium design is available to members with an active Poster Design plan." : "Premium services are available to eligible MLM LIVE members."}</p>
      {!webWelcome && <small>Already a member? Refresh to see your latest access.</small>}
      {message && <p className="mlm-membership-warning" role="status" aria-live="polite">{message}</p>}
    </div>
  </PaymentSheet>;
}
