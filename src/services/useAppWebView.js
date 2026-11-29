import { useEffect, useState } from "react";
import { isAppWebView } from "./membershipMode.mjs";

// Local-only bounded checks for Android's asynchronously injected bridge.
// No requests, persistent polling, or changes to entitlement data.
export function useAppWebView() {
  const [detected, setDetected] = useState(() => isAppWebView());
  useEffect(() => {
    if (detected) return;
    const check = () => { if (isAppWebView()) setDetected(true); };
    check();
    const timers = [50, 150, 500, 1000, 2000, 4000].map(ms => setTimeout(check, ms));
    window.addEventListener("load", check);
    window.addEventListener("focus", check);
    window.addEventListener("mlmlive-membership-resume", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      timers.forEach(clearTimeout);
      window.removeEventListener("load", check);
      window.removeEventListener("focus", check);
      window.removeEventListener("mlmlive-membership-resume", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [detected]);
  return detected || isAppWebView();
}
