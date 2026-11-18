# Admin Support, Reports & Feedback Moderation (`admin-support-disputes-moderation`)

## Overview & Access
- **Status:** `VERIFIED`
- **Figma Frame:** `Admin Dashboard: Support & Disputes — LENNY` (`node-id: 2130:11527`, `1280x1405`)
- **Web Route:** `/admin/support`
- **Required Role:** `ADMIN`
- **Onboarding / Verification Gating:** Strictly `ADMIN`.

## Figma Visual & Responsive Spec
- **Layout Hierarchy:**
  1. `AdminShell` (`Support` active).
  2. **Three Moderation & Support Tabs:**
     - **Tab 1 — Support & Dispute Cases (`GET /api/v1/admin/support-cases`):**
       - Status filter (`OPEN`, `IN_REVIEW`, `RESOLVED`, `CLOSED`).
       - Table + Detail Drawer (`GET /api/v1/admin/support-cases/{caseId}` showing `type`, `status`, `description`, `bookingId`, `requestId`, `internalNote` — admin-only, `resolutionOutcome`, `resolvedAt`).
       - Review Form (`POST /api/v1/admin/support-cases/{caseId}/review`): `{ status, internalNote?, resolutionOutcome? }`. Clear notice: resolving records outcome only; performs no refund/payout and does not automatically transition an `UNDER_REVIEW` Booking.
     - **Tab 2 — User Reports Queue (`GET /api/v1/admin/reports`):**
       - Status filter (`OPEN`, `IN_REVIEW`, `RESOLVED`, `DISMISSED`).
       - Detail + Review Form (`POST /api/v1/admin/reports/{reportId}/review`): `{ status, moderationNote? }`.
     - **Tab 3 — Feedback Moderation (`GET /api/v1/admin/feedback`):**
       - Lists `AdminFeedbackResponse` (`bookingId`, `direction`, `rating`, `comment`, `visible`, `moderatedAt`, `moderatedBy`, `moderationReason`).
       - Action: `Hide from Public` / `Restore Visibility` (`POST /api/v1/admin/feedback/{feedbackId}/moderation` with `{ visible, reason? }`), preserving original feedback evidence.
- **Responsive Breakpoints:**
  - `>=1024px`: Tabbed split table + right-hand review drawer.
  - `<1024px`: Stacked table + modal/drawer review form.

## API & Domain Contract
- **`GET /api/v1/admin/support-cases?status=&page=0&size=20`**, **`GET /api/v1/admin/support-cases/{caseId}`**, **`POST /api/v1/admin/support-cases/{caseId}/review`**
- **`GET /api/v1/admin/reports?status=&page=0&size=20`**, **`POST /api/v1/admin/reports/{reportId}/review`**
- **`GET /api/v1/admin/feedback?page=0&size=20`**, **`POST /api/v1/admin/feedback/{feedbackId}/moderation`**

## TDD Test Plan
- **Unit / Integration (Vitest + MSW):**
  - Reviews support cases including admin-only `internalNote` and `resolutionOutcome`, without promising refunds or fake booking state transitions.
  - Reviews reports across `OPEN`/`IN_REVIEW`/`RESOLVED`/`DISMISSED`.
  - Toggles feedback `visible: false/true` via `POST .../moderation` with optional reason while keeping original feedback row intact.
- **Playwright E2E (`tests/e2e/admin-moderation.spec.ts`):**
  - Admin resolves a support case, dismisses a report, and hides/restores a feedback item.

## User Notes & Change Requests
<!-- Add custom requirements or adjustments below. -->
- **[2026-11-18 Sync]:** Verified implementation in `src/features/admin/AdminSupportModerationPage.tsx`, `src/features/admin/adminService.ts`, and `src/app/router.tsx` (`/admin/support`). Covered by `tests/features/admin/adminSupportModeration.test.tsx` (4 Vitest integration tests) and `tests/e2e/admin-moderation.spec.ts` (1 Playwright E2E scenario across desktop/tablet/mobile-web viewports). Confirmed zero user change requests pending.
