import { isAppWebView } from "../../services/membershipMode.mjs";
import { useCallback, useEffect, useRef, useState } from "react";
import { LockKeyhole, ShieldCheck, CalendarDays, TicketPercent } from "lucide-react";
import PlanBanner from "./PlanBanner";
import { flushSync } from "react-dom";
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
  const leftAttempt = useRef(false);
  const busyRef = useRef(false),
    version = useRef(0),
    completed = useRef("");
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
        if (v === version.current) setMessage(paymentMessage(e));
      } finally {
        if (v === version.current) setLoading(false);
      }
    },
    [plan?.planId],
  );
  useEffect(() => {
    if (isAppWebView() || !isOpen || !plan?.planId) return;
    completed.current = "";
    setMessage("");
    refresh();
    void loadQuote(coupon);
    return () => {
      version.current++;
    };
  }, [isOpen, plan?.planId, coupon, refresh, loadQuote]);
  const leavePending = useCallback(() => {
    leftAttempt.current = true;
    onLeavePending?.();
  }, [onLeavePending]);
  const finish = async (result) => {
    refresh();
    if (leftAttempt.current) {
      onPaymentResult?.(result || { status: "pending" }, { background: true });
      return;
    }
    if (isPaid(result)) {
      if (completed.current !== result.purchaseId) {
        completed.current = result.purchaseId;
        await onPaymentSuccess?.(result);
      }
      setIsOpen(false);
      return;
    }
    const status = result?.status || "pending";
    setMessage(
      ["failed", "expired"].includes(status)
        ? "Payment was not completed. You can choose a plan and try again."
        : "Payment confirmation is pending. If money was debited, do not pay again.",
    );
    // Leave the gateway before showing the result or offering a same-order retry.
    onPaymentResult?.(result || { status: "pending" });
  };
  const purchase = async () => {
    if (isAppWebView() || busyRef.current || !quote || loading) return;
    busyRef.current = true;
    leftAttempt.current = false;
    setBusy(true);
    setMessage("Preparing secure checkout…");
    let gatewayAttempted = false;
    try {
      await ensurePaymentCheckout();
      const order = await payments.startFresh(quote);
      refresh();
      if (order?.previousCheckout || isPaid(order) || !order?.orderId || (order.status !== "created" && !order.retryAllowed)) {
        await finish(order);
        return;
      }
      if (!matchesCheckout(order, quote) || order.plan.planId !== plan.planId) {
        setQuote(null);
        throw Error("Checkout amount or plan changed. No payment opened. Refresh the price before trying again.");
      }
      // Commit the removal of our dialog, focus handlers and scroll lock BEFORE
      // Razorpay mounts its separate iframe/native screen. No external overlay is inert.
      flushSync(() => setGatewayOpen(true));
      await new Promise((resolve) => requestAnimationFrame(() => resolve()));
      let outcome;
      try {
        gatewayAttempted = true;
        outcome = await openPaymentCheckout(order, getUser() || {});
      } finally {
        setGatewayOpen(false);
      }
      setConfirming(true);
      setMessage("Confirming your payment automatically…");
      const accountAttempt = version.current;
      // Cancellation is a UI decision, not a payment status. Let the customer
      // return immediately; continue checking the same order on the server.
      if (outcome.status !== "verify") leavePending();
      const result =
        outcome.status === "verify" && outcome.response
          ? await confirmGatewayPayment({ verify: payments.verify, status: payments.statusFor, purchaseId: order.purchaseId,
              response: outcome.response, stillCurrent: () => version.current === accountAttempt })
          : await payments.statusFor(order.purchaseId, false);
      await finish(result);
    } catch (e) {
      setGatewayOpen(false);
      if (e?.details?.checkoutNotCreated === true) setQuote(null);
      // Do not manufacture a pending payment from a configuration/status error
      // before the gateway is opened. Keep the existing recovery record safe.
      const recovery = payments.readPending();
      const presentation = checkoutErrorPresentation(e, gatewayAttempted, recovery, paymentMessage(e));
      setMessage(presentation.message);
      if (presentation.result) onPaymentResult?.({ ...presentation.result, retryAllowed: false, plan: presentation.result.plan || plan }, { background: leftAttempt.current });
    } finally {
      refresh();
      setConfirming(false);
      busyRef.current = false;
      setBusy(false);
    }
  };
  const close = useCallback(() => {
    if (!busyRef.current) {
      setIsOpen(false);
      onBack?.();
    }
  }, [setIsOpen, onBack]);
  useEffect(() => {
    if (!isOpen || !busy || confirming || leftAttempt.current) return;
    const unload = e => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", unload);
    return () => window.removeEventListener("beforeunload", unload);
  }, [isOpen, busy, confirming]);
  useEffect(() => {
    if (!isOpen) return;
    const back = () => {
      if (confirming && !gatewayOpen) leavePending();
      else if (!busyRef.current) close();
      else if (!gatewayOpen) setMessage("Preparing secure checkout. Please wait a moment.");
    };
    window.addEventListener("mlmlive-payment-back", back);
    return () => window.removeEventListener("mlmlive-payment-back", back);
  }, [isOpen, close, gatewayOpen, confirming, leavePending]);
  if (isAppWebView() || !plan) return null;
  const price = quote?.price;
  return (<>
    {isOpen && gatewayOpen && <div className="mlm-payment-progress" role="status" aria-live="polite"><ShieldCheck size={18}/> Payment in progress. Please do not close the app until payment is complete.</div>}
    <PaymentConfirmation open={isOpen && confirming && !gatewayOpen} planName={plan.PlanName} onClose={leavePending}/>
    <PaymentSheet
      open={isOpen && !gatewayOpen && !confirming}
      title="Secure checkout"
      onClose={close}
      busy={busy}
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
          <button onClick={close} disabled={busy} className="mlm-text-button">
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
