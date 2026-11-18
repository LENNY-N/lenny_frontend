# Authentication — Login, Sign Up & Google Linking (`auth-login-signup`)

## Overview & Access
- **Status:** `SPEC_READY`
- **Figma Frame:** `LENNY Web — Page 2: Authentication (Login & Sign Up)` (`node-id: 2130:288`, `1280x968`)
- **Web Routes:** `/auth/login`, `/auth/signup`, `/auth/link-google`
- **Required Role:** `PUBLIC` (unauthenticated guests; authenticated users redirect to role dashboard `/customer`, `/provider`, or `/admin`)
- **Onboarding / Verification Gating:** None; after login/signup, role shell inspects `/customers/me/onboarding` or `/providers/me/onboarding`.

## Figma Visual & Responsive Spec
- **Layout Hierarchy:**
  1. Minimal header (`64px` `--color-bg-glass`) with LENNY logo and `Back to Home` link (`/`).
  2. Centered `Authentication Master Card` (`max-width: 1024px`, `min-height: 660px`, `border-radius: 12px`, `--shadow-xs`):
     - **Left Panel (`42%`, `#004341`):** Subtle architectural glow orbs, locality badge (`SKILLED SERVICES MARKETPLACE` + `Addis Ababa • አዲስ አበባ`), `32px` bold white headline, 3 value bullets (`11 sub-cities`, `Transparent ETB proposals`, `Structured proposals & direct coordination`), bottom trust footer (`rgba(13, 92, 90, 0.4)`).
     - **Right Panel (`58%`, `#ffffff`):** Segmented mode switcher (`Log In` | `Sign Up` in `#e5eeff` track with white active tab), form title/subtitle, inputs on `#eef4ff` surface (`44px` height, `8px` radius), password visibility toggle, primary CTA (`#004341` full-width `44px`), `OR CONTINUE WITH` divider, Google Identity Services button (`Continue with Google`), and mode switch link.
  3. **Trust Sub-Bar & Footer:** TLS notice, Ethio Telecom & Safaricom ET SMS notice, `Need Help?` (`/support`), and `English | አማርኛ` toggle.
- **Figma-to-Backend Reconciliation:**
  - Figma login label says `"Email or Phone Number"`, whereas OpenAPI `LoginRequest` requires `{ email, password }` (`format: email`). Render `"Email Address"` (`type="email"`) so client validation matches backend contract.
  - Sign-Up mode includes an explicit **Account Role selector** (`Customer` -> `CUSTOMER` | `Service Provider` -> `SERVICE_PROVIDER`, never `ADMIN`) because registration routes to separate endpoints (`/auth/register/customers` vs `/auth/register/service-providers`) and Google first-time sign-in requires `requestedRole`.
  - Provider sign-up exposes optional E.164 `phone` (`+251...`). Password validation enforces `12–128` characters.
  - Omit `"Forgot Password?"` fake mutation (no password-reset endpoint in `openapi.json`); replace with informational support link `/support` if user needs account assistance.
  - Replace Figma `"2FA Available"` copy with accurate `"Contact Verification After Sign-Up"` / `"Platform Session Secured"`.
- **Responsive Breakpoints:**
  - `>=1024px`: Two-column `1024px` split card.
  - `768px–1023px`: Full-width stacked or compact two-column card (`padding: 24px`).
  - `<768px`: Single-column form card (Left branding condensed into compact top banner).
- **UI States:**
  - *Loading:* Disabled submit/Google controls with spinner during auth request.
  - *Validation Error:* Inline field feedback for invalid email, password `<12` or `>128` chars, invalid E.164 phone.
  - *Google Link Collision:* Dedicated prompt/step at `/auth/link-google` when `identity.google_account_link_required` is returned, keeping Google `idToken` in memory only.
  - *ProblemDetail Error:* `ProblemAlert` mapping `identity.invalid_credentials`, `identity.account_inactive`, `identity.contact_already_registered`, `identity.google_auth_unavailable`.

## API & Domain Contract
- **`POST /api/v1/auth/login`** — Body: `{ email, password }` -> `200 AuthResponse`.
- **`POST /api/v1/auth/register/customers`** — Body: `{ email, password }` (no `role` field) -> `201 AuthResponse`.
- **`POST /api/v1/auth/register/service-providers`** — Body: `{ email, password, phone? }` (no `role` field) -> `201 AuthResponse`.
- **`POST /api/v1/auth/google`** — Body: `{ idToken, requestedRole?, phone? }` (`CUSTOMER` or `SERVICE_PROVIDER` only). Never send `idToken` in `Authorization: Bearer`.
- **`POST /api/v1/me/auth-identities/google`** — Bearer platform JWT + `{ idToken }` -> `200 ExternalIdentityResponse`.
- **Handled `ProblemDetail.code`:** `request.validation_failed`, `identity.invalid_credentials`, `identity.account_inactive`, `identity.contact_already_registered`, `identity.google_account_link_required`, `identity.google_auth_unavailable`.

## TDD Test Plan
- **Unit / Integration (Vitest + MSW):**
  - Validates 12–128 char password and E.164 phone format before calling register endpoints; ensures zero `role` field is sent in native registration payloads.
  - Switches between Customer and Service Provider registration endpoints cleanly.
  - Handles `identity.google_account_link_required` by storing `idToken` strictly in memory, prompting native login, and calling `POST /api/v1/me/auth-identities/google` with Bearer platform JWT.
  - Surfaces `ProblemAlert` with `requestId` for `identity.invalid_credentials` and `identity.account_inactive`.
- **Playwright E2E (`tests/e2e/auth.spec.ts`):**
  - Registers a customer and redirects to `/customer`.
  - Registers a provider and redirects to `/provider/onboarding/profile`.
  - Logs in as admin and redirects to `/admin`.

## User Notes & Change Requests
<!-- Add custom requirements or adjustments below. -->
