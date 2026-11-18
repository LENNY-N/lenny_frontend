# Post a Job, AI Category Suggestion & Posting Fee (`customer-post-job`)

## Overview & Access
- **Status:** `SPEC_READY`
- **Figma Frame:** `Html → Body` — Page 7 (`node-id: 2130:2504`, `1280x2396.6`)
- **Web Routes:** `/customer/requests/new`, `/customer/requests/:requestId/edit`, `/customer/requests/:requestId/posting-fee`
- **Required Role:** `CUSTOMER`
- **Onboarding / Verification Gating:** Inspects `GET /api/v1/customers/me/onboarding`; enforces customer eligibility on request creation/publication.

## Figma Visual & Responsive Spec
- **Layout Hierarchy:**
  1. Breadcrumb (`Home` / `My Jobs` / `Post a Job`).
  2. **Two-Column Form View (`65%` Form / `35%` Publication & Posting Fee Sidebar):**
     - **Section 1 — Starting Method & Advisory AI Category Suggestion:** Toggle between `"Describe Issue for AI Category Suggestion"` vs `"Choose Category Manually"`. Once `description` reaches `>=10` characters, clicking `"Suggest Category"` (or debounced advisory request) calls `POST /api/v1/customers/me/category-suggestions` and displays an **Advisory Suggestion Banner** (`advisory: true`, `name.en` / `name.am`, optional `confidence` & `explanation`) with `Accept Suggestion` or `Choose Another Category`. Always degrades cleanly to manual selection on `AI_SUGGESTION_INVALID` or `AI_SUGGESTION_UNAVAILABLE`.
     - **Section 2 — Job Scope & Site Details:** Category/Subcategory dropdowns (`GET /api/v1/categories`), `description` (10–4000 chars), `urgency`, `preferredDate`, optional `preferredStartTime`/`preferredEndTime`, decimal-safe ETB `budgetMin`/`budgetMax`, `generalArea` (from `/districts`), `exactLocation` (private until booking confirmation), `specialInstructions`, and diagnostic file attachments (`POST .../attachments`).
     - **Section 3 — Draft / Publication / Posting Fee Flow (`/posting-fee`):**
       1. Save Draft (`POST /api/v1/customers/me/requests` with `type: 'JOB_POSTING'` and **no `providerId`** -> status `DRAFT`).
       2. Request Publication (`POST /api/v1/customers/me/requests/{requestId}/request-publication` -> status `AWAITING_POSTING_FEE`, `postingFeeRequired: true`, `published: false`).
       3. Inspect Posting Fee (`GET /api/v1/customers/me/requests/{requestId}/posting-fee` -> `amount`, `currency`, `transactionStatus`, `published`).
       4. Initiate Payment (`POST /api/v1/customers/me/requests/{requestId}/posting-fee/payments` -> renders `nextAction`: `REDIRECT` link/window, `DISPLAY_INSTRUCTIONS` step box, or `NONE`).
       5. Poll `GET .../posting-fee` with backoff until `published === true` / `transactionStatus === 'SUCCESSFUL'` or user stops/retries. **Never call `/api/v1/payment-webhooks/{provider}` or synthesize payment success.**
- **Responsive Breakpoints:**
  - `>=1024px`: 65/35 split layout with sticky Posting Fee breakdown card.
  - `<1024px`: Stacked single column with Posting Fee status card anchored above actions.
- **UI States:**
  - *Draft vs Awaiting Fee:* Editing material fields (`PATCH /api/v1/customers/me/requests/{requestId}`) while `AWAITING_POSTING_FEE` returns request to `DRAFT` — warn user clearly before editing.
  - *Payment Provider Unavailable (`503`):* Surface `PAYMENT_PROVIDER_UNAVAILABLE` via `ProblemAlert` with retry option.

## API & Domain Contract
- **`POST /api/v1/customers/me/category-suggestions`** (`{ description }` >= 10 chars)
- **`POST /api/v1/customers/me/requests`** (`type: 'JOB_POSTING'`, omit `providerId`) & **`PATCH /api/v1/customers/me/requests/{requestId}`**
- **`POST /api/v1/customers/me/requests/{requestId}/attachments`**
- **`POST /api/v1/customers/me/requests/{requestId}/request-publication`**
- **`GET /api/v1/customers/me/requests/{requestId}/posting-fee`**
- **`POST /api/v1/customers/me/requests/{requestId}/posting-fee/payments`**
- **Handled `ProblemDetail.code`:** `AI_SUGGESTION_INVALID`, `AI_SUGGESTION_UNAVAILABLE`, `POSTING_FEE_NOT_REQUIRED`, `POSTING_FEE_ALREADY_PAID`, `PAYMENT_PROVIDER_UNAVAILABLE`, `PAYMENT_INITIATION_FAILED`, `INVALID_REQUEST_STATE`, `CUSTOMER_NOT_MARKETPLACE_ELIGIBLE`.

## TDD Test Plan
- **Unit / Integration (Vitest + MSW):**
  - Requires `>=10` characters before calling `/category-suggestions`, presents suggestion strictly as advisory (`advisory=true`), and preserves manual category override; degrades gracefully on `AI_SUGGESTION_UNAVAILABLE`.
  - Omits `providerId` on `JOB_POSTING`, transitions `DRAFT -> AWAITING_POSTING_FEE`, initiates payment handling `REDIRECT`, `DISPLAY_INSTRUCTIONS`, and `NONE`, and polls `GET .../posting-fee` until `published: true` without ever calling `/payment-webhooks/*`.
  - Uses decimal-safe ETB parsing (`parseEtbToSantim`) for `budgetMin`/`budgetMax` and displays `PostingFeeStatusResponse.amount` + `currency` from server.
- **Playwright E2E (`tests/e2e/customer-post-job.spec.ts`):**
  - Creates draft job with AI suggestion fallback, requests publication, initiates posting fee, and observes published `OPEN` state upon mocked polling update.

## User Notes & Change Requests
<!-- Add custom requirements or adjustments below. -->
