import { membershipAccountMatches } from "../../services/membershipAccount.mjs";
import { isAppWebView } from "../../services/membershipMode.mjs";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { LockKeyhole, ShieldCheck, CalendarDays, TicketPercent } from "lucide-react";
import PlanBanner from "./PlanBanner";
import { flushSync } from "react-dom";
import { auth } from "@firebase-config";
import { getUser } from "../../utils/authStorage";
import { payments, paymentMessage } from "../../services/paymentService";
import { isPaid, serviceLabel, matchesCheckout, confirmGatewayPayment, checkoutErrorPresentation } from "../../services/paymentClientCore.mjs";
import {
  ensurePaymentCheckout,
  openPaymentCheckout,
} from "../../services/paymentCheckout";
import PaymentSheet from "./PaymentSheet";
import PaymentConfirmation from "./PaymentConfirmation";
import { money } from "./planState.mjs";

export function CheckoutModal({
  plan,
  expectedUid,
  isOpen,
  setIsOpen,
  onBack,
  onPaymentSuccess,
  onPaymentResult,
  onLeavePending,
  onPendingChange,
  suggestedCoupon = "",
}) {
  // The catalog supplies the coupon. Checkout never permits customer edits.
  const coupon = suggestedCoupon || "";
  const [quote, setQuote] = useState(null),
    [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [gatewayOpen, setGatewayOpen] = useState(false),
    [confirming, setConfirming] = useState(false);
  const mounted = useRef(false);
  const attempt = useRef(null);
  const version = useRef(0);
  useLayoutEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const refresh = useCallback(() => {
    const p = payments.readPending();
    onPendingChange?.(p);
    return p;
  }, [onPendingChange]);
  const loadQuote = useCallback(
    async (code) => {
      const v = ++version.current;
      setLoading(true);
      setQuote(null);
      setMessage("");
      try {
        const q = await payments.quote(plan.planId, code);
        if (v === version.current) setQuote(q);
      } catch (e) {
        if (v === version.current) {
          const code = String(e?.code || "").replace(/^functions\//, "");
          const networkError = !code || ["unavailable", "deadline-exceeded", "internal"].includes(code);
          setMessage(networkError
            ? "Could not load the price. Check your connection and select Refresh price."
            : paymentMessage(e));
        }
      } finally {
        if (v === version.current) setLoading(false);
      }
    },
    [plan?.planId],
  );
  useEffect(() => {
    if (isAppWebView() || !isOpen || !plan?.planId) return;
    setMessage("");
    refresh();
    void loadQuote(coupon);
    return () => {
      version.current++;
    };
  }, [isOpen, plan?.planId, coupon, refresh, loadQuote]);
  const leavePending = useCallback((reason = "pending") => {
    const current = attempt.current;
    if (current) current.leaveReason = reason;
    onLeavePending?.(reason, current?.purchaseId);
  }, [onLeavePending]);

  const purchase = async () => {
    if (isAppWebView() || attempt.current || !quote || loading) return;
    const uid = auth.currentUser?.uid;
    if (!uid || uid !== expectedUid || !membershipAccountMatches(uid)) {
      setMessage("Please sign in again to continue.");
      return;
    }
    const current = { purchaseId: "", leaveReason: "", gatewayVisible: false };
    attempt.current = current;
    const sameAccount = () => auth.currentUser?.uid === uid && membershipAccountMatches(uid);
    const inForeground = () => sameAccount() && mounted.current &&
      attempt.current === current && !current.leaveReason;
    const report = (result) => {
      if (!sameAccount() || !result) return;
      if (inForeground() && isPaid(result)) return onPaymentSuccess?.(result);
      onPaymentResult?.(result, {
        background: !inForeground(),
        reason: current.leaveReason,
        purchaseId: current.purchaseId,
      });
    };
    setBusy(true);
    setMessage("Preparing secure checkout…");
    let gatewayAttempted = false;
    let order;
    try {
      await ensurePaymentCheckout();
      if (!inForeground()) return;
      order = await payments.startFresh(quote);
      if (!sameAccount()) return;
      refresh();
      current.purchaseId = order?.purchaseId || "";
      if (!inForeground()) {
        if (isPaid(order)) await report(order);
        return;
      }
      if (order?.previousCheckout || isPaid(order) || !order?.orderId || (order.status !== "created" && !order.retryAllowed)) {
        await report(order || { status: "creation_unknown", plan });
        return;
      }
      if (!matchesCheckout(order, quote) || order.plan.planId !== plan.planId) {
        setQuote(null);
        throw Error("Checkout amount or plan changed. Refresh the price before trying again.");
      }
      const outcome = await openPaymentCheckout(order, getUser() || {}, {
        beforeOpen: () => {
          if (!inForeground()) return false;
          // Release dialog focus and scroll lock before Razorpay opens its own dialog.
          flushSync(() => setGatewayOpen(true));
          return true;
        },
        opened: () => {
          gatewayAttempted = true;
          current.gatewayVisible = true;
        },
      });
      current.gatewayVisible = false;
      if (!sameAccount() || outcome.status === "abandoned") return;
      if (mounted.current) setGatewayOpen(false);
      if (outcome.status !== "verify") {
        if (inForeground()) leavePending(outcome.status);
        await report(await payments.statusFor(order.purchaseId, false));
        return;
      }
      if (inForeground()) {
        setConfirming(true);
        setMessage("Confirming your payment automatically…");
      }
      const result = await confirmGatewayPayment({
        verify: payments.verify, status: payments.statusFor, purchaseId: order.purchaseId,
        response: outcome.response, stillCurrent: sameAccount,
      });
      await report(result);
    } catch (e) {
      if (!sameAccount()) return;
      // A retry in another tab may have replaced the draft. Report only this
      // attempt's purchase when handling a lost provider/verification response.
      const recovery = order?.purchaseId
        ? { checkout: order, plan: order.plan, purchaseId: order.purchaseId }
        : payments.readPending();
      const presentation = checkoutErrorPresentation(e, gatewayAttempted, recovery, paymentMessage(e));
      if (inForeground()) {
        if (e?.details?.checkoutNotCreated === true) setQuote(null);
        setMessage(presentation.message);
      }
      if (presentation.result) await report({ ...presentation.result, retryAllowed: false });
    } finally {
      current.gatewayVisible = false;
      if (sameAccount()) refresh();
      if (attempt.current === current) attempt.current = null;
      if (mounted.current) {
        setGatewayOpen(false);
        setConfirming(false);
        setBusy(false);
      }
    }
  };
  const close = useCallback(() => {
    if (attempt.current?.gatewayVisible) return;
    if (attempt.current) attempt.current.leaveReason = "back";
    setIsOpen(false);
    onBack?.();
  }, [setIsOpen, onBack]);
  useEffect(() => {
    if (!isOpen) return;
    const back = () => {
      if (confirming) leavePending();
      else close();
    };
    window.addEventListener("mlmlive-payment-back", back);
    return () => window.removeEventListener("mlmlive-payment-back", back);
  }, [isOpen, close, confirming, leavePending]);
  if (isAppWebView() || !plan) return null;
  const price = quote?.price;
  return (<>
    {isOpen && gatewayOpen && <div className="mlm-payment-progress" role="status" aria-live="polite"><ShieldCheck size={18}/> Payment in progress. Please do not close the app until payment is complete.</div>}
    <PaymentConfirmation open={isOpen && confirming && !gatewayOpen} planName={plan.PlanName} onClose={() => leavePending()}/>
    <PaymentSheet
      open={isOpen && !gatewayOpen && !confirming}
      title="Secure checkout"
      onClose={close}
      variant="screen"
      footer={
        <>
          <button
            onClick={purchase}
            disabled={busy || loading || !quote}
            className="mlm-primary"
          >
            <LockKeyhole size={19} />
            {busy ? "Please wait…" : `Continue to pay ${price ? money(price.totalPaise) : ""}`}
          </button>
          <div className="mlm-secure-footer"><ShieldCheck size={20}/><span>Secured by <strong>Razorpay</strong></span></div>
          {!quote && !loading && (
            <button
              onClick={() => loadQuote(coupon)}
              disabled={busy}
              className="mlm-text-button"
            >
              Refresh price
            </button>
          )}
          <button onClick={close} className="mlm-text-button">
            Back to plan details
          </button>
        </>
      }
    >
      <div className={`mlm-checkout-plan mlm-checkout-${plan.serviceType || "poster"}`}>
        <PlanBanner plan={plan} priority/>
        <div><h3>{plan.PlanName}</h3><p>{serviceLabel(plan.serviceType)}</p><p className="mlm-checkout-validity"><CalendarDays size={16}/> {plan.Day_value} days validity</p></div>
      </div>
      {quote?.mode === "test" && (
        <p className="mlm-notice">Test payment — live access stays separate.</p>
      )}
      {quote?.couponNotice && <p className="mlm-notice" role="status">{quote.couponNotice}</p>}
      {quote?.couponCode && (
        <label className="mlm-label">
          Coupon code
          <div className="mlm-coupon-row">
            <TicketPercent size={22} className="mlm-coupon-icon" aria-hidden="true"/>
            <input
              aria-label="Coupon code (locked)"
              value={quote.couponCode}
              readOnly
              tabIndex={-1}
              style={{ paddingRight: 40, background: "#f5f8fc", cursor: "default" }}
            />
            <LockKeyhole size={17} aria-hidden="true" style={{ position: "absolute", right: 13, top: 16, color: "#64748b", pointerEvents: "none" }}/>
          </div>
        </label>
      )}
      <h3 className="mlm-price-title">Price details</h3>
      <p className="mlm-notice">Purchasing for {getUser()?.name || "MLM LIVE account"} · Mobile ending {String(expectedUid || "").slice(-4)}</p>
      <div className="mlm-payment-summary" aria-live="polite">
        {loading ? (
          <p>Getting current price…</p>
        ) : price ? (
          <>
            <p>
              <span>Plan amount</span>
              <strong>{money(price.basePaise)}</strong>
            </p>
            {price.discountPaise > 0 && (
              <p className="mlm-discount-row">
                <span>Discount ({price.discountBps / 100}%)</span>
                <strong>− {money(price.discountPaise)}</strong>
              </p>
            )}
            {(price.gstBps > 0 || price.gstPaise > 0) && (
              <p>
                <span>GST ({price.gstBps / 100}%)</span>
                <strong>{money(price.gstPaise)}</strong>
              </p>
            )}
            <p className="mlm-summary-total">
              <span>Total payable</span>
              <strong>{money(price.totalPaise)}</strong>
            </p>
          </>
        ) : (
          <p>Refresh the price before continuing.</p>
        )}
      </div>
      <p className="mlm-notice mlm-payment-warning" role="note"><ShieldCheck size={18}/> You can cancel checkout or go back. If money was debited, wait for confirmation before retrying. You may switch to your UPI app when prompted.</p>
      {message && (
        <p role="status" className="mlm-notice">
          {message}
        </p>
      )}
    </PaymentSheet></>
  );
}
