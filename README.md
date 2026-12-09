# LENNY Web

Front end of **LENNY**, a skilled-services marketplace for Addis Ababa.
React 18, Vite 5 and React Router 6, in plain JavaScript and CSS. English and Amharic.

## Requirements

- Node.js 18 or newer


## Scripts

```
npm run dev        development server
npm run build      production build in dist/
npm run preview    serve the production build
```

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
