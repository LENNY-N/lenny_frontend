# Customer Profile & Verification Setup (`customer-profile-setup`)

## Overview & Access
- **Status:** `SPEC_READY`
- **Figma Frame:** `Page 19: Customer Profile Setup — LENNY Web` (`node-id: 2130:7586`, `1280x1237.7`)
- **Web Routes:** `/customer/onboarding/profile`, `/customer/onboarding/verification`
- **Required Role:** `CUSTOMER`
- **Onboarding / Verification Gating:** Guides customer from `NOT_STARTED` / `IN_PROGRESS` to `setupComplete: true`, phone OTP verification, and optional/required marketplace verification document submission.

## Figma Visual & Responsive Spec
- **Layout Hierarchy:**
  1. Onboarding progression header (`Step 1: Profile & Contact` $\rightarrow$ `Step 2: Identity Review`).
  2. **Profile Setup Card:**
     - Profile photo uploader (`PUT /api/v1/me/profile-photo`, JPEG/PNG <=10 MiB, `DELETE /api/v1/me/profile-photo`, preview loaded via Bearer `fetchProtectedMediaBlobUrl`).
     - `Full Name *` (`fullName`, 2–160 chars).
     - `Email Address` (read-only assertion matching authenticated account email; shows `emailVerified` badge).
     - `Phone Number` (optional E.164 `+251...`; saving a new/changed phone resets `phoneVerified=false`) + inline **Phone OTP Verification Drawer** (`Send Code`, cooldown countdown from `resendAvailableAt`, 6-digit OTP input -> `Verify`).
     - `Preferred Language *` (`EN` | `AM`).
     - `Addis Ababa District *` (`serviceAreaId` dropdown populated strictly from `GET /api/v1/districts`; retains existing legacy ID if unchanged during unrelated edits).
  3. **Verification Submission Card (`/customer/onboarding/verification`):**
     - Shows current status (`PENDING`, `APPROVED`, `REJECTED`), `submittedAt`, and `decisionReason` if rejected.
     - Multipart uploader pairing each file with `{ identifier, type }` metadata descriptor (`PDF`, `JPEG`, `PNG`, max 10 MiB per file).
     - Compliant explainer copy: verification represents platform review of submitted documents only (never government/background check or safety guarantee).
- **Responsive Breakpoints:**
  - `>=1024px`: Centered `800px` setup container with 2-column form fields.
  - `<768px`: Single-column form inputs and stacked OTP controls.
- **UI States:**
  - *404 Profile:* Treated cleanly as first-time profile creation (`PUT /api/v1/customers/me/profile`).
  - *OTP Cooldown:* Disables resend button until `resendAvailableAt` elapses; handles `429` cooldown/rate limits.
  - *Pending Lock:* Disables resubmission while `verificationStatus === 'PENDING'` and `submittedAt !== null` (`VERIFICATION_ALREADY_PENDING`).

## API & Domain Contract
- **`GET /api/v1/customers/me/onboarding`**, **`GET /api/v1/districts`**
- **`GET /api/v1/customers/me/profile`** (`404` if unset) & **`PUT /api/v1/customers/me/profile`**
- **`PUT|GET|DELETE /api/v1/me/profile-photo`** (multipart part `file`, no manual `Content-Type` boundary)
- **`POST /api/v1/me/contact-verification/phone/otp`** (`202` `{ challengeId, expiresAt, resendAvailableAt }`) & **`POST .../verify`** (`{ challengeId, code }`)
- **`GET /api/v1/customers/me/verification`** & **`POST /api/v1/customers/me/verification/submissions`** (positional `metadata.evidence` JSON blob + `files` parts)
- **Handled `ProblemDetail.code`:** `PROFILE_INVALID`, `PROFILE_PHOTO_INVALID`, `PROFILE_PHOTO_TOO_LARGE`, `PROFILE_PHOTO_UNSUPPORTED_TYPE`, `VERIFICATION_ALREADY_PENDING`, `UNSUPPORTED_UPLOAD_TYPE`, `UPLOAD_TOO_LARGE`.

## TDD Test Plan
- **Unit / Integration (Vitest + MSW):**
  - Populates district selector strictly from `GET /api/v1/districts` and keeps `email` read-only.
  - Enforces OTP resend cooldown timer from `resendAvailableAt` after `202` response and verifies 6-digit code.
  - Uploads photo via `FormData` with part `file` without manual `Content-Type` header and displays via Blob Object URL.
  - Submits verification evidence with positional matching between `metadata.evidence` and `files`.
- **Playwright E2E (`tests/e2e/customer-onboarding.spec.ts`):**
  - Completes customer profile setup, requests & verifies phone OTP, uploads verification document.

## User Notes & Change Requests
<!-- Add custom requirements or adjustments below. -->
