# Admin Verification Review Queue (`admin-verifications`)

## Overview & Access
- **Status:** `SPEC_READY`
- **Figma Frame:** `Admin Dashboard: Provider Verifications — LENNY` (`node-id: 2130:9194`, `1280x1470.5`)
- **Web Routes:** `/admin/verifications`, `/admin/verifications/:verificationId`
- **Required Role:** `ADMIN`
- **Onboarding / Verification Gating:** Strictly `ADMIN`.

## Figma Visual & Responsive Spec
- **Layout Hierarchy:**
  1. `AdminShell` (`Verifications` active).
  2. Header + **Subject Type & Status Filters:**
     - `subjectType` segmented filter: `PROVIDER` | `CUSTOMER` | `All` *(note exact OpenAPI enum `'CUSTOMER' | 'PROVIDER'`)*.
     - `status` filter: `PENDING` (default) | `APPROVED` | `REJECTED` | `All`.
  3. **Split Workspace (7 Cols Queue Table / 5 Cols Inspector Panel):**
     - *Queue Table (`GET /api/v1/admin/verifications`):* Displays `id`, `subjectType`, `subjectUserId`, `status`, `submittedAt`, `updatedAt`. Clicking a row selects it into the Inspector Panel (and updates `/admin/verifications/:verificationId`).
     - *Inspector Panel (`GET /api/v1/admin/verifications/{verificationId}`):*
       - Displays `submissions[]` with each `VerificationEvidenceResponse` (`identifier`, `type`, `originalFilename`, `contentType`, `sizeBytes`, `uploadedAt`).
       - Inline preview / download for each evidence item via Bearer `fetchProtectedMediaBlobUrl` (`/api/v1/verifications/evidence/{evidenceId}/content` — supports inline `<img>` for JPEG/PNG and inline `<object>`/`<iframe>`/download for PDF).
       - Append-only `decisions[]` audit trail (`decidedAt`, `resultingStatus`, `reviewerAdminId`, `reason`).
       - **Compliance Decision Form (enabled ONLY when `status === 'PENDING' && submittedAt !== null`):** `decision` (`APPROVED` | `REJECTED`), mandatory `reason` (min 3 / max 2000 chars), `Approve` / `Reject` submit actions calling `POST /api/v1/admin/verifications/{verificationId}/decision`.
- **Figma-to-Backend Reconciliation (Mandatory Copy Guard):**
  - **Strictly remove** Figma's `"National ID database confirms name, biometric facial alignment..."` text and fake sub-city verification percentages (`"96% verified"`). Never imply automated government database checks or biometrics.
- **Responsive Breakpoints:**
  - `>=1024px`: 7/5 table + sticky inspector panel.
  - `<1024px`: Full-width table routing or sliding into inspector panel on row select.

## API & Domain Contract
- **`GET /api/v1/admin/verifications?subjectType=PROVIDER&status=PENDING&page=0&size=20`** -> `PageResponse<VerificationSummaryResponse>`
- **`GET /api/v1/admin/verifications/{verificationId}`** -> `VerificationResponse`
- **`POST /api/v1/admin/verifications/{verificationId}/decision`** -> `{ decision: 'APPROVED' | 'REJECTED', reason }` -> `VerificationResponse`
- **`GET /api/v1/verifications/evidence/{evidenceId}/content`** — Bearer byte stream.
- **Handled `ProblemDetail.code`:** `VERIFICATION_NOT_FOUND`, `INVALID_VERIFICATION_TRANSITION`, `FORBIDDEN_VERIFICATION_ACCESS`.

## TDD Test Plan
- **Unit / Integration (Vitest + MSW):**
  - Sends exact `subjectType=PROVIDER` / `subjectType=CUSTOMER` query parameter per OpenAPI enum.
  - Fetches evidence preview using `Authorization: Bearer` via `fetchProtectedMediaBlobUrl` and revokes Object URL on selection change/unmount.
  - Enables decision buttons only for submitted `PENDING` items, requires `reason >= 3` chars, submits decision, and appends decision history cleanly.
- **Playwright E2E (`tests/e2e/admin-verifications.spec.ts`):**
  - Admin filters `PROVIDER` + `PENDING`, opens a verification, previews evidence, and approves/rejects with a reason.

## User Notes & Change Requests
<!-- Add custom requirements or adjustments below. -->
