# Invite Provider — Direct Invitation (`customer-invite-provider`)

## Overview & Access
- **Status:** `SPEC_READY`
- **Figma Frame:** `Html → Body` — Page 6 (`node-id: 2130:2113`, `1280x1814.25`)
- **Web Route:** `/customer/requests/invite/:providerId`
- **Required Role:** `CUSTOMER`
- **Onboarding / Verification Gating:** Checks `GET /api/v1/customers/me/onboarding`. If `marketplaceEligible === false`, displays clear readiness banner explaining eligibility requirements while preserving backend authorization check (`CUSTOMER_NOT_MARKETPLACE_ELIGIBLE`).

## Figma Visual & Responsive Spec
- **Layout Hierarchy:**
  1. Breadcrumb (`Home` / `Find Providers` / Provider / `Invite Provider`).
  2. Page Header (`Invite Provider` + target provider summary chip showing public categories, district, and rating or `"Unrated / New"`).
  3. **Main Card (Direct Invitation Form, 8 cols) + How Direct Invitation Works Sidebar (4 cols):**
     - Category & Subcategory 2-col selector (`GET /api/v1/categories`, constrained to active categories/provider's active categories).
     - Problem Description (`description`, min 10 / max 4000 chars) + optional advisory AI suggestion button (`>=10` chars triggers `POST /api/v1/customers/me/category-suggestions`).
     - Schedule Preference: `Preferred Date *`, optional paired `Preferred Start Time` & `Preferred End Time` (enforcing start < end), `Urgency` (`FLEXIBLE` | `NORMAL` | `URGENT`).
     - Budget Range (`budgetMin` / `budgetMax` in ETB using decimal-safe `parseEtbToSantim`).
     - General Area (`generalArea` from Addis Ababa districts) & **Exact Service Address (`exactLocation`, Protected Privacy Section)** with explicit notice that `exactLocation` stays hidden until Booking confirmation.
     - Special Instructions (`specialInstructions`) & Diagnostic Attachments uploader (`POST /api/v1/customers/me/requests/{requestId}/attachments`, multipart `file`, JPEG/PNG/PDF max 10 MiB).
  4. **Sidebar:** Clear step breakdown: (1) No Posting Fee for Direct Invitations, (2) Provider reviews privacy-safe details and accepts/declines interest, (3) Provider submits a formal Proposal, (4) Customer accepts Proposal with scheduled window to create a `CONFIRMED` Booking.
- **Figma-to-Backend Reconciliation:**
  - Figma shows a `"Job Title *"` input; `CreateServiceRequestRequest` has no separate `title` field (`description`, `categoryId`, `generalArea`, `exactLocation`, `preferredDate`, `preferredStartTime`, `preferredEndTime`, `budgetMin`, `budgetMax`, `urgency`, `specialInstructions`, `type`, `providerId`). If a summary title input is retained for UX, prepend cleanly or use `description` directly without sending unknown JSON fields.
- **Responsive Breakpoints:**
  - `>=1024px`: 8/4 split layout.
  - `<1024px`: Stacked single-column form with sidebar summary above submit actions.
- **UI States:**
  - *Submitting:* Creates `DIRECT_INVITATION`, then uploads queued attachments sequentially; handles partial attachment upload errors without losing the created request.
  - *Errors:* `ProblemAlert` handling `CUSTOMER_NOT_MARKETPLACE_ELIGIBLE`, `PROVIDER_NOT_MARKETPLACE_ELIGIBLE`, `PROVIDER_NOT_PUBLICLY_AVAILABLE`, `CATEGORY_INACTIVE`, `INVALID_BUDGET_RANGE`, `INVALID_SERVICE_DATE`.

## API & Domain Contract
- **`GET /api/v1/providers/{providerId}`**, **`GET /api/v1/categories`**, **`GET /api/v1/districts`**
- **`POST /api/v1/customers/me/category-suggestions`** (optional advisory helper, `advisory=true`)
- **`POST /api/v1/customers/me/requests`** (`type: 'DIRECT_INVITATION'`, `providerId` required; **no Posting Fee**)
- **`POST /api/v1/customers/me/requests/{requestId}/attachments`** (`multipart/form-data` part `file`)

## TDD Test Plan
- **Unit / Integration (Vitest + MSW):**
  - Sends `type: 'DIRECT_INVITATION'` and `providerId` without triggering any Posting Fee request.
  - Validates time window (both start and end supplied, start < end) and decimal-safe ETB `budgetMin <= budgetMax`.
  - Uploads attachments after request creation without setting manual `Content-Type` header.
  - Renders `ProblemAlert` cleanly on `PROVIDER_NOT_MARKETPLACE_ELIGIBLE` or `CUSTOMER_NOT_MARKETPLACE_ELIGIBLE`.
- **Playwright E2E (`tests/e2e/customer-invite-provider.spec.ts`):**
  - Customer navigates from `/providers/:providerId`, submits direct invitation with attachment, and lands on `/customer/requests/:requestId`.

## User Notes & Change Requests
<!-- Add custom requirements or adjustments below. -->
