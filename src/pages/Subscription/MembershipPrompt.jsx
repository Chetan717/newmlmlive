import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { Crown, RefreshCw } from "lucide-react";
import PaymentSheet from "./PaymentSheet";
import { isAppWebView } from "../../services/membershipMode.mjs";
import { openMembershipBrowser } from "../../services/membershipHandoff";
import { refreshMembership } from "../../services/refreshMembership";
import "./plans.css";
import "./membership.css";
export default function MembershipPrompt({ open, onClose, onRefresh, service = "premium", browserWelcome = false, onAccess }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false), [message, setMessage] = useState("");
  const running = useRef(false), last = useRef(0), generation = useRef(0);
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
    generation.current++; setMessage(""); setBusy(false);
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
    if (running.current) return;
    // Resolve the runtime at the actual tap, not a previous render.
    if (!isAppWebView()) {
      if (browserWelcome && onAccess) onAccess();
      else { close(); navigate("/subscription"); }
      return;
    }
    running.current = true; setBusy(true); setMessage("");
    const attempt = generation.current;
    try { const result = await openMembershipBrowser(); if (generation.current === attempt) setMessage(result?.acknowledged ? "Return here after activation and refresh your membership." : "Browser opening requested. If nothing opens, your installed app may block external membership links."); }
    catch (e) { if (generation.current === attempt) setMessage(e?.message || "Unable to open membership. Please try again."); }
    finally { running.current = false; if (generation.current === attempt) setBusy(false); }
  };
  const title = webWelcome ? "Activate Membership" : "Premium Membership";
  return <PaymentSheet open={open} title={title} onClose={close} busy={busy}
    footer={<>
      {webWelcome ? <button type="button" className="mlm-primary mlm-membership-access" onClick={access}><Crown size={18}/> Access Membership</button> : <>
        <button type="button" className="mlm-primary mlm-membership-access" disabled={busy} onClick={access}><Crown size={18}/>{busy ? "Please wait…" : "Access Membership"}</button>
        <button type="button" className="mlm-secondary" disabled={busy} onClick={refresh}><RefreshCw size={18}/>{busy ? "Please wait…" : "Refresh Membership"}</button>
      </>}
      <button type="button" className="mlm-text-button" disabled={busy} onClick={close}>Close</button>
    </>}>
    <div className="mlm-membership-prompt">
      <span className="mlm-membership-crown"><Crown size={34}/></span>
      <h3>{webWelcome ? "Unlock your premium services" : "Premium Members Only"}</h3>
      <p>{webWelcome ? "Explore our Poster Design and Video Editing memberships." : service === "video" ? "Video editing is available to members with eligible video credits." : service === "poster" ? "This premium design is available to members with an active Poster Design plan." : "Premium services are available to eligible MLM LIVE members."}</p>
      {!webWelcome && <><small>Already a member? Refresh to see your latest access.</small></>}
      {message && <p role="status" aria-live="polite">{message}</p>}
    </div>
  </PaymentSheet>;
}
