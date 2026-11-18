# Admin Jobs & Bookings Operations Ledger (`admin-jobs-operations`)

## Overview & Access
- **Status:** `SPEC_READY`
- **Figma Frame:** `Admin Dashboard: Jobs Management — LENNY` (`node-id: 2130:9794`, `1280x1459.9`)
- **Web Route:** `/admin/jobs`
- **Required Role:** `ADMIN`
- **Onboarding / Verification Gating:** Strictly `ADMIN`.

## Figma Visual & Responsive Spec
- **Layout Hierarchy:**
  1. `AdminShell` (`Jobs` active).
  2. Operational Summary KPI Cards derived from `GET /api/v1/admin/dashboard` (`requestCounts` by status `DRAFT`/`AWAITING_POSTING_FEE`/`OPEN`/`PROVIDER_SELECTED`/`CANCELLED`; `bookingCounts` by status `CONFIRMED`/`IN_PROGRESS`/`COMPLETION_PENDING`/`COMPLETED`/`UNDER_REVIEW`/`CANCELLED`; `completedServices`; `cancellationCount`).
  3. **Request & Booking Audit Ledger (7 Cols Table / 5 Cols Detail Inspector):**
     - Paginated newest-first event stream from `GET /api/v1/admin/audit-events` filtered to service-request & booking event types, with `actorId` UUID filter and page controls.
     - Inspector displays selected event's `id`, `eventType`, `actorAccountId`, `subjectType`, `subjectId`, `occurredAt`, and quick links to related Support Cases (`/admin/support`) if a booking is `UNDER_REVIEW`.
- **Figma-to-Backend Reconciliation:**
  - `openapi.json` does **not** expose a separate `GET /api/v1/admin/requests` or `GET /api/v1/admin/bookings` listing endpoint. Render authoritative dashboard aggregate breakdowns (`requestCounts`, `bookingCounts`) + `GET /api/v1/admin/audit-events` cleanly without fabricating unbacked job list endpoints.
- **Responsive Breakpoints:**
  - `>=1024px`: 7/5 split table + event inspector.
  - `<1024px`: Stacked summary metrics + scrollable table.

## API & Domain Contract
- **`GET /api/v1/admin/dashboard`** -> `AdminDashboardMetrics` (`requestCounts`, `bookingCounts`, `completedServices`, `cancellationCount`)
- **`GET /api/v1/admin/audit-events?actorId=&eventType=&page=0&size=20`** -> `PageResponse<AdminActivityEvent>`

## TDD Test Plan
- **Unit / Integration (Vitest + MSW):**
  - Renders `requestCounts` and `bookingCounts` maps accurately from `/admin/dashboard` without mocking nonexistent `/admin/bookings` endpoints.
  - Paginates and filters `/admin/audit-events` by `eventType` and `actorId`.
- **Playwright E2E (`tests/e2e/admin-jobs.spec.ts`):**
  - Admin navigates to `/admin/jobs`, inspects request/booking status counts, and filters audit events.

## User Notes & Change Requests
<!-- Add custom requirements or adjustments below. -->
