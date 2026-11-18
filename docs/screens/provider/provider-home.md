# Provider Home Dashboard (`provider-home`)

## Overview & Access
- **Status:** `SPEC_READY`
- **Figma Frame:** `Html → Body` — Page 10 (`node-id: 2130:3833`, `1280x1147`)
- **Web Route:** `/provider`
- **Required Role:** `SERVICE_PROVIDER`
- **Onboarding / Verification Gating:** Reads `GET /api/v1/providers/me/onboarding`. Displays clear onboarding/verification status banner when `!setupComplete` or `!marketplaceEligible` (`PENDING` vs `REJECTED`), linking to `/provider/onboarding/profile` or `/onboarding/complete`.

## Figma Visual & Responsive Spec
- **Layout Hierarchy:**
  1. `ParticipantShell` header (`Home`, `Find Jobs`, `My Proposals & Invitations`, `My Bookings`, `Messages`, `Notifications` badge, Profile menu).
  2. **Welcome Header & Workflow Tabs:** Active Bookings (`CONFIRMED`, `IN_PROGRESS`, `COMPLETION_PENDING`), Open Direct Invitations (`PENDING` / `ACCEPTED`), and Completed/Cancelled History (`COMPLETED`, `CANCELLED`).
  3. **Job / Booking Cards:** Category pill, job summary, district (`generalArea`), scheduled window, agreed compensation in ETB, status indicator, and primary action (`View Booking` -> `/provider/bookings/:bookingId` or `Review Invitation` -> `/provider/invitations/:invitationId`).
  4. **Bottom Availability Summary & Fast Actions:** Live weekly availability summary (`available` flag + active `ranges` count from `GET /api/v1/providers/me/availability`) with shortcut to `/provider/availability` and `/provider/jobs`.
- **Figma-to-Backend Reconciliation:**
  - **Strictly remove** Figma's `"Escrow Secured (Telebirr)"` badge on booking cards — service payments and escrow do not exist.
  - Retain `COMPLETED` and `CANCELLED` bookings in history tab permanently.
- **Responsive Breakpoints:**
  - `>=1024px`: 2–3 column card grid.
  - `<768px`: Single-column stacked cards with scrollable status tabs.

## API & Domain Contract
- **`GET /api/v1/providers/me/onboarding`** -> `ProviderOnboardingStatusResponse`
- **`GET /api/v1/providers/me/bookings?page=0&size=20`** -> `PageResponse<ProviderBookingResponse>`
- **`GET /api/v1/providers/me/invitations?page=0&size=20`** -> `PageResponse<ProviderInvitationResponse>`
- **`GET /api/v1/providers/me/availability`** -> `ProviderAvailabilityResponse`

## TDD Test Plan
- **Unit / Integration (Vitest + MSW):**
  - Renders onboarding & marketplace eligibility gate banner accurately (`setupComplete: true` + `verificationStatus: 'PENDING'` clearly says ineligible until admin approval).
  - Never renders any `"Escrow"` or `"Telebirr Escrow"` text.
  - Paginates bookings and invitations cleanly using `PageResponse.items`.
- **Playwright E2E (`tests/e2e/provider-home.spec.ts`):**
  - Approved provider opens `/provider`, switches between Active Bookings and Invitations tabs, and opens booking detail.

## User Notes & Change Requests
<!-- Add custom requirements or adjustments below. -->
