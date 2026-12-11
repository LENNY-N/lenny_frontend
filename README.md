# LENNY Web

Front end of **LENNY**, a skilled-services marketplace for Addis Ababa.
React 18, Vite 7 and React Router 7, in plain JavaScript and CSS. English and Amharic.

## Requirements

- Node.js 22.12 or newer (CI uses Node 22; `.nvmrc` selects it locally)


## Scripts

```
npm run dev        development server
npm run build      production build in dist/
npm run preview    serve the production build
npm test           regression and API contract checks
npm run test:e2e   admin access browser tests (run npm run build first)
```

Production builds include a Content Security Policy with a SHA-256 hash for the theme bootstrap, an allowlist for the API and Google sign-in, and a strict cross-origin referrer policy. HSTS, frame-ancestors and MIME-sniffing protection require HTTP headers at the reverse proxy; HTML metadata cannot supply those headers. The deployment publishes assets first and atomically replaces the index, retaining previous hashed assets for open tabs.

API calls time out after 20 seconds (60 seconds for uploads, 45 for downloads). Network failures never automatically replay writes. If a save has an uncertain outcome, check the saved record before retrying. Token refresh is shared across concurrent requests, preserves the session during outages, and cannot restore a session after logout. Load failures offer retry controls rather than replacing records with fabricated zero counts.

## Structure

```
src/
  api/          calls to the backend
  pages/        one file per screen
  components/   layouts and shared UI
  data/         static content and the Amharic dictionary
  utils/        auth, language, helpers
  assets/       images and icons
  styles.css    all styles
```

## Account and administration features

Account settings include blocked-account management, Google linking, and SMS verification of the current phone number. Google linking uses VITE_GOOGLE_CLIENT_ID (the same build-time setting as Google sign-in). Set the VITE_GOOGLE_CLIENT_ID GitHub Actions repository variable for deployment builds; the matching client ID must also be allowed by the backend. Phone verification requires an existing phone on the account and a working backend SMS provider. It does not change contact details.

Help & Support includes paginated report history. Administrators can change a known account UUID's status at /admin/accounts and moderate reviews at /admin/feedback. Backend authorization and validation remain authoritative. Category suggestions use the backend AI endpoint and require explicit customer selection; the backend must enable and configure its AI provider.

Run `npm test` for API contract integration checks, including pagination, moderation commands, Google conflicts, phone OTP failures, and category suggestions. These use mocked HTTP responses and do not send SMS or contact Google. Verify those external flows against a configured environment before rollout.

### Admin account directory

/admin/accounts uses the admin-only backend directory for server-side name/contact/UUID search, role/status/verification filters and 20-row pages. /admin/accounts/:accountId shows account and associated profile information. The directory includes real deactivated accounts but excludes anonymous history placeholders. Filters remain in the URL when opening and returning from details. Account details link to existing verification evidence/history and offer suspend/reactivate confirmations. Deploy the backend directory endpoints before releasing this frontend.

### Administrator access and Headquarters

The Headquarters navigation item opens `/admin/headquarters`, a paginated administrator directory using the existing account API with `role=ADMIN`. Search and status filters remain server-side; a supplied role query cannot override the admin-only filter. Each other administrator has a Demote action. Self-demotion is disabled.

Account details show **Promote to admin** above account suspension/deletion controls for non-admin accounts, or **Demote** for existing admins. Promotion is enabled only for active accounts with a verified email or phone. Both actions use `PUT /api/v1/admin/accounts/{accountId}/admin-access` with `{ "enabled": true }` or `false`. A confirmation dialog explains the permissions and session impact before submitting; a success popup appears only after the backend confirms the change. Lists and account controls refresh afterwards. Backend authorization, auditing, session revocation, and last-admin protections remain authoritative.

For a handover, promote the successor, sign in afresh as the successor, and then demote the original administrator. Existing customer/provider roles and profiles are kept; an admin-only account becomes a customer when demoted. No new frontend environment variables are needed.

Install the browser once with `npx playwright install chromium --only-shell`, then run `npm run build` and `npm run test:e2e`. These tests intercept every API request and never modify live accounts. They cover Headquarters paging/search, promotion/demotion, confirmation and success dialogs, errors, eligibility, access controls, English/Amharic, and desktop/mobile themes. CI runs them before deployment. `PLAYWRIGHT_BASE_URL=https://lenny-app.tera.et` can run the same browser checks against deployed frontend assets with the API still mocked.
