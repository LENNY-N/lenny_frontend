# Provider Open Job Feed & Job Detail (`provider-jobs-feed-detail`)

## Overview & Access
- **Status:** `SPEC_READY`
- **Figma Frame:** `Html → Body` — Page 11 (`node-id: 2130:4111`, `1280x1406.25`)
- **Web Routes:** `/provider/jobs`, `/provider/jobs/:requestId`
- **Required Role:** `SERVICE_PROVIDER`
- **Onboarding / Verification Gating:** Requires `marketplaceEligible === true` (`ACTIVE` + `APPROVED` + matching categories). If `marketplaceEligible === false`, displays clear eligibility lock screen without hitting restricted feed or surfacing clean `403` `ProblemAlert`.

## Figma Visual & Responsive Spec
- **Layout Hierarchy:**
  1. **Job Feed (`/provider/jobs`):** Category-matched `OPEN` Job Postings (`GET /api/v1/providers/me/jobs?page=0&size=20`). Each card shows category (`EN`/`AM`), job description preview, `generalArea`, `preferredDate`/`Time`, `budgetMin`–`budgetMax` (ETB), `urgency`, `publishedAt`, and `View Job & Propose` CTA.
  2. **Job Detail & Proposal Submission (`/provider/jobs/:requestId`):**
     - *Left Main (68%):* Full job description, service category, general area (privacy note: exact street address & customer phone remain hidden until a Booking is confirmed), preferred schedule, expected budget, special instructions, and diagnostic photo attachments (loaded via Bearer `fetchProtectedMediaBlobUrl` on `/api/v1/requests/attachments/{attachmentId}/content`).
     - *Right Sticky Sidebar (32%):* **Submit Proposal Form** (`proposedPrice` ETB decimal-safe >0, `expectedTimeline` 2–500 chars, `providerMessage` 10–4000 chars, optional `conditions` <=2000 chars) + **Open Conversation** (`POST /api/v1/me/conversations` with `{ requestId }`).
- **Figma-to-Backend Reconciliation:**
  - Replace Figma hotline/phone placeholder (`8242`) with link to `/support` (`Help & Support`).
- **Responsive Breakpoints:**
  - `>=1024px`: 68/32 detail + sticky proposal form.
  - `<1024px`: Single-column layout with proposal form below attachments.

## API & Domain Contract
- **`GET /api/v1/providers/me/jobs?page=0&size=20`** -> `PageResponse<ProviderJobResponse>`
- **`GET /api/v1/providers/me/jobs/{requestId}`** -> `ProviderJobResponse`
- **`POST /api/v1/providers/me/requests/{requestId}/proposals`** -> `ProposalResponse`
- **`GET /api/v1/requests/attachments/{attachmentId}/content`** (Bearer byte stream)
- **`POST /api/v1/me/conversations`** (`{ requestId }`)
- **Handled `ProblemDetail.code`:** `JOB_NOT_OPEN`, `JOB_NOT_ELIGIBLE`, `PROPOSAL_ALREADY_EXISTS`, `FORBIDDEN_REQUEST_ATTACHMENT_ACCESS`.

## TDD Test Plan
- **Unit / Integration (Vitest + MSW):**
  - Blocks/redirects ineligible providers (`marketplaceEligible: false`) with clear onboarding explanation.
  - Displays general area only and never renders exact location/phone fields in job detail.
  - Validates decimal-safe `proposedPrice > 0`, `expectedTimeline`, and `providerMessage >= 10` chars; handles `PROPOSAL_ALREADY_EXISTS` conflict cleanly.
- **Playwright E2E (`tests/e2e/provider-jobs.spec.ts`):**
  - Provider browses open jobs, views protected attachment, and submits a proposal.

## User Notes & Change Requests
<!-- Add custom requirements or adjustments below. -->
