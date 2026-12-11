import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { Crown, RefreshCw, Smartphone, Download } from "lucide-react";
import PaymentSheet from "./PaymentSheet";
import { isAppWebView } from "../../services/membershipMode.mjs";
import { openMembershipBrowser } from "../../services/membershipHandoff";
import { refreshMembership } from "../../services/refreshMembership";
import { membershipCheckResult } from "../../services/membershipReturn.mjs";
import { membershipUpdateRequired, openMembershipUpdate, MEMBERSHIP_UPDATE_URL } from "../../services/membershipVersionGate.mjs";
import "./plans.css";
import "./membership.css";
export default function MembershipPrompt({ open, onClose, onRefresh, service = "premium", browserWelcome = false, onAccess }) {
  const navigate = useNavigate();
  const [phase, setPhase] = useState("");
  const busy = Boolean(phase);
  const [message, setMessage] = useState("");
  const [updateRequired, setUpdateRequired] = useState(false);
  const running = useRef(false), generation = useRef(0), lastResume = useRef(-Infinity), pendingResume = useRef(false);
  const manualOpen = useRef(null);
  const latest = useRef({onRefresh, onClose, service});
  latest.current = {onRefresh, onClose, service};
  const close = useCallback(() => { generation.current++; manualOpen.current = null; latest.current.onClose?.(); }, []);
  const run = useCallback(async (openBrowser = false) => {
    if (running.current) return;
    manualOpen.current = null; running.current = true; setPhase("Checking membership…"); setMessage("");
    const attempt = generation.current;
    try {
      // Always ask the server on a deliberate refresh, repeat tap or return.
      // A slow entitlement read must not strand the app on this sheet. The
      // browser and payment backend verify membership again before purchase.
      let timer;
      let value;
      try {
        value = await Promise.race([
          (latest.current.onRefresh || refreshMembership)({ fresh: true }),
          new Promise((_, reject) => { timer = setTimeout(() => reject(new Error("Membership check is taking longer. Tap Access Membership to continue.")), 4000); }),
        ]);
      } catch (error) {
        if (!openBrowser) throw error;
      } finally { clearTimeout(timer); }
      if (generation.current !== attempt) return;
      const result = value == null && openBrowser ? { active: false } : membershipCheckResult(value, latest.current.service);
      if (result.active) { pendingResume.current = false; close(); return; }
      setMessage(result.message || "You need to activate Premium Service first.");
      if (openBrowser) {
        if (membershipUpdateRequired()) { setUpdateRequired(true); return; }
        setMessage("");
        setPhase("Opening secure browser…");
        const launch = await openMembershipBrowser(() => generation.current === attempt);
        if (generation.current !== attempt) return;
        manualOpen.current = launch?.openFromTap || null;
        setMessage(manualOpen.current ? "If your browser hasn't opened, tap Open in browser below." : "Browser requested. Return here after finishing in your browser.");
      }
    } catch (e) {
      if (generation.current === attempt) setMessage(e?.message || "Could not refresh membership. Please try again.");
    } finally {
      if (generation.current === attempt) {
        running.current = false;
        setPhase("");
        // A native foreground event can arrive before the browser-open ACK.
        if (pendingResume.current) { pendingResume.current = false; queueMicrotask(() => { if (generation.current === attempt) void run(false); }); }
      }
    }
  }, [close]);
  const refresh = useCallback(() => { void run(false); }, [run]);
  useEffect(() => {
    generation.current++; running.current = false; manualOpen.current = null; pendingResume.current = false; lastResume.current = -Infinity; setMessage(""); setPhase(""); setUpdateRequired(false);
    if (!open || browserWelcome || !isAppWebView()) return;
    const back = close;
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
      if (browserWelcome && onAccess) {
        const attempt = generation.current;
        running.current = true;
        setPhase("Opening plans…");
        try { await onAccess(); }
        catch { if (generation.current === attempt) setMessage("Could not open plans. Please try again."); }
        finally { if (generation.current === attempt) { running.current = false; setPhase(""); } }
      }
      else { close(); navigate("/subscription"); }
      return;
    }
    // Block unsupported Android builds before any token or refresh request.
    if (membershipUpdateRequired()) { setUpdateRequired(true); return; }
    // Already activated? Close the popup; do not issue another login token.
    if (manualOpen.current) {
      const launch = manualOpen.current;
      manualOpen.current = null;
      try { launch(); setMessage("If the browser did not open, update MLM LIVE and try again."); }
      catch (error) { setMessage(error.message); }
      return;
    }
    await run(true);
  };
  // Reuse the existing modal rather than stacking two focus traps.
  const backToMembership = () => setUpdateRequired(false);
  if (updateRequired && !webWelcome) return <PaymentSheet open={open} title="Update Required" variant="center" onClose={backToMembership} busy={busy}
    footer={<>
      <a className="mlm-primary mlm-go-to-app" href={MEMBERSHIP_UPDATE_URL} onClick={openMembershipUpdate}><Download size={19}/> Update App</a>
      <button type="button" className="mlm-stay-web" disabled={busy} onClick={backToMembership}>Not Now</button>
    </>}>
    <div className="mlm-activated-content mlm-membership-update-content">
      <img className="mlm-activated-logo" src="/mlmboo2l.png" alt="MLM LIVE" width="54" height="54"/>
      <span className="mlm-activated-check"><Smartphone size={34}/></span>
      <h3>Update your app</h3>
      <p>You need to update the app to access this feature.</p>
      <p className="mlm-activated-note">Install the latest version of MLM LIVE from Google Play, then try again.</p>
      <small className="mlm-app-return-help">If the store does not open, search for MLM LIVE in Google Play.</small>
    </div>
  </PaymentSheet>;
  const title = webWelcome ? "Activate Membership" : "Premium Membership";
  return <PaymentSheet open={open} title={title} onClose={close}
    footer={<>
      
        <button type="button" className="mlm-primary mlm-membership-access" disabled={busy} onClick={access}>{busy ? <span className="mlm-wait-ring" aria-hidden="true"/> : <Crown size={18}/>}<span role="status">{busy ? phase : manualOpen.current ? "Open in browser" : "Access Membership"}</span></button>
        {!webWelcome && <button type="button" className="mlm-secondary" disabled={busy} onClick={refresh}><RefreshCw size={18}/>Refresh Membership</button>}
      <button type="button" className="mlm-text-button" onClick={close}>Close</button>
    </>}>
    <div className="mlm-membership-prompt">
      <span className="mlm-membership-crown"><Crown size={34}/></span>
      <h3>{webWelcome ? "Unlock your premium services" : "Premium Members Only"}</h3>
      <p>{webWelcome ? "Explore our Poster Design and Video Editing memberships." : service === "video" ? "Video editing is available to members with eligible video credits." : service === "poster" ? "This premium design is available to members with an active Poster Design plan." : "Premium services are available to eligible MLM LIVE members."}</p>
      {!webWelcome && <small>Already a member? Refresh to see your latest access.</small>}
      {!busy && message && <p className="mlm-membership-warning" role="status" aria-live="polite">{message}</p>}
    </div>
  </PaymentSheet>;
}
