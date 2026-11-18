# Account Settings, Security & Blocks (`shared-account-settings`)

## Overview & Access
- **Status:** `SPEC_READY`
- **Figma Frame:** `Shared Account Settings — LENNY Web` (`node-id: 2130:6968`, `1280x4783.9`)
- **Web Route:** `/settings`
- **Required Role:** `CUSTOMER` or `SERVICE_PROVIDER`
- **Onboarding / Verification Gating:** Any authenticated `ACTIVE` participant.

## Figma Visual & Responsive Spec
- **Layout Hierarchy:**
  1. Left Sidebar (`260px` / 3 cols): User identity snapshot (protected avatar loaded via Bearer `fetchProtectedMediaBlobUrl`, name/email, role badge, verification status pill) + section anchor menu (`Account & Profile`, `Contact Verification`, `Language & Notifications`, `Linked Sign-In`, `Blocked Accounts`, `Session`).
  2. Right Content Canvas (9 cols):
     - **Section 1 — Account & Profile Summary:** Photo uploader (`PUT /api/v1/me/profile-photo`, JPEG/PNG max 10 MiB, `DELETE /api/v1/me/profile-photo`), editable customer or provider profile fields (email read-only for customers; updating email/phone resets only that contact's verification flag).
     - **Section 2 — Phone OTP Verification:** Inline Ethio Telecom / Safaricom ET E.164 OTP request + cooldown timer + 6-digit verify (`POST /api/v1/me/contact-verification/phone/otp` & `/verify`).
     - **Section 3 — Language & Notification Preferences:** `EN` / `AM` switcher + notification toggles (`GET|PUT /api/v1/me/preferences`), syncing immediately with global `I18nProvider`.
     - **Section 4 — Google Identity Linking:** Explicit `Link Google Account` flow (`POST /api/v1/me/auth-identities/google` with Google `idToken` + platform Bearer JWT).
     - **Section 5 — Blocked Accounts Management:** Lists `GET /api/v1/me/blocks` with `Unblock` action (`DELETE /api/v1/me/blocks/{blockedAccountId}`) and clear notice that unblocking preserves message history and does not alter existing Bookings.
     - **Section 6 — Sign Out:** `Log Out` button calling `POST /api/v1/auth/logout` and clearing local session tokens.
- **Figma-to-Backend Reconciliation:**
  - Figma includes a `"Change Password"` form and `"5MB"` photo copy. There is **no** password-change endpoint in `openapi.json` (omit unbacked password-change form cleanly; enforce backend's 10 MiB photo limit).
- **Responsive Breakpoints:**
  - `>=1024px`: 3/9 sidebar + sections layout.
  - `<1024px`: Horizontal section pills at top + single-column cards.

## API & Domain Contract
- **`GET /api/v1/me`**, **`GET|PUT /api/v1/customers/me/profile`** or **`/providers/me/profile`**
- **`PUT|GET|DELETE /api/v1/me/profile-photo`** (max 10 MiB JPEG/PNG, `Cache-Control: no-store`)
- **`POST /api/v1/me/contact-verification/phone/otp`** & **`/verify`**
- **`POST /api/v1/me/auth-identities/google`**
- **`GET|PUT /api/v1/me/preferences`**
- **`GET|DELETE /api/v1/me/blocks`**, **`POST /api/v1/auth/logout`**

## TDD Test Plan
- **Unit / Integration (Vitest + MSW):**
  - Uploads and deletes profile photo via `PUT`/`DELETE /api/v1/me/profile-photo`, rendering protected bytes via Blob Object URL and revoking on unmount.
  - Links Google identity via `POST /api/v1/me/auth-identities/google`, handles `400` email mismatch and `409` already linked.
  - Lists and removes blocked accounts (`DELETE /api/v1/me/blocks/{id}`), updates `EN`/`AM` language preference, and signs out cleanly.
- **Playwright E2E (`tests/e2e/account-settings.spec.ts`):**
  - Updates language preference to `AM`, toggles notifications, removes a block, and logs out.

## User Notes & Change Requests
<!-- Add custom requirements or adjustments below. -->
