# Help, Support & Dispute Cases (`shared-help-support`)

## Overview & Access
- **Status:** `SPEC_READY`
- **Figma Frame:** `Shared Help & Support — LENNY Web` (`node-id: 2130:6506`, `1280x1748.3`)
- **Web Route:** `/support`
- **Required Role:** `PUBLIC` (FAQ browse) | `CUSTOMER` / `SERVICE_PROVIDER` (create/view own support cases & reports)
- **Onboarding / Verification Gating:** Submitting a `BOOKING_DISPUTE` or `SUPPORT` case requires authenticated `ACTIVE` participant ownership of the referenced `bookingId` or `requestId`.

## Figma Visual & Responsive Spec
- **Layout Hierarchy:**
  1. Breadcrumb & Hero Search Header (client-side FAQ search + category pills: `Getting Started`, `Requests & Proposals`, `Posting Fee`, `Bookings & Safety`).
  2. **Two-Column Layout (`70%` Main FAQ & Support Cases / `30%` Sticky Support Form & Emergency Guidance):**
     - *FAQ Accordion:* Smooth accessible disclosure panels covering Addis Ababa marketplace mechanics (no escrow/payout misinformation).
     - *My Support Cases Table (`GET /api/v1/me/support-cases`, authenticated only):* Shows `id`, `type` (`SUPPORT` | `BOOKING_DISPUTE`), `status` (`OPEN`, `IN_REVIEW`, `RESOLVED`, `CLOSED`), `bookingId`/`requestId` reference, `resolutionOutcome`, and expandable detail drawer (`GET /api/v1/me/support-cases/{caseId}`). Note: participant views never include `internalNote`.
     - *My Reports Table (`GET /api/v1/me/reports`):* Displays submitted moderation reports and current `status`.
     - *Right Sidebar Forms:* `Open Support / Booking Dispute Case` (`POST /api/v1/me/support-cases`) & `Submit Report` (`POST /api/v1/me/reports` with bounded `ReportCategory` and optional `USER`/`REQUEST`/`BOOKING`/`CONVERSATION` context) + local Addis Ababa emergency notice card.
- **Figma-to-Backend Reconciliation:**
  - Strip Figma `"dispute escrow holds"` and `"Fee Schedule & Payouts"` language.
  - For `BOOKING_DISPUTE`, clarify that submitting moves an eligible Booking to `UNDER_REVIEW` for platform team review — **never** promise refunds, payment reversals, or specific post-resolution Booking transitions.
- **Responsive Breakpoints:**
  - `>=1024px`: 70/30 layout.
  - `<1024px`: Stacked layout with case creation drawer/section below FAQs.

## API & Domain Contract
- **`GET /api/v1/me/support-cases?page=0&size=20`**, **`POST /api/v1/me/support-cases`**, **`GET /api/v1/me/support-cases/{caseId}`**
- **`GET /api/v1/me/reports?page=0&size=20`**, **`POST /api/v1/me/reports`**

## TDD Test Plan
- **Unit / Integration (Vitest + MSW):**
  - Renders public FAQ safely when unauthenticated without firing `/me/support-cases`.
  - Authenticated participant submits `SUPPORT` or `BOOKING_DISPUTE` (requiring `bookingId`) and `POST /api/v1/me/reports`, displaying status without `internalNote` and without refund promises.
- **Playwright E2E (`tests/e2e/support.spec.ts`):**
  - Searches FAQ, submits a support case, and inspects case detail drawer.

## User Notes & Change Requests
<!-- Add custom requirements or adjustments below. -->
