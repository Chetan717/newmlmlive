import { membershipAccountMatches } from "../../services/membershipAccount.mjs";
import { paymentNow } from "../../services/paymentClock.mjs";
import { watchPayment } from "../../services/watchPayment.mjs";
import { isAppWebView } from "../../services/membershipMode.mjs";
import MembershipPrompt from "./MembershipPrompt";
import MembershipActivated from "./MembershipActivated";
import { checkoutStatus, checkoutExitNotice } from "../../services/checkoutStatus.mjs";
import PaymentConfirmation from "./PaymentConfirmation";
import { isVerifiedActivePurchase, shouldShowActivationPopup } from "../../services/membershipReturn.mjs";
import { useAppWebView } from "../../services/useAppWebView";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  CalendarDays,
  ShieldCheck,
  ChevronRight,
  Clock,
  Crown,
  Download,
  History,
  Image,
  RefreshCw,
  Video,
  X,
} from "lucide-react";
import { useLocation, useNavigate } from "react-router";
import PaymentSheet from "./PaymentSheet";
import { useAuth } from "../../Auth/AuthContext";
import { payments, paymentMessage } from "../../services/paymentService";
import { plansTabVisibility } from "../../services/plansTabVisibility.mjs";
import { isPaid, serviceLabel, terminalPaymentStatus } from "../../services/paymentClientCore.mjs";
import { CheckoutModal } from "./CheckoutModal";
import { PlanModal } from "./PlanModal";
import {
  dateLabel,
  eligiblePlans,
  grantAvailable,
  money,
} from "./planState.mjs";
import "./plans.css";
import PlanBanner from "./PlanBanner";

