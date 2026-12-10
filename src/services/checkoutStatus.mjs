// Checkout creation, a bank attempt and a verified payment are distinct stages.
export function checkoutStatus(result = {}, { activating = false } = {}) {
  if (activating) return {
    title: "Payment verified",
    description: "We're syncing your membership. You can return to Plans while it updates.",
  };
  if (["creating", "creation_unknown", "awaiting_order"].includes(result?.status)) return {
    title: "Checking checkout creation",
    description: "We're checking whether a checkout was created. You can return to Plans. We'll check the existing order before you pay.",
  };
  if (result?.attemptState === "failed") return {
    title: "Payment attempt failed",
    description: "If money was debited, wait for confirmation before retrying.",
  };
  if (result?.retryAllowed || result?.retryDraft || result?.canCheckRetry) return {
    title: "Payment not completed",
    description: "You can leave this page. We'll check the existing order before another attempt.",
  };
  return {
    title: "Payment confirmation pending",
    description: "We're waiting for the confirmed payment status. You can continue using the app.",
  };
}

export function checkoutExitNotice(reason) {
  if (reason === "cancelled") return "Checkout cancelled. You can continue using the app.";
  if (reason === "failed") return "Payment attempt failed. If money was debited, wait for confirmation before retrying.";
  return "Payment status will update automatically. You can continue using the app.";
}
