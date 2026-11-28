# MLMLive V10 — Clean Video Service dashboard

Apply on top of V9 (Web App only). Replace the two source files and merge tests. The updated V9 test replaces an assertion for the intentionally changed activation link. V9 Plans tab visibility code is unchanged.

- Ineligible users: original introductory hero and three benefits remain, with one full-width filled blue Activate Video Service button with a gold crown in the credits card. No duplicate locked panel.
- Eligible users: credit card first, New Video Request when credits are available, My Requests, How It Works, then only the three benefits cards (no large promotional hero), then WhatsApp support. Existing Manage Plan link remains when credits are available. Eligible users with no credits see one Buy Credits button. No new requests are permitted from this UI without eligibility and available credits. Existing backend checks remain unchanged.
- Status-bar/header color and all request detail, pagination, uploads, payment flows and native bridges remain unchanged. No new API calls, reads, writes, functions or collections added by this patch.

Testing: 13/13 tests passed (8 V9 visibility/source tests + 5 V10 isolated JSX layout tests). CSS parsed successfully. The JSX layout tests use stubbed hooks and elements, not a real browser. No live mobile visual test or full Vite build has been run here.

Run in Web App project:

    node --test tests/plansTabVisibility.test.mjs tests/videoDashboardCleanV10.test.mjs
    npm run build

Deploy Web App to Vercel. No Admin, Firebase Functions, rules, indexes or Expo APK changes needed.
