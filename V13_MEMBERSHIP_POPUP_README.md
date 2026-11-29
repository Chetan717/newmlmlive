# MLMLive V13 — Membership popup polish (Web App only)

Apply on top of V12 Web Consumption Only patch. Replace the two source files and updated test file at their corresponding paths. No Expo, Firebase, Admin, payment backend or package changes.

- Shared membership popup removes visible direct subscription URL and uses one blue (#2f80ea) filled Access Membership button with gold crown. In app mode, button expands non-clickable membership instructions, with only the plain root domain shown on demand. It does not open the browser or checkout. Refresh Membership remains a secondary action. Closing/reopening resets the instructions.
- Browser welcome popup continues to open available plans via its existing callback. Normal browser logins do not show the welcome popup unless explicitly flagged. No changes to purchase detection, payment initiation, flags, authentication or refresh logic.
- This intentionally retains V12's consumption-only restrictions; no direct purchase redirect or credential handoff is added. Google Play approval cannot be guaranteed.
- No extra reads or function invocations from Access Membership itself. Existing Refresh Membership calls remain.

Run from Web App project root:

    node --test tests/membershipConsumptionOnly.test.mjs tests/videoDashboardCleanV10.test.mjs tests/posterAccess.test.mjs
    npm run build

Deploy Web App to Vercel. No new APK needed for this patch (V12 native cleanup still requires its own build if not already released).

Validation: 18/18 related regression tests passed on reconstructed V12 source, JSX transpile syntax passed. Full production build and physical-device UI testing not performed in this environment. Check the shared popup in Video Service, locked Premium Poster and Plans, plus flagged independent website visit.
