# Customer Home Dashboard (`customer-home`)

## Overview & Access
- **Status:** `SPEC_READY`
- **Figma Frame:** `Html → Body` — Page 3 (`node-id: 2130:466`, `1280x1605.5`)
- **Web Route:** `/customer`
- **Required Role:** `CUSTOMER`
- **Onboarding / Verification Gating:** Reads `GET /api/v1/customers/me/onboarding`. Displays clear readiness banner if `!setupComplete` (links to `/customer/onboarding/profile`) or if `verificationStatus !== 'APPROVED'` (links to `/customer/onboarding/verification`), distinguishing contact verification from marketplace eligibility.

## Figma Visual & Responsive Spec
- **Layout Hierarchy:**
  1. `ParticipantShell` header (`Home`, `Find Providers`, `My Jobs`, `Messages`, `Notifications` badge, profile menu).
  2. **Welcome Section:** Greeting using customer profile `fullName` (or email prefix fallback), prompt `"What service do you need today?"`, and district pill (`serviceAreaName`).
  3. **Primary Actions (2-Col Equal Cards):**
     - `Find a Provider` -> `/providers`
     - `Post a Job` -> `/customer/requests/new`
  4. **Current Jobs / Bookings Summary (3-Col Cards):** Active requests & confirmed bookings fetched from `GET /api/v1/customers/me/requests` and `GET /api/v1/customers/me/bookings` with `View All Jobs` (`/customer/jobs`).
  5. **Browse Categories Grid (3×2):** Active categories from `GET /api/v1/categories` linking to `/providers?categoryId=...`.
  6. **Recent Notifications / Activity Preview:** Latest items from `GET /api/v1/me/notifications?page=0&size=5`.
- **Responsive Breakpoints:**
  - `>=1024px`: 2-col primary actions, 3-col active job cards, 3-col category grid.
  - `768px–1023px`: 2-col actions, 2-col active jobs, 2-col categories.
  - `<768px`: Single-column stacked layout.
- **UI States:**
  - *Loading:* Skeleton blocks for greeting pill, action cards, and jobs grid.
  - *Empty Jobs:* EmptyState guiding user to Find a Provider or Post a Job.
  - *Error:* `ProblemAlert` with retry.

## API & Domain Contract
- **`GET /api/v1/customers/me/onboarding`** -> `CustomerOnboardingStatusResponse` (`setupComplete`, `setupStatus`, `verificationStatus`, `marketplaceEligible`, `contactVerification`, `requirements`).
- **`GET /api/v1/customers/me/profile`** -> `CustomerProfileResponse` (handles `404` when profile not yet created without crashing).
- **`GET /api/v1/customers/me/requests?page=0&size=6`** -> `PageResponse<CustomerServiceRequestResponse>`.
- **`GET /api/v1/customers/me/bookings?page=0&size=6`** -> `PageResponse<CustomerBookingResponse>`.
- **`GET /api/v1/categories`** & **`GET /api/v1/me/notifications?page=0&size=5`**.
- **Domain Rules:** Never infer onboarding completion from missing profile fields; rely exclusively on `GET /api/v1/customers/me/onboarding`.

## TDD Test Plan
- **Unit / Integration (Vitest + MSW):**
  - Renders onboarding checklist banner when `setupComplete: false` or `marketplaceEligible: false`, even if `setupComplete: true`.
  - Handles `404` on `/customers/me/profile` gracefully for brand-new customers and routes CTA to `/customer/onboarding/profile`.
  - Renders active requests and bookings using `PageResponse.items`.
- **Playwright E2E (`tests/e2e/customer-home.spec.ts`):**
  - Authenticated customer lands on `/customer`, sees district pill and onboarding readiness state, and navigates to `/customer/requests/new`.

## User Notes & Change Requests
<!-- Add custom requirements or adjustments below. -->
