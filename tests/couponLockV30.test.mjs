import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const code = readFileSync(new URL("../src/pages/Subscription/CheckoutModal.jsx", import.meta.url), "utf8");
test("coupon is sourced only from catalog, not mutable state", () => {
  assert.match(code, /const coupon = suggestedCoupon \|\| ""/);
  assert.doesNotMatch(code, /setCoupon|onChange=|Remove coupon|"Apply"/);
});
test("coupon is readonly and omitted when none is available", () => {
  assert.match(code, /\{quote\?\.couponCode && \(\s*<label/);
  assert.match(code, /aria-label="Coupon code \(locked\)"\s+value=\{quote\.couponCode\}\s+readOnly/);
});
test("automatic quote and retry use the same catalog coupon", () => {
  assert.match(code, /void loadQuote\(coupon\)/);
  assert.match(code, /onClick=\{\(\) => loadQuote\(coupon\)\}/);
  assert.match(code, /payments\.quote\(plan\.planId, code\)/);
});
test("server-quoted amount and checkout matching remain enforced", () => {
  assert.match(code, /payments\.startFresh\(quote\)/);
  assert.match(code, /!matchesCheckout\(order, quote\)/);
  assert.match(code, /disabled=\{busy \|\| loading \|\| !quote\}/);
});
