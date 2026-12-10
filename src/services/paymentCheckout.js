import { assertBrowserPurchase } from "./membershipMode.mjs";
let sdkPromise;
function loadWebSdk() {
  if (window.Razorpay) return Promise.resolve();
  sdkPromise ||= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    const timeout = setTimeout(() => { script.remove(); sdkPromise = null; reject(new Error("Payment gateway did not load. Check your connection.")); }, 20000);
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => { clearTimeout(timeout); resolve(); };
    script.onerror = () => { clearTimeout(timeout); script.remove(); sdkPromise = null; reject(new Error("Payment gateway did not load. Check your connection.")); };
    document.head.appendChild(script);
  });
  return sdkPromise;
}
export async function ensurePaymentCheckout() {
  assertBrowserPurchase();
  await loadWebSdk();
}
export async function openPaymentCheckout(checkout, user = {}, { beforeOpen, opened } = {}) {
  await ensurePaymentCheckout();
  // Native metadata can appear while the SDK is loading. Recheck before opening.
  assertBrowserPurchase();
  if (beforeOpen && !beforeOpen()) return { status: "abandoned" };
  const options = {
    key: checkout.keyId, order_id: checkout.orderId,
    amount: checkout.price.totalPaise, currency: "INR",
    name: "MLM LIVE", description: checkout.plan.PlanName,
    prefill: { name: user.name || "", contact: String(user.mobileNo || ""), email: user.email || "" },
    theme: { color: "#2F80EA" },
  };
  return new Promise((resolve, reject) => {
    let finished = false;
    let failureMessage = "";
    const finish = (value) => { if (!finished) { finished = true; resolve(value); } };
    const gateway = new window.Razorpay({
      ...options, retry: { enabled: true },
      handler: (response) => finish({ status: "verify", response }),
      modal: { ondismiss: () => finish({ status: failureMessage ? "failed" : "cancelled", message: failureMessage }) },
    });
    // A failed-attempt event can arrive while Checkout is still visible. Do
    // not restore our app dialog on top of a gateway that is still interactive.
    gateway.on("payment.failed", () => { failureMessage = "Payment was not completed. The status will update automatically."; });
    try {
      gateway.open();
      opened?.();
    } catch (error) { reject(error); }
  });
}
