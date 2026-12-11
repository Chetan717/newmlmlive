import { migrateStoredProfileAssetsToR2 } from "./utils/profileR2Urls";
import { StrictMode, useEffect } from "react";
import { Toast, toast } from "@heroui/react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.jsx";
import { BrowserRouter, Routes, Route } from "react-router";
import { GeneralContext } from "./Context/GeneralContext.jsx";
import { AppLanguageProvider } from "./i18n/AppLanguageContext.jsx";
import { ErrorBoundary, OnlineProvider } from "./components/ErrorBoundary.jsx";
import { AuthProvider } from "./Auth/AuthContext.jsx";
import { SelectedCompanyProvider } from "./Context/SelectedCompanyContext.jsx";
import DownloadConfetti from "./components/DownloadConfetti.jsx";
import { installModalKeyboardGuard } from "./utils/modalKeyboard.js";
import { installGlobalReferralCapture } from "./utils/referralCode.js";
// import ScrollToTop from "./Pages/ScrollToTop.js";

import "./pages/Subscription/membershipLoading.css";
import { completeMembershipHandoff,finishHandoffNavigation } from "./services/membershipHandoff";

installGlobalReferralCapture();

function GlobalToastController() {
  useEffect(() => {
    const queue = toast.getQueue();
    const timers = new Map<string, ReturnType<typeof setTimeout>>();

    const syncToastTimers = () => {
      const visibleKeys = new Set(
        queue.visibleToasts.map((item) => String(item.key)),
      );

      queue.visibleToasts.forEach((item) => {
        const key = String(item.key);

        if (!timers.has(key)) {
          const timer = setTimeout(() => {
            toast.close(key);
            timers.delete(key);
          }, 2000);

          timers.set(key, timer);
        }
      });

      timers.forEach((timer, key) => {
        if (!visibleKeys.has(key)) {
          clearTimeout(timer);
          timers.delete(key);
        }
      });
    };

    const unsubscribe = queue.subscribe(syncToastTimers);
    syncToastTimers();

    return () => {
      unsubscribe();
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  return null;
}

function GlobalKeyboardController() {
  useEffect(() => {
    const dismissKeyboard = () => {
      const activeElement = document.activeElement;
      if (
        activeElement instanceof HTMLElement &&
        activeElement.matches(
          "input, textarea, select, [contenteditable='true']",
        )
      ) {
        activeElement.blur();
      }
    };

    // Covers submit buttons as well as the mobile keyboard's Go/Next/arrow
    // action when it triggers a native form submission.
    const handleSubmit = () => dismissKeyboard();

    // Some mobile WebViews send Enter to React handlers without dispatching a
    // native submit event. Keep textarea/contenteditable multi-line behavior.
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.key === "Enter" &&
        event.target instanceof HTMLInputElement
      ) {
        dismissKeyboard();
      }
    };

    document.addEventListener("submit", handleSubmit, true);
    document.addEventListener("keydown", handleKeyDown, true);

    return () => {
      document.removeEventListener("submit", handleSubmit, true);
      document.removeEventListener("keydown", handleKeyDown, true);
    };
  }, []);

  return null;
}

function ModalKeyboardController() {
  useEffect(() => installModalKeyboardGuard(), []);
  return null;
}

function mountApplication() {
migrateStoredProfileAssetsToR2();
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ErrorBoundary>
      <OnlineProvider>
        <GeneralContext>
          <AppLanguageProvider>
          <GlobalToastController />
          <GlobalKeyboardController />
          <ModalKeyboardController />
          <DownloadConfetti />

          <Toast.Provider
            placement="top"
            maxVisibleToasts={1}
            width="min(92vw, 380px)"
          />
          <BrowserRouter>
            <AuthProvider>
              <SelectedCompanyProvider>
                {/* <ScrollToTop /> */}
                <Routes>
                  <Route path="/*" element={<App />} />
                </Routes>
              </SelectedCompanyProvider>
            </AuthProvider>
          </BrowserRouter>
          </AppLanguageProvider>
        </GeneralContext>
      </OnlineProvider>
    </ErrorBoundary>
  </StrictMode>,
);

}
function renderHandoffIssue(error: unknown) {
  const root = document.getElementById('root')!;
  root.replaceChildren();

  const message = String((error as { message?: string } | null)?.message || '').toLowerCase();
  const isConflict = message.includes('browser account changed') || message.includes('another account') || message.includes('different account') || message.includes('protect both accounts');
  const isExpired = message.includes('link is unavailable') || message.includes('expired') || message.includes('new link');

  const shell = document.createElement('main');
  shell.style.cssText = 'min-height:100vh;background:#f5f9ff;display:flex;align-items:center;justify-content:center;padding:20px;font-family:Inter,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;';

  const card = document.createElement('section');
  card.style.cssText = 'width:min(100%,430px);background:#fff;border-radius:28px;padding:32px 24px;box-shadow:0 18px 50px rgba(21,51,98,.12);text-align:center;border:1px solid rgba(47,128,234,.10);';

  const logo = document.createElement('img');
  logo.src = '/mlmboo2l.png';
  logo.alt = 'MLM LIVE';
  logo.style.cssText = 'width:76px;height:76px;object-fit:contain;display:block;margin:0 auto 18px;';

  const brand = document.createElement('div');
  brand.textContent = 'MLM LIVE';
  brand.style.cssText = 'font-size:18px;font-weight:800;letter-spacing:.12em;color:#12315a;margin-bottom:8px;';

  const badge = document.createElement('div');
  badge.textContent = 'SECURE ACCOUNT ACCESS';
  badge.style.cssText = 'display:inline-flex;align-items:center;justify-content:center;padding:10px 18px;border-radius:999px;background:#eef5ff;color:#2f80ea;font-size:12px;font-weight:800;letter-spacing:.12em;margin-bottom:24px;';

  const title = document.createElement('h1');
  title.textContent = isConflict ? 'Access Membership' : isExpired ? 'Session expired' : 'Unable to continue';
  title.style.cssText = 'margin:0 0 12px;font-size:34px;line-height:1.15;font-weight:800;color:#12315a;';

  const summary = document.createElement('p');
  summary.textContent = isConflict ? 'Return to the MLM LIVE app and tap Access Membership again.' : isExpired ? 'Please open the membership flow again from the app.' : 'Return to the MLM LIVE app and open a fresh membership link.';
  summary.style.cssText = 'margin:0 auto 24px;max-width:320px;color:#52637a;font-size:17px;line-height:1.7;';

  const button = document.createElement('a');
  button.href = 'expomlm:///';
  button.style.cssText = 'display:flex;align-items:center;justify-content:center;gap:10px;width:100%;height:58px;border-radius:18px;background:#2f80ea;color:#fff;text-decoration:none;font-size:20px;font-weight:800;box-shadow:0 16px 30px rgba(47,128,234,.26);';
  button.textContent = 'Back to MLM LIVE app';

  card.append(logo, brand, badge, title, summary, button);
  shell.append(card);
  root.append(shell);
}

async function startApplication() {
  if (window.location.pathname === '/auth/continue') {
    const bridgeWindow = window as Window & { __MLMLIVE_HANDOFF__?: string };
    const token = bridgeWindow.__MLMLIVE_HANDOFF__ || '';
    delete bridgeWindow.__MLMLIVE_HANDOFF__;
    const root = document.getElementById('root')!;
    const loading = document.createElement('main');
    loading.className = 'mlm-handoff-loading';
    const status = document.createElement('p');
    status.className = 'mlm-wait-row';
    status.setAttribute('role', 'status');
    const ring = document.createElement('span');
    ring.className = 'mlm-wait-ring';
    ring.setAttribute('aria-hidden', 'true');
    status.append(ring, 'Opening your membership securely…');
    loading.append(status);
    root.replaceChildren(loading);
    try {
      await completeMembershipHandoff(token);
      try { localStorage.setItem('onboardingDone','1'); } catch {}
      finishHandoffNavigation();
    } catch (error) {
      renderHandoffIssue(error);
      return;
    }
  }
  mountApplication();
}
void startApplication();
