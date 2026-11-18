# Admin Posting Fee Metrics & Events (`admin-posting-fee-metrics`)

## Overview & Access
- **Status:** `VERIFIED`
- **Figma Frame:** `Admin Dashboard: Posting Fee Payments — LENNY` (`node-id: 2130:10949`, `1280x1454.5`)
- **Web Route:** `/admin/payments`
- **Required Role:** `ADMIN`
- **Onboarding / Verification Gating:** Strictly `ADMIN`.

## Figma Visual & Responsive Spec
- **Layout Hierarchy:**
  1. `AdminShell` (`Payments` / `Posting Fees` active).
  2. **Posting Fee KPI Cards (`GET /api/v1/admin/dashboard` -> `postingFeeCounts`):** Breakdown of Posting Fee transaction statuses (`SUCCESSFUL`, `PENDING`, `FAILED`) rendered accurately using backend integer counts.
  3. **Posting Fee Audit Events Table (`GET /api/v1/admin/audit-events`):** Filtered to posting-fee `eventType`s with `subjectId` (`requestId` / `paymentId`), `actorAccountId`, and `occurredAt`.
  4. **Explicit Scope Banner:** Clarifies this console tracks **Job Posting Fees only** — service payments, escrow, and provider payouts are intentionally absent from the platform.
- **Figma-to-Backend Reconciliation (Mandatory Exclusions):**
  - Remove Figma mock gateway transaction rows (`Telebirr Gateway Ref`, `CBE Birr Gateway`, service payout rows) and any unbacked payment-callback payload inspection, since `openapi.json` restricts audit output from exposing payment callback payloads and has no `GET /admin/posting-fees` list endpoint.
- **Responsive Breakpoints:**
  - `>=1024px`: 3-col KPI cards + audit table.
  - `<768px`: Single-column KPI cards + scrollable table.

## API & Domain Contract
- **`GET /api/v1/admin/dashboard`** (`postingFeeCounts`)
- **`GET /api/v1/admin/audit-events?eventType=...&page=0&size=20`** (`PageResponse<AdminActivityEvent>`)

## TDD Test Plan
- **Unit / Integration (Vitest + MSW):**
  - Renders `postingFeeCounts` keys and values directly from `/admin/dashboard`.
  - Queries `/admin/audit-events` cleanly and contains zero references to escrow, service payouts, or webhook callbacks.
- **Playwright E2E (`tests/e2e/admin-posting-fees.spec.ts`):**
  - Admin opens `/admin/payments`, inspects Posting Fee counts and event ledger.

## User Notes & Change Requests
<!-- Add custom requirements or adjustments below. -->
- **[2026-11-18 Sync]:** Verified implementation in `src/features/admin/AdminPostingFeeMetricsPage.tsx`, `src/features/admin/adminService.ts`, and `src/app/router.tsx` (`/admin/payments`). Covered by `tests/features/admin/adminPostingFeeMetrics.test.tsx` (3 Vitest integration tests) and `tests/e2e/admin-posting-fees.spec.ts` (1 Playwright E2E scenario across desktop/tablet/mobile-web viewports). Confirmed zero user change requests pending.
