# Admin Dashboard Overview (`admin-overview-dashboard`)

## Overview & Access
- **Status:** `SPEC_READY`
- **Figma Frame:** `Html → Body` — Page 15 (`node-id: 2130:5601`, `1280x1146`)
- **Web Route:** `/admin`
- **Required Role:** `ADMIN`
- **Onboarding / Verification Gating:** Strictly `ADMIN` role (`403 security.access_denied` for `CUSTOMER`/`SERVICE_PROVIDER`).

## Figma Visual & Responsive Spec
- **Layout Hierarchy:**
  1. `AdminShell` layout (`240px` fixed white left sidebar `--shadow-sidebar` with `LENNY CONSOLE` badge + nav links `Overview`, `Users`, `Verifications`, `Jobs`, `Payments`, `Support`, `Settings`, plus `64px` translucent header `--color-bg-glass-white`).
  2. **Operational Context Header Card:** Live status pill (`ADDIS ABABA (EAT UTC+03:00)`), Admin welcome heading, current EAT date/time widget, and quick section jump tabs.
  3. **Summary Metric Cards (4-Col Row):**
     - `Total Accounts` (`totalCustomers` + `totalProviders` breakdown)
     - `Verifications Queue` (`verificationCounts` breakdown by `PENDING`/`APPROVED`/`REJECTED`)
     - `Jobs & Bookings` (`requestCounts`, `bookingCounts`, `completedServices`, `cancellationCount`)
     - `Posting Fees & Open Moderation` (`postingFeeCounts`, `openReports`, `openSupportCases`, `activeCategories`, `averageProviderRating`)
  4. **Recent Audit Events Table (`GET /api/v1/admin/audit-events`):** Newest-first activity ledger with `eventType` filter, `actorAccountId` filter, `subjectType`, `subjectId`, and `occurredAt` (plus `recentActivity` preview from `/admin/dashboard`).
- **Figma-to-Backend Reconciliation:**
  - Strip mock `"escrow resolution and mediation"` copy in Figma's overview alerts.
  - Display `averageProviderRating` only when non-null (otherwise `"Unrated"`).
- **Responsive Breakpoints:**
  - `>=1280px`: 240px sidebar + 4-col KPI row + full audit table.
  - `768px–1279px`: Collapsible drawer sidebar + 2×2 KPI grid.
  - `<768px`: Mobile-web drawer sidebar + single-column KPI cards + horizontally scrollable table.

## API & Domain Contract
- **`GET /api/v1/admin/dashboard`** -> `AdminDashboardMetrics`
- **`GET /api/v1/admin/audit-events?actorId=&eventType=&page=0&size=20`** -> `PageResponse<AdminActivityEvent>`
- **Privacy Rule:** Audit output intentionally omits secrets, message bodies, report/support descriptions, evidence bytes, and payment callback payloads.

## TDD Test Plan
- **Unit / Integration (Vitest + MSW):**
  - Renders `AdminDashboardMetrics` aggregates (`totalCustomers`, `totalProviders`, `completedServices`, `cancellationCount`, `openReports`, `openSupportCases`, `verificationCounts`, `postingFeeCounts`).
  - Filters `GET /api/v1/admin/audit-events` by `eventType` and `actorId` UUID and paginates via `PageResponse`.
  - Denies non-admin roles via `RequireRole` (`ADMIN`).
- **Playwright E2E (`tests/e2e/admin-overview.spec.ts`):**
  - Admin logs in, views dashboard metrics and audit event table, filters by `eventType`.

## User Notes & Change Requests
<!-- Add custom requirements or adjustments below. -->
