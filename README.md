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

### Provider verification documents

Provider signup accepts optional CVs, multiple certificates/qualifications, references and other supporting documents as PDF, JPG or PNG (5 MiB per file). The existing verification submission accepts at most ten files including identity front/back and selfie. Portfolio projects use the separate previous-work flow. Admin verification shows supporting files in the current submission, with older submissions kept in history. Downloads require the applicant's or an administrator's authorization.

The client checks the server's current-submission receipt before continuing. Failed or incomplete uploads keep the selected files for retry. Supporting files missing from older submissions must be submitted again through the existing rejection/resubmission workflow; they cannot be reconstructed from a portfolio.

With Node 22.12 or newer, run `npm ci`, `npm test`, `npx playwright install chromium`, then `npm run test:e2e`. Browser tests build the production bundle and CSP, exercise provider uploads and the admin document/PDF view, and use mocked API responses without contacting production. Real PostgreSQL, protected-storage and access-control coverage lives in the backend's `ProfilesVerificationPostgresIntegrationTest`. A preinstalled Chromium can be selected locally with `PLAYWRIGHT_CHROMIUM_EXECUTABLE`.
