# Provider Verification Setup — Onboarding Step 2 (`provider-verification-setup`)

## Overview & Access
- **Status:** `SPEC_READY`
- **Figma Frame:** `Page 21: Provider Verification Setup — LENNY Web` (`node-id: 2130:8230`, `1280x1626.6`)
- **Web Route:** `/provider/onboarding/verification`
- **Required Role:** `SERVICE_PROVIDER`
- **Onboarding / Verification Gating:** Step 2 of 4 in Provider Onboarding (`GET /api/v1/providers/me/verification`). Submits evidence for independent administrator review.

## Figma Visual & Responsive Spec
- **Layout Hierarchy:**
  1. Stepper Header (`1. Profile` done -> `2. Verification` active -> `3. Availability` -> `4. Complete`).
  2. **Two-Column Layout (8 Cols Form / 4 Cols Info Sidebar):**
     - *Left Form:*
       - Status & Decision History Banner (`PENDING` before submission `submittedAt=null`, `PENDING` awaiting admin review `submittedAt!=null`, `REJECTED` showing `decisionReason` + resubmit unlocked, `APPROVED`).
       - Evidence Rows Builder (`1–10` items): Each file paired positionally with `{ identifier, type }` (e.g., `identifier: 'identity-front'`, `type: 'Identity evidence'`; `identifier: 'qualification-1'`, `type: 'Professional qualification'`). Accepts PDF, JPEG, PNG up to 10 MiB per file.
       - Previously Uploaded Evidence List: Displays `originalFilename`, `type`, `sizeBytes`, and authenticated `Preview / Download` via Bearer `fetchProtectedMediaBlobUrl` (`/api/v1/verifications/evidence/{evidenceId}/content`).
     - *Right Sidebar:* Honest verification notice explaining platform review scope, plus `Skip for Now / Continue to Availability` (`/provider/onboarding/availability`) and `Submit Verification Evidence` CTA.
- **Figma-to-Backend Reconciliation (Mandatory Copy Guard):**
  - **Strictly replace** Figma `"Official stamp verified by TVET Addis Ababa database"` and `"Live Officer Verification Desk"` claims! Verification means **platform review of submitted information only** — never imply government database queries, criminal/background checks, or safety/competence guarantees.
- **Responsive Breakpoints:**
  - `>=1024px`: 8/4 split layout.
  - `<1024px`: Single-column layout with review notice above upload dropzone.

## API & Domain Contract
- **`GET /api/v1/providers/me/verification`** -> `VerificationResponse`
- **`POST /api/v1/providers/me/verification/submissions`** — `multipart/form-data` with JSON part `metadata` (`{ evidence: [{ identifier, type }] }`) and positional `files` array; **do not manually set `Content-Type` boundary**.
- **`GET /api/v1/verifications/evidence/{evidenceId}/content`** — Bearer-protected binary download.
- **Handled `ProblemDetail.code`:** `VERIFICATION_ALREADY_PENDING`, `UNSUPPORTED_UPLOAD_TYPE`, `UPLOAD_TOO_LARGE`.

## TDD Test Plan
- **Unit / Integration (Vitest + MSW):**
  - Builds `FormData` with exact positional alignment between `metadata.evidence` JSON blob and `files` parts without manual `Content-Type` header.
  - Disables submission when `status === 'PENDING' && submittedAt !== null`; allows resubmission when `status === 'REJECTED'` or `submittedAt === null`.
  - Loads existing evidence preview with `Authorization: Bearer` (`fetchProtectedMediaBlobUrl`) and never claims government/TVET database verification.
- **Playwright E2E (`tests/e2e/provider-verification.spec.ts`):**
  - Uploads identity + qualification files, submits, sees `PENDING` review state, and advances to Step 3.

## User Notes & Change Requests
<!-- Add custom requirements or adjustments below. -->
