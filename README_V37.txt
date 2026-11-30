MLMLIVE V37 - frontend cache policy only

1. Back up your current Web App vercel.json. This replacement is based on MLMLIVE_WEBAPP(4).zip. If you independently modified it since that ZIP, merge the two HTML rules and worker cache policy rather than replacing those changes.
2. Extract vercel.json to the Web App root. Keep the V36 payment UI patch installed.
3. Deploy to a Vercel preview and test the home route, membership route, /auth/continue, push notifications and offline screen. Verify Cache-Control with curl -I. Then promote to production.
4. Existing open tabs are not forcibly reloaded; users receive the latest HTML on subsequent navigation/reload when online. No storage or auth data is cleared.
5. If CORS recurs, run an OPTIONS preflight directly against paymentCreateOrder and investigate backend response headers; cache was not proven to be the root cause.

Local checks: JSON parsed, representative route regex checks passed, original redirects and rewrites preserved. Vercel route compilation, deployed headers and real payment flow have not been verified. No Firebase Functions, source JS, Admin, or payment logic modified.
