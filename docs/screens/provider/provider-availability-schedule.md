# Provider Weekly Availability Manager (`provider-availability-schedule`)

## Overview & Access
- **Status:** `SPEC_READY`
- **Figma Frame:** `Html → Body` — Page 14 (`node-id: 2130:5084`, `1280x1284`)
- **Web Route:** `/provider/availability`
- **Required Role:** `SERVICE_PROVIDER`
- **Onboarding / Verification Gating:** Accessible to any authenticated `SERVICE_PROVIDER`.

## Figma Visual & Responsive Spec
- **Layout Hierarchy:**
  1. Breadcrumb & Header (`Weekly Availability & Schedule`) + Master **`Available for New Work`** toggle (`available: boolean`).
  2. **Weekly Template Editor + Confirmed Bookings Calendar Context:**
     - *Weekly Template (`GET|PUT /api/v1/providers/me/availability`):* Interactive 7-day (`MONDAY`–`SUNDAY`) schedule matrix allowing multiple non-overlapping `startTime`–`endTime` local Addis Ababa wall-clock intervals (`maxItems: 100`). Presets (`Standard 08:00–17:00`, `Morning`, `Afternoon`) fill slots rapidly.
     - *Confirmed Bookings Sidebar / Calendar Overlay (`GET /api/v1/providers/me/bookings?status=CONFIRMED`):* Displays upcoming confirmed Booking windows alongside weekly availability so providers never confuse weekly template edits with existing Booking obligations. Clear caption: *"Weekly availability is a recurring Addis Ababa template; confirmed Bookings remain binding."*
- **Figma-to-Backend Reconciliation:**
  - Figma renders a monthly date picker (`8 Dates`, `14 Slots`, `Past`, `Off Duty`); `openapi.json` models availability strictly as a weekly template (`{ available, ranges: [{ dayOfWeek, startTime, endTime }] }`) plus separate confirmed Bookings. Reconcile the weekly template as the primary editable matrix and render monthly view strictly as read-only projection of weekly template + confirmed Bookings (no unbacked single-date blackout mutations).
- **Responsive Breakpoints:**
  - `>=1024px`: 8/4 split (7-day weekly slot editor + Confirmed Bookings preview).
  - `<1024px`: Stacked day cards with inline Add/Remove slot controls.

## API & Domain Contract
- **`GET /api/v1/providers/me/availability`** -> `ProviderAvailabilityResponse`
- **`PUT /api/v1/providers/me/availability`** -> `{ available, ranges }` (`minItems: 0, maxItems: 100`)
- **`GET /api/v1/providers/me/bookings`** -> `PageResponse<ProviderBookingResponse>`
- **Handled `ProblemDetail.code`:** `INVALID_AVAILABILITY_RANGE` (overlapping intervals or `startTime >= endTime`).

## TDD Test Plan
- **Unit / Integration (Vitest + MSW):**
  - Detects overlapping or inverted time ranges (`startTime >= endTime`) client-side and surfaces backend `INVALID_AVAILABILITY_RANGE` via `ProblemAlert`.
  - Toggles global `available` switch and submits `PUT /api/v1/providers/me/availability` with valid `HH:mm:ss` local times.
  - Displays confirmed Bookings alongside the weekly template without overwriting or cancelling them.
- **Playwright E2E (`tests/e2e/provider-availability.spec.ts`):**
  - Adds Monday/Wednesday availability ranges, saves, reloads page, and confirms persistence.

## User Notes & Change Requests
<!-- Add custom requirements or adjustments below. -->
