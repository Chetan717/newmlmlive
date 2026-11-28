# MLMLive V9 — Plans tab visibility and Video Service theme

Apply these Web App files over the V7 production hardening + V8 checkout fix (and V5 Video CSS). No Admin, Firebase Functions, Firestore Rules, Expo, or environment changes required. If your local project has newer custom edits to the same files, merge the relevant changes rather than overwriting them.

- Bottom Plans tab is hidden for accounts without a verified purchase; it appears on a verified paid response or when the existing server entitlement has a purchase ID. Previous paid customers keep the tab for renewal/history even when credits are exhausted or plans expire/refund. Failed, cancelled, or pending orders do not unlock it. This is visibility only, not security authorization.
- Plans route and desktop/sidebar navigation are preserved as requested. Video Service still links to `/subscription`. Non-eligible customers see Activate Video Service, eligible customers see Manage Plan or Buy Credits.
- Header uses the same `--app-theme-primary` (default `#2F80EA`) as the native theme bridge, and the hero starts in that exact color, fading into existing app secondary/tertiary blue. White activation CTA wraps at small screen widths.
- Existing payment client is used unchanged. A new tab-visibility entitlement lookup may occur once per authenticated account per web session, shared between layout mounts; existing cache is reused, Plans route reuses its catalog response, and successful checkout updates the UI immediately. No polling/listeners to Firestore, new functions or collections. Existing entitlement backend can incur reads/writes (including initial ledger migration); this is not a zero-cost check. Another device's purchase is reflected on a fresh web session or successful Plans catalog refresh.
- Existing V8 checkout logic, V7 video limits, R2/Drive links, five-item pagination, cancellation, Remove BG and template CDN are unchanged.

## Deploy
1. Merge ZIP `src/` and `tests/` into the Web App root.
2. `node --test tests/plansTabVisibility.test.mjs`
3. `npm run build`
4. Deploy the Web App to Vercel.
5. Test with a new free account, an existing purchaser, cancelled checkout, successful verified checkout, and narrow Android screen. No APK rebuild required.

Validation performed: 8 new Node tests, JSX transpilation syntax checks and CSS parse. Full Vite build and physical WebView testing not performed in this environment.
