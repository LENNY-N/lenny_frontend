# Booking Detail, Lifecycle & Reciprocal Feedback (`booking-detail`)

## Overview & Access
- **Status:** `SPEC_READY`
- **Figma Frame:** `Html → Body` — Page 9 (`node-id: 2130:3443`, `1280x1861.5`)
- **Web Routes:** `/customer/bookings/:bookingId` (`CUSTOMER`), `/provider/bookings/:bookingId` (`SERVICE_PROVIDER`)
- **Required Role:** `CUSTOMER` (for `/customer/bookings/:bookingId`) or `SERVICE_PROVIDER` (for `/provider/bookings/:bookingId`)
- **Onboarding / Verification Gating:** Confirmed Booking owner/selected provider only (`403 BOOKING_NOT_OWNED` otherwise). Suspended/deactivated accounts cannot execute lifecycle transitions.

## Figma Visual & Responsive Spec
- **Layout Hierarchy:**
  1. Breadcrumb (`My Jobs` / `Booking #...`).
  2. **Top Booking Header Card:** Service summary, status pill (`CONFIRMED`, `IN_PROGRESS`, `COMPLETION_PENDING`, `COMPLETED`, `UNDER_REVIEW`, `CANCELLED`), scheduled start–end window, and role-appropriate lifecycle CTAs:
     - **Provider (`CONFIRMED`):** `Start Service` (`POST .../start` -> `IN_PROGRESS`). **Strictly NO provider cancel button.**
     - **Provider (`IN_PROGRESS`):** `Report Work Complete` (`POST .../report-complete` -> `COMPLETION_PENDING`).
     - **Customer (`CONFIRMED`):** `Cancel Booking` (`POST .../cancel` with optional `reason` <= 500 chars -> `CANCELLED`). *Only available while `CONFIRMED`!*
     - **Customer (`COMPLETION_PENDING`):** `Confirm Completion` (`POST .../confirm-completion` -> `COMPLETED`).
     - **Customer (Post-start: `IN_PROGRESS` / `COMPLETION_PENDING`):** `Open Support / Dispute Case` (`POST /api/v1/me/support-cases` with `type: 'BOOKING_DISPUTE'`, `bookingId`, `description`).
  3. **Two-Column Grid (`68%` Main / `32%` Sidebar):**
     - *Main Left:*
       - Dynamic Status Notice Panel explaining current stage & next actor.
       - **Job Information Card:** Description, `generalArea`, **Exact Location & Customer Phone** (shown to Customer AND **selected Provider on `ProviderBookingResponse`**; never leaked elsewhere), `scheduledStart`/`scheduledEnd`, diagnostic photo attachments loaded via Bearer `fetchProtectedMediaBlobUrl`.
       - **Append-only `statusHistory` Timeline:** Chronological list rendering `fromStatus -> toStatus`, `actorContext`, `occurredAt`, and optional `reason`.
       - **Reciprocal Feedback Card (when `status === 'COMPLETED'`):** Single submission form (`rating` 1–5 stars + optional `comment` <=2000 chars) calling `POST .../provider-feedback` (Customer) or `POST .../customer-feedback` (Provider). Disables double submit and displays submitted state/conflict safely.
     - *Right Sidebar:*
       - Agreed Service Price (`agreedPrice` + `currency` ETB) with note: *"Agreed via proposal; platform does not process or escrow service payments."*
       - `Open Conversation` (`POST /api/v1/me/conversations` with `{ bookingId }`) -> `/messages/:conversationId`.
       - `Report Issue` (`POST /api/v1/me/reports` with `relatedEntityType: 'BOOKING'`, `relatedEntityId: bookingId`) & `Support / Dispute` link (`/support`).
- **Figma-to-Backend Reconciliation (Critical Scope Exclusions):**
  - Remove Figma's `"Interactive Prototype Simulation Bar"` and any `"Escrow"`, `"Release Escrow"`, or `"Service Payment Settled via Platform"` wording.
  - Never expose a Provider Cancel action or promise a refund/post-resolution state on `UNDER_REVIEW` disputes.
- **Responsive Breakpoints:**
  - `>=1024px`: 68/32 split layout.
  - `<1024px`: Single-column layout with lifecycle action bar and price card pinned cleanly.

## API & Domain Contract
- **Customer:** `GET /api/v1/customers/me/bookings/{bookingId}`, `POST .../confirm-completion`, `POST .../cancel`, `POST .../provider-feedback` (`201`).
- **Provider:** `GET /api/v1/providers/me/bookings/{bookingId}` (`exactLocation`, `customerPhone`), `POST .../start`, `POST .../report-complete`, `POST .../customer-feedback` (`201`).
- **Shared:** `GET /api/v1/requests/attachments/{attachmentId}/content` (Bearer), `POST /api/v1/me/conversations`, `POST /api/v1/me/support-cases`, `POST /api/v1/me/reports`.
- **Handled `ProblemDetail.code`:** `BOOKING_NOT_OWNED`, `BOOKING_INVALID_TRANSITION`, duplicate/non-completed feedback conflict errors.

## TDD Test Plan
- **Unit / Integration (Vitest + MSW):**
  - Customer view renders Cancel only when `status === 'CONFIRMED'`, renders Confirm Completion only when `status === 'COMPLETION_PENDING'`, and renders Feedback form only when `status === 'COMPLETED'`.
  - Provider view displays `exactLocation` and `customerPhone` from `ProviderBookingResponse`, renders Start (`CONFIRMED`) and Report Complete (`IN_PROGRESS`), and **never renders any Provider Cancel button**.
  - Renders append-only `statusHistory` entries in order and handles idempotent retry responses cleanly.
  - Submits 1–5 rating reciprocal feedback and handles duplicate submission conflicts gracefully.
- **Playwright E2E (`tests/e2e/booking-lifecycle.spec.ts`):**
  - Walks through Provider `start` -> `report-complete` -> Customer `confirm-completion` -> reciprocal feedback submission.

## User Notes & Change Requests
<!-- Add custom requirements or adjustments below. -->