function PlanCard({ plan, onChoose, priority = false }) {
  const kind = plan.serviceType || "poster";
  const combo = kind === "combo";
  const amount = money(plan.amountPaise ?? Math.round(Number(plan.PlanAmount) * 100));
  const description = combo ? "Poster Design + Video Editing in one plan." : kind === "video" ? "Get your videos professionally edited." : "Create and download professional posters.";
  return (
    <article className={`mlm-plan-card mlm-banner-card mlm-plan-${kind} ${combo ? "mlm-plan-featured" : ""}`}>
      <div className="mlm-banner-wrap">
        <PlanBanner plan={plan} priority={priority}/>
        {combo && <span className="mlm-combo-label"><Crown size={12}/> Combo benefits</span>}
      </div>
      <div className="mlm-banner-body">
        <h3>{plan.PlanName}</h3>
        <p className="mlm-banner-description">{description}</p>
        <div className="mlm-clean-benefits">
          {kind !== "video" && <span><Image size={14}/>{plan.unlimitedDownloads ? "Unlimited posters" : `${plan.downloads || 0} poster downloads`}</span>}
          {kind !== "poster" && <span><Video size={14}/>{plan.videoCredits == null ? "Video service access" : `${plan.videoCredits} video credits`}</span>}
        </div>
        <div className="mlm-banner-footer">
          <div className="mlm-banner-price"><strong>{amount}</strong><span className="mlm-duration-pill">{plan.Day_value} days</span></div>
          <button type="button" className="mlm-compact-buy mlm-compact-buy-featured" aria-label={`Buy ${plan.PlanName}`} onClick={() => onChoose(plan)}>Buy Now <ChevronRight size={15}/></button>
        </div>
      </div>
    </article>
  );
}
function ActiveCard({ grants, purchasedPlan, onInvoice, invoiceBusy }) {
  const first = grants[0];
  const kind = purchasedPlan?.serviceType || (grants.length > 1 ? "combo" : first.serviceType || "poster");
  const now = paymentNow();
  const scheduled = grants.every(g => g.startsAtMs > now);
  const name = first.planName || purchasedPlan?.PlanName || "Active plan";
  return (
    <article className={`mlm-active-card mlm-banner-active mlm-active-${kind}`}>
      <PlanBanner plan={purchasedPlan || {PlanName: name}} kind={kind}/>
      <div className="mlm-banner-body">
        <div className="mlm-active-title"><h3>{name}</h3><span className={`mlm-tag ${scheduled ? "is-scheduled" : "is-active"}`}>{scheduled ? "Scheduled" : "Active"}</span></div>
        <div className="mlm-active-facts">
          {grants.map(g => <div className="mlm-active-fact" key={`date-${g.serviceType || "poster"}`}><CalendarDays size={15}/><span>{grants.length > 1 ? `${serviceLabel(g.serviceType)} · ` : ""}{g.startsAtMs > now ? "Starts on" : "Valid till"}</span><strong>{dateLabel(g.startsAtMs > now ? g.startsAtMs : g.expiresAtMs)}</strong></div>)}
          <div className="mlm-active-fact"><ShieldCheck size={15}/><span>Access type</span><strong>{serviceLabel(grants.length > 1 ? "combo" : first.serviceType)}</strong></div>
          {grants.map(g => {const poster = (g.serviceType || "poster") === "poster";return <div className="mlm-active-fact" key={`credits-${g.serviceType || "poster"}`}>{poster ? <Image size={15}/> : <Video size={15}/>}<span>{poster ? "Poster downloads" : "Video credits"}</span><strong>{poster ? (g.unlimitedDownloads ? "Unlimited" : `${g.remainingDownloads} left`) : (g.remainingCredits == null ? "Period access" : `${Math.max(0,g.remainingCredits-(g.reservedVideoCredits||0))} left`)}</strong></div>;})}
        </div>
        <div className="mlm-clean-active-actions">
          <button type="button" className="mlm-active-invoice" aria-label="Download invoice" onClick={() => onInvoice(first.purchaseId)} disabled={Boolean(invoiceBusy)}><Download size={13}/>{invoiceBusy === first.purchaseId ? "Preparing…" : "Invoice"}</button>
        </div>
      </div>
    </article>
  );
}
export default function MainSubscription() {
  const { user } = useAuth();
  if (!membershipAccountMatches(user?.uid)) return (
    <section className="mlm-plans mlm-plans-content">
      <p role="alert" className="mlm-notice mlm-error">Your browser account changed. Open Access Membership again from the MLM LIVE app.</p>
      <a className="mlm-primary" href="expomlm:///">Back to MLM LIVE app</a>
    </section>
  );
  return <AccountSubscription key={user?.uid || "signed-out"} />;
}
function AccountSubscription() {
  const location = useLocation();
  const navigate = useNavigate();
  const appOnly = useAppWebView();
  const { user } = useAuth(),
    uid = user?.uid,
    owner = useRef(uid),
    epoch = useRef(0);
  owner.current = uid;
  const [returnSuccess, setReturnSuccess] = useState(null);
  const activationCandidate = useRef(null);
  const backgroundPayment = useRef(true);
  const shownActivations = useRef(new Set());
  const dismissReturn = useCallback(() => setReturnSuccess(null), []);
  const [showPremiumPrompt, setShowPremiumPrompt] = useState(false);
  const [showMembership, setShowMembership] = useState(false);
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get("showMembership") !== "1" || !uid) return;
    // Handoff already authenticated the user. Consume the flag without
    // interrupting the subscription page with a second membership prompt.
    params.delete("showMembership");
    navigate(location.pathname + (params.size ? "?" + params.toString() : "") + location.hash, { replace: true, state: location.state });
  }, [location, navigate, uid]);
  useEffect(() => {
    if (!location.state?.premiumPoster) return;
    if (isAppWebView()) setShowMembership(true); else setShowPremiumPrompt(true);
    const { premiumPoster, ...state } = location.state;
    navigate(location.pathname + location.search + location.hash, { replace: true, state });
  }, [location, navigate]);
  const closePremiumPrompt = useCallback(() => setShowPremiumPrompt(false), []);
  const [catalog, setCatalog] = useState({
      plans: [],
      mode: "",
      suggestedCoupon: "",
    }),
    [data, setData] = useState({ items: [], entitlement: null, cursor: null });
  const [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [view, setView] = useState("plans"),
    [outcome, setOutcome] = useState(null);
  const [selected, setSelected] = useState(null),
    [details, setDetails] = useState(false),
    [checkout, setCheckout] = useState(false),
    [pending, setPending] = useState(null);
  const [invoiceBusy, setInvoiceBusy] = useState(""),
    [notice, setNotice] = useState(""),
    [legacy, setLegacy] = useState(null),
    [legacyBusy, setLegacyBusy] = useState(false);
  const checkoutNumber = useRef(0);
  const renderedCheckout = checkoutNumber.current;
  const resultPaid = isPaid(outcome);
  const resultPending = Boolean(outcome && !terminalPaymentStatus.has(outcome.status));
  const needsActivationRefresh = view === "result" && resultPaid && outcome.mode === "live" &&
    !isVerifiedActivePurchase(outcome, data.entitlement) && !appOnly;
  const confirmationOpen = !appOnly && !checkout && !returnSuccess && view === "result" &&
    Boolean(pending || resultPending || needsActivationRefresh);
  const hidePlans = confirmationOpen || (!appOnly && checkout && Boolean(pending || resultPending));
  const confirmationResult = resultPending ? outcome : pending?.checkout;
  const pendingResult = pending?.checkout || (outcome?.purchaseId && outcome.purchaseId === pending?.purchaseId ? outcome : null)
    || { status: "awaiting_order", plan: pending?.plan, requestId: pending?.requestId };
  const pendingLabel = checkoutStatus(pendingResult);
  const retryConfirmation = !needsActivationRefresh && (confirmationResult?.retryAllowed || confirmationResult?.retryDraft);

  const dismissConfirmation = useCallback(() => {
    backgroundPayment.current = true;
    activationCandidate.current = null;
    setReturnSuccess(null);
    setCheckout(false);
    setDetails(false);
    setView("plans");
  }, []);

  // One same-URL history entry supports Back through the checkout stack.
  // If native injection arrives after mount, immediately close purchase-only UI.
  useEffect(() => {
    if (!appOnly) return;
    setDetails(false);
    setCheckout(false);
    setShowPremiumPrompt(false);
    setReturnSuccess(null);
  }, [appOnly]);
  const internalBackRef = useRef(null);
  const internalActive = !appOnly && (checkout || details || showPremiumPrompt || returnSuccess || confirmationOpen || view !== "plans");
  internalBackRef.current = { active: internalActive, checkout, back: () => {
    if (confirmationOpen) { dismissConfirmation(); return; }
    if (returnSuccess) setReturnSuccess(null);
    else if (checkout) window.dispatchEvent(new Event("mlmlive-payment-back"));
    else if (details) setDetails(false);
    else if (showPremiumPrompt) setShowPremiumPrompt(false);
    else dismissConfirmation();
  }};
  useEffect(() => {
    const back = () => { if (!internalBackRef.current?.active) return; internalBackRef.current.back(); };
    const nativeBack = () => { if (internalBackRef.current?.active && !internalBackRef.current.checkout) back(); };
    window.addEventListener("mlmlive-payment-back", nativeBack);
    return () => window.removeEventListener("mlmlive-payment-back", nativeBack);
  }, []);
  useEffect(() => {
    if (!internalActive) {
      if (window.history.state?.mlmPaymentInternal) window.history.back();
      return;
    }
    const page = window.location.pathname;
    const push = () => window.history.pushState({ ...window.history.state, mlmPaymentInternal: true }, "", window.location.href);
    if (!window.history.state?.mlmPaymentInternal) push();
    const pop = () => {
      if (window.location.pathname !== page || !internalBackRef.current?.active || window.history.state?.mlmPaymentInternal) return;
      push();
      internalBackRef.current.back();
    };
    window.addEventListener("popstate", pop);
    return () => {
      window.removeEventListener("popstate", pop);
    };
  }, [internalActive]);
  const checkoutOpenRef = useRef(checkout);
  checkoutOpenRef.current = checkout;
  const outcomeRef = useRef(outcome);
  outcomeRef.current = outcome;
  const [historyBusy, setHistoryBusy] = useState(false);
  const historyInFlight = useRef(false), historyLoaded = useRef(false);
  const reload = useCallback(
    async (force = false) => {
      if (!uid) {
        setLoading(false);
        setError("Sign in to view app plans.");
        return false;
      }
      const n = ++epoch.current;
      if (force) payments.invalidate();
      setLoading(true);
      setError("");
      let success = false;
      try {
        let c = await payments.catalog(force);
        if (owner.current !== uid || epoch.current !== n) return;
        // The browser and Android WebView have separate storage. Reconcile the
        // server's checkout on entry/refresh, not just the local pending banner.
        // Do not close an order or interfere with an interactive checkout.
        let resolved = null;
        if (!checkoutOpenRef.current) {
          resolved = payments.syncCatalog(c);
          const previous = outcomeRef.current;
          if (!resolved && previous?.purchaseId && !terminalPaymentStatus.has(previous.status) &&
              c.latestCheckout?.purchaseId === previous.purchaseId && terminalPaymentStatus.has(c.latestCheckout.status)) {
            resolved = c.latestCheckout;
          }
          const id = payments.readPending()?.purchaseId ||
            (previous?.purchaseId && !terminalPaymentStatus.has(previous.status) ? previous.purchaseId : null);
          if (!resolved && id) {
            try {
              const status = payments.savedStatusEnabled ? await payments.observeStatus(id) : await payments.statusFor(id, false);
              if (terminalPaymentStatus.has(status?.status)) resolved = status;
              else if (previous?.purchaseId === id) setOutcome(status);
            } catch (e) {
              // Provider/network errors must preserve the recovery record.
              if (owner.current === uid && epoch.current === n) setNotice(paymentMessage(e));
            }
          }
          if (owner.current !== uid || epoch.current !== n) return;
          if (isPaid(resolved)) {
            // The first catalog read may have preceded settlement. Refresh the
            // ledger once before showing success or unlocking plan benefits.
            payments.invalidate();
            c = await payments.catalog(true);
            if (owner.current !== uid || epoch.current !== n) return;
          }
        }
        setCatalog(c);
        setData(old => ({ ...old, entitlement: c.entitlement, entitlementOwner: uid, entitlementEpoch: n }));
        plansTabVisibility.fromEntitlement(uid, c.entitlement);
        historyLoaded.current = false;
        if (!payments.readPending() && c.pendingCheckout && c.pendingCheckout.purchaseId !== resolved?.purchaseId) payments.remember(c.pendingCheckout);
        setPending(isAppWebView() && !payments.readPending()?.purchaseId ? null : payments.readPending());
        if (resolved && !checkoutOpenRef.current) {
          setNotice("");
          if (isPaid(resolved)) {
            plansTabVisibility.fromPayment(uid, resolved);
            setOutcome(resolved);
            if (isAppWebView()) setView("plans");
            else if (backgroundPayment.current) {
              activationCandidate.current = null;
              setNotice("Payment verified. Check My plans for the updated status.");
            } else {
              activationCandidate.current = { uid, purchaseId: resolved.purchaseId, minEpoch: n };
              setView("result");
            }
          } else if (outcomeRef.current?.purchaseId === resolved.purchaseId) {
            setOutcome(resolved);
          }
        }
        success = c.entitlement || false;
      } catch (e) {
        if (owner.current === uid && epoch.current === n) setError(paymentMessage(e));
      }
      if (owner.current !== uid || epoch.current !== n) return;
      setLoading(false);
      return success;
    },
    [uid],
  );
  useEffect(() => {
    historyLoaded.current = false;
    historyInFlight.current = false;
    setHistoryBusy(false);
    setCatalog({ plans: [], mode: "", suggestedCoupon: "" });
    setData({ items: [], entitlement: null, cursor: null });
    setLegacy(null);
    setOutcome(null);
    activationCandidate.current = null;
    backgroundPayment.current = true;
    setReturnSuccess(null);
    setView("plans");
    setDetails(false);
    setCheckout(false);
    setSelected(null);
    setPending(null);
    setNotice("");
    setInvoiceBusy("");

    void reload();
    return () => {
      epoch.current++;
    };
  }, [uid, reload]);
  useEffect(() => {
    let last = 0;
    const resume = () => {
      if (
        document.visibilityState === "hidden" ||
        checkout || payments.readPending() || showMembership ||
        Date.now() - last < (payments.readPending()?.purchaseId || (outcomeRef.current && !terminalPaymentStatus.has(outcomeRef.current.status)) ? 1500 : 30000)
      )
        return;
      last = Date.now();
      void reload(true);
    };
    window.addEventListener("focus", resume);
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("mlmlive-membership-resume", resume);
    return () => {
      window.removeEventListener("focus", resume);
      document.removeEventListener("visibilitychange", resume);
      window.removeEventListener("mlmlive-membership-resume", resume);
    };
  }, [reload, checkout, showMembership]);
  useEffect(() => {
    const next = (data.entitlement?.grants || [])
      .flatMap((g) => [g.startsAtMs, g.expiresAtMs])
      .filter((t) => t > paymentNow())
      .sort((a, b) => a - b)[0];
    if (!next) return;
    const timer = setTimeout(
      () => void reload(true),
      Math.min(next - paymentNow() + 1000, 2147483647),
    );
    return () => clearTimeout(timer);
  }, [data.entitlement, reload]);
  useEffect(() => {
    const scroller = document.querySelector(".mlm-main-scroll-container");
    if (scroller) scroller.scrollTop = 0;
  }, [view]);
  const onPaid = useCallback(
    async (result, { background = false } = {}) => {
      if (!isPaid(result) || !uid || owner.current !== uid) return;
      plansTabVisibility.fromPayment(uid, result);
      if (background || backgroundPayment.current) {
        if (!checkoutOpenRef.current) {
          setOutcome(result);
          setPending(payments.readPending());
          activationCandidate.current = null;
          setNotice("Payment verified. Check My plans for the updated status.");
        }
        await reload(true);
        return;
      }
      setOutcome(result);
      setView("result");
      setDetails(false);
      setCheckout(false);
      setPending(null);
      // Wait for a catalog response started after this verified payment.
      // A concurrent refresh may supersede reload; the effect below observes
      // the latest successful ledger instead of depending on one promise.
      activationCandidate.current = { uid, purchaseId: result.purchaseId, minEpoch: epoch.current + 1 };
      await reload(true);
    },
    [reload, uid],
  );
  useEffect(() => {
    if (backgroundPayment.current || view !== "result" || loading || appOnly || isAppWebView()) return;
    if (!shouldShowActivationPopup({ uid, candidate: activationCandidate.current, result: outcome, ledger: data, shown: shownActivations.current })) return;
    shownActivations.current.add(JSON.stringify([uid, outcome.purchaseId]));
    setShowPremiumPrompt(false);
    setReturnSuccess(outcome);
    // The mounted success popup handles the foreground-aware app return.
  }, [uid, view, outcome, data, loading, appOnly]);
  const watchId = pending?.purchaseId || pending?.requestId ||
    (outcome && !terminalPaymentStatus.has(outcome.status) ? outcome.purchaseId : "");
  useEffect(() => {
    if (!uid || !watchId || checkout || (appOnly && !pending?.purchaseId && !outcome?.purchaseId)) return;
    let current = true;
    const stop = watchPayment(async () => {
      const result = payments.readPending() ? await payments.check(appOnly ? 10000 : 5000) : await payments.observeStatus(watchId);
      if (!current || owner.current !== uid || !result) return false;
      setPending(payments.readPending());
      if (isPaid(result)) { await onPaid(result); return true; }
      const previous = outcomeRef.current;
      if (result.retryDraft || (previous && !terminalPaymentStatus.has(previous.status) &&
          (!previous.purchaseId || previous.purchaseId === result.purchaseId))) setOutcome(result);
      if (terminalPaymentStatus.has(result.status)) { await reload(true); return true; }
      return false;
    }, window, { fast: !appOnly });
    return () => { current = false; stop(); };
  }, [uid, watchId, checkout, appOnly, pending?.purchaseId, outcome?.purchaseId, onPaid, reload]);
  useEffect(() => {
    if (!uid || !needsActivationRefresh) return;
    return watchPayment(async () => {
      const ledger = await reload(true);
      return !!ledger && isVerifiedActivePurchase(outcome, ledger);
    }, window, { fast: true, initialDelay: 5000 });
  }, [uid, needsActivationRefresh, outcome?.purchaseId, reload]);
  function retryPlan(result) {
    if (!result?.plan || isAppWebView()) return;
    checkoutNumber.current++;
    setNotice("");
    backgroundPayment.current = false;
    setSelected(result.plan);
    setDetails(false);
    setCheckout(true);
  }
  const invoice = async (id) => {
    if (invoiceBusy) return;
    const account = uid;
    setInvoiceBusy(id);
    setNotice("");
    try {
      const record = await payments.receipt(id);
      if (owner.current !== account) return;
      const { downloadPaymentInvoice } = await import(
        "../../services/paymentInvoice"
      );
      if (owner.current !== account) return;
      await downloadPaymentInvoice(record);
    } catch (e) {
      if (owner.current === account) setNotice(paymentMessage(e));
    } finally {
      if (owner.current === account) setInvoiceBusy("");
    }
  };
  const choose = (plan) => {
    if (isAppWebView()) { setShowMembership(true); return; }
    setSelected(plan);
    setDetails(true);
  };
  const available = !appOnly && data.entitlement
    ? eligiblePlans(catalog.plans, data.entitlement)
    : [];
  const groups = new Map();
  for (const g of data.entitlement?.grants || [])
    if (grantAvailable(g)) {
      if (!groups.has(g.purchaseId)) groups.set(g.purchaseId, []);
      groups.get(g.purchaseId).push(g);
    }
  const ResultIcon = resultPaid ? Crown : resultPending ? Clock : X;
  const historyMore = async (initial = false) => {
    if (historyInFlight.current) return;
    historyInFlight.current = true;
    setHistoryBusy(true);
    try {
      const page = await payments.history(initial ? null : data.cursor, initial);
      if (owner.current === uid) {
        historyLoaded.current = true;
        setData((old) => ({
          ...page,
          entitlement: old.entitlement || page.entitlement,
          entitlementOwner: old.entitlementOwner,
          entitlementEpoch: old.entitlementEpoch,
          items: [
            ...new Map(
              [...(initial ? [] : old.items), ...page.items].map((p) => [p.purchaseId, p]),
            ).values(),
          ],
        }));
      }
    } catch (e) {
      if (owner.current === uid) setNotice(paymentMessage(e));
    } finally {
      if (owner.current === uid) { historyInFlight.current = false; setHistoryBusy(false); }
    }
  };
  useEffect(() => { if (view === "history" && !loading && !historyLoaded.current) void historyMore(true); }, [view, loading, uid]);
  const earlier = async () => {
    if (legacyBusy) return;
    setLegacyBusy(true);
    try {
      const page = await payments.legacyHistory(legacy?.cursor);
      if (owner.current === uid)
        setLegacy((old) => ({
          ...page,
          items: [
            ...new Map(
              [...(old?.items || []), ...page.items].map((p) => [p.id, p]),
            ).values(),
          ],
        }));
    } catch (e) {
      setNotice(paymentMessage(e));
    } finally {
      setLegacyBusy(false);
    }
  };
  return (
    <div
      className={`mlm-plans mlm-plans-page ${view === "result" ? "mlm-result-page" : view === "plans" ? "mlm-plans-no-hero" : ""}`}
    >
      {!hidePlans && view !== "result" && view !== "plans" && (
        <header className="mlm-plans-header">
          <div className="mlm-header-content"><div className="mlm-title-row">
            <button className="mlm-back" aria-label="Back to plans" onClick={() => setView("plans")}><ArrowLeft size={22}/></button>
            <h1>{view === "my" ? "My plan" : "Purchase history"}</h1>
          </div></div>
        </header>
      )}
      <PaymentConfirmation open={confirmationOpen}
        planName={confirmationResult?.plan?.PlanName || pending?.plan?.PlanName || outcome?.plan?.PlanName}
        result={confirmationResult || outcome || pendingResult}
        activating={needsActivationRefresh}
        onClose={dismissConfirmation}
        onRetry={retryConfirmation && confirmationResult?.plan ? () => retryPlan(confirmationResult) : undefined}/>
      <MembershipActivated open={!appOnly && Boolean(returnSuccess)} result={returnSuccess} onClose={dismissReturn}/>
      <MembershipPrompt open={appOnly && showMembership} onClose={() => setShowMembership(false)} onRefresh={async () => { const entitlement = await reload(true); if (!entitlement) throw new Error("Could not refresh your membership. Please try again."); return entitlement; }}/>
      <PaymentSheet open={!appOnly && !hidePlans && showPremiumPrompt} title="Premium design" onClose={closePremiumPrompt}
        footer={<button className="mlm-primary" onClick={closePremiumPrompt}>View plans</button>}>
        <p>Choose a Poster Design or Combo plan to download this premium design.</p>
      </PaymentSheet>
      <main className="mlm-plans-content" hidden={hidePlans}>
        {!hidePlans && <>
        {catalog.mode === "test" && (
          <p className="mlm-notice mlm-test-notice">
            TEST MODE · Test purchases do not activate live access.
          </p>
        )}
        {notice && (
          <p role="status" className="mlm-notice">
            {notice}
          </p>
        )}
        {error && (
          <div role="alert" className="mlm-notice mlm-error">
            {error}
            <button className="mlm-text-button" onClick={() => reload(true)}>
              Retry loading
            </button>
          </div>
        )}
        {view === "result" && outcome ? (
          <section className="mlm-result">
            <button type="button" className="mlm-secondary mlm-result-back" onClick={dismissConfirmation}><ArrowLeft size={18}/> Back to plans</button>
            <div
              className={`mlm-result-symbol ${resultPaid ? "is-success" : resultPending ? "is-pending" : "is-failed"}`}
            >
              <ResultIcon size={31} />
            </div>
            <h1>
              {resultPaid
                ? outcome.mode === "test"
                  ? "Test purchase verified"
                  : "Your plan is ready"
                : resultPending
                  ? outcome.attemptState === "failed" ? "Payment attempt failed" : "Confirming your payment"
                  : outcome.status === "refunded"
                    ? "Payment refunded"
                    : outcome.status === "partially_refunded"
                      ? "Payment partly refunded"
                      : outcome.status === "disputed"
                        ? "Payment under review"
                        : outcome.status === "expired" ? "Checkout cancelled" : "Payment failed"}
            </h1>
            <p>
              {resultPaid
                ? `${outcome.plan?.PlanName || "Your plan"} — payment verified.`
                : resultPending
                  ? (outcome.retryAllowed || outcome.retryDraft ? "You can try another payment method. Your order status updates automatically." : "Your payment is being confirmed automatically. You can leave this page.")
                  : (appOnly ? "This checkout is closed. If money was debited, contact support with your order ID." : "This checkout is closed. You can choose a new plan. If money was debited, contact support with your order ID.")}
            </p>
            <div className="mlm-payment-summary">
              <p>
                <span>Plan</span>
                <strong>{outcome.plan?.PlanName || "—"}</strong>
              </p>
              <p>
                <span>{resultPaid ? "Amount paid" : "Order amount"}</span>
                <strong>{money(outcome.price?.totalPaise)}</strong>
              </p>
              <p>
                <span>Order ID</span>
                <strong className="mlm-break">
                  {outcome.orderId || outcome.purchaseId || "Pending"}
                </strong>
              </p>
              {resultPaid && (
                <p>
                  <span>Access until</span>
                  <strong>{dateLabel(outcome.subscriptionExpiresAtMs)}</strong>
                </p>
              )}
            </div>
            <div className="mlm-result-actions">
              {resultPaid ? (
                <>
                  {!appOnly && outcome.mode === "live" && !isVerifiedActivePurchase(outcome, data.entitlement) && (
                    <span role="status">Updating your membership automatically…</span>
                  )}
                  <button className="mlm-primary" onClick={() => setView("my")}>
                    View my plans
                  </button>
                  <button
                    className="mlm-secondary mlm-result-invoice"
                    aria-label="Download invoice"
                    disabled={Boolean(invoiceBusy)}
                    onClick={() => invoice(outcome.purchaseId)}
                  >
                    <Download size={18} />
                    {invoiceBusy ? "Preparing…" : "Invoice"}
                  </button>
                </>
              ) : !appOnly && (outcome.retryAllowed || outcome.retryDraft || outcome.canCheckRetry || ["failed", "expired"].includes(outcome.status)) ? (
                <button className="mlm-primary" onClick={() => retryPlan(outcome)}>{outcome.canCheckRetry ? "Check payment options" : "Try another payment method"}</button>
              ) : null}
              <button
                className="mlm-text-button"
                onClick={() => setView("history")}
              >
                Purchase history
              </button>
            </div>
          </section>
        ) : (
          <>
            {pending && (
              <section className="mlm-pending-card">
                <Clock size={20} />
                <div>
                  <h3>{pendingLabel.title}</h3>
                  <p>
                    {pending.plan?.PlanName || pending.checkout?.plan?.PlanName}{" "}
                    · {pendingLabel.description}
                  </p>
                  {(pendingResult.orderId || pending.purchaseId || pending.requestId) && (
                    <small className="mlm-break">Support reference: {pendingResult.orderId || pending.purchaseId || pending.requestId}</small>
                  )}
                  {!appOnly && (pending.checkout?.retryAllowed || pending.checkout?.canCheckRetry || outcome?.retryDraft) &&
                    <button onClick={() => retryPlan(pending.checkout || pendingResult)}>{pending.checkout?.canCheckRetry ? "Check payment options" : "Try another payment method"}</button>}

                </div>
              </section>
            )}
            {view === "history" ? (
              <section className="mlm-history-list">
                {(historyBusy || loading) && <p role="status" className="mlm-wait-row"><span className="mlm-wait-ring" aria-hidden="true"/>Loading payment history…</p>}
                {!loading && !historyBusy && !historyLoaded.current && <button className="mlm-secondary" onClick={() => historyMore(true)}>Retry history</button>}
                {!data.items.length && !loading && !historyBusy && historyLoaded.current && (
                  <p className="mlm-empty">
                    Your payment history will appear here.
                  </p>
                )}
                {data.items.map((p) => (
                  <article className="mlm-history-card" key={p.purchaseId}>
                    <div className="mlm-title-row">
                      <h3>{p.plan.PlanName}</h3>
                      <strong>{money(p.price.totalPaise)}</strong>
                    </div>
                    <p>
                      {dateLabel(p.paidAtMs || p.createdAtMs)} ·{" "}
                      <span className={`mlm-status mlm-status-${p.status}`}>
                        {p.status.replaceAll("_", " ")}
                      </span>
                      {p.mode === "test" ? " · TEST" : ""}
                    </p>
                    <p className="mlm-small mlm-break">
                      {p.orderId || p.purchaseId}
                    </p>
                    {[
                      "paid",
                      "refunded",
                      "partially_refunded",
                      "disputed",
                    ].includes(p.status) && (
                      <button
                        disabled={Boolean(invoiceBusy)}
                        className="mlm-text-button"
                        aria-label="Download invoice"
                        onClick={() => invoice(p.purchaseId)}
                      >
                        <Download size={15} />
                        {invoiceBusy === p.purchaseId
                          ? "Preparing…"
                          : "Invoice"}
                      </button>
                    )}

                  </article>
                ))}
                {data.cursor && (
                  <button className="mlm-secondary" disabled={historyBusy} onClick={() => historyMore(false)}>
                    Load more payments
                  </button>
                )}
                <button
                  className="mlm-text-button"
                  disabled={legacyBusy}
                  onClick={earlier}
                >
                  {legacyBusy
                    ? "Loading…"
                    : legacy?.cursor
                      ? "Load more earlier subscriptions"
                      : "View earlier subscriptions"}
                </button>
                {legacy?.items.map((p) => (
                  <article className="mlm-history-card" key={p.id}>
                    <h3>{p.plan}</h3>
                    <p>Earlier subscription · {p.payment}</p>
                    <p>{dateLabel(p.expirydate)}</p>
                  </article>
                ))}
              </section>
            ) : (
              <>
                {(view === "plans" || groups.size > 0) && (
                  <section className="mlm-active-list mlm-active-first" aria-label="My active plans">
                    {view === "plans" && <h2 className="mlm-section-heading">My Active Plans</h2>}
                    {!loading && !error && groups.size === 0 && <p className="mlm-no-active">{appOnly ? "No active membership yet." : "No active plans yet. Choose a plan below to get started."}</p>}
                    {[...groups.entries()].map(([id, grants]) => (
                      <ActiveCard
                        key={id}
                        grants={grants}
                        purchasedPlan={data.items.find(p => p.purchaseId === id)?.plan || catalog.activePlans?.[id] || (grants[0]?.planImageUrl ? {PlanName:grants[0].planName,image_url:grants[0].planImageUrl,serviceType:grants.length>1?"combo":grants[0].serviceType} : undefined)}
                        onInvoice={invoice}
                        invoiceBusy={invoiceBusy}
                      />
                    ))}
                  </section>
                )}
                {loading ? (
                  <section aria-label="Plans">
                    <p role="status" className="mlm-wait-row"><span className="mlm-wait-ring" aria-hidden="true"/>Loading your plans…</p>
                    {[0, 1].map(i => <div key={i} aria-hidden="true" className="mlm-plan-placeholder"><span/><span/><span/></div>)}
                  </section>
                ) : appOnly ? (
                  <section className="mlm-action-list" aria-label="Membership information">
                    <button onClick={() => setShowMembership(true)}><Crown size={20}/> Membership information <ChevronRight size={19}/></button>
                  </section>
                ) : data.entitlement && available.length > 0 ? (
                  <section
                    aria-label="Available plans"
                    className="mlm-available-plans"
                  >
                    {groups.size > 0 && <p className="mlm-additional-note"><ShieldCheck size={19}/> These services can be purchased separately from your current plan.</p>}
                    {available
                      .filter((p) => p.serviceType === "combo")
                      .map((p, i) => (
                        <PlanCard key={p.planId} plan={p} onChoose={choose} priority={i === 0 && groups.size === 0} />
                      ))}
                    
                    {available
                      .filter((p) => p.serviceType !== "combo")
                      .map((p) => (
                        <PlanCard key={p.planId} plan={p} onChoose={choose} />
                      ))}
                    
                    <p className="mlm-catalog-note">
                      One-time payment, no automatic renewal. Final price is shown
                      at checkout. You can buy a service again after its plan
                      expires or credits are used.
                    </p>
                  </section>
                ) : (
                  !loading &&
                  !error && (
                    <p className="mlm-empty">
                      {groups.size
                        ? "Your services are already active. Plans become available when a service expires or its credits are used."
                        : "No plans are published yet."}
                    </p>
                  )
                )}
                <div className="mlm-action-list">
                  <button
                    onClick={() => setView(view === "my" ? "plans" : "my")}
                  >
                    <Crown size={20} />
                    {view === "my" ? (appOnly ? "My Active Plans" : "View available plans") : "My plan"}
                    <ChevronRight size={19} />
                  </button>
                  <button onClick={() => setView("history")}>
                    <History size={20} />
                    Purchase history
                    <ChevronRight size={19} />
                  </button>
                  <button disabled={loading} onClick={() => reload(true)}>
                    <RefreshCw size={19} />
                    Refresh my purchases
                    <ChevronRight size={19} />
                  </button>
                </div>
              </>
            )}
          </>
        )}
        </>}
      </main>
      {!appOnly && <><PlanModal
        plan={selected}
        openA={details && !confirmationOpen}
        setOpenA={setDetails}
        onProceedToCheckout={() => {
          if (isAppWebView()) { setDetails(false); setShowMembership(true); return; }
          checkoutNumber.current++;
          setNotice("");
          backgroundPayment.current = false;
          setDetails(false);
          setCheckout(true);
        }}
      />
      {checkout && <CheckoutModal
        key={uid}
        expectedUid={uid}
        plan={selected}
        isOpen={checkout}
        setIsOpen={setCheckout}
        onBack={() => { backgroundPayment.current = true; setDetails(true); }}
        onPaymentSuccess={onPaid}
        onLeavePending={(reason) => {
          if (owner.current !== uid || checkoutNumber.current !== renderedCheckout) return;
          dismissConfirmation();
          setNotice(checkoutExitNotice(reason));
        }}
        onPaymentResult={(result, { background = false, reason } = {}) => {
          if (owner.current !== uid || checkoutNumber.current !== renderedCheckout) return;
          if (background) {
            if (isPaid(result)) { void onPaid(result, { background: true }); return; }
            if (!checkoutOpenRef.current && !(isPaid(outcomeRef.current) && outcomeRef.current?.purchaseId === result.purchaseId)) {
              setOutcome(result);
              if (["failed", "expired"].includes(result.status)) {
                setNotice("Checkout closed. If money was debited, contact support with your order reference.");
              } else if (!reason) {
                setNotice(checkoutStatus(result).description);
              }
            }
            return;
          }
          setOutcome(result);
          setView("result");
          setCheckout(false);
        }}
        onPendingChange={setPending}
        suggestedCoupon={catalog.suggestedCoupon}
      />}</>}
    </div>
  );
}
