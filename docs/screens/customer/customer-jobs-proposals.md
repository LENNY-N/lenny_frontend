# Customer My Jobs & Proposal Review (`customer-jobs-proposals`)

## Overview & Access
- **Status:** `SPEC_READY`
- **Figma Frame:** `Html → Body` — Page 8 (`node-id: 2130:3017`, `1280x1851`)
- **Web Routes:** `/customer/jobs`, `/customer/requests/:requestId`
- **Required Role:** `CUSTOMER`
- **Onboarding / Verification Gating:** Authenticated `CUSTOMER` owner only.

## Figma Visual & Responsive Spec
- **Layout Hierarchy:**
  1. Breadcrumb & Page Header (`My Jobs & Requests` + `+ Post a Job` CTA).
  2. Quick Summary Stat Cards (Active Requests, Proposals Received, Confirmed Bookings, Completed/Cancelled History).
  3. **Segmented Filter Tabs:** `All` | `Requests & Proposals` (`DRAFT`, `AWAITING_POSTING_FEE`, `OPEN`) | `Bookings` (`CONFIRMED`, `IN_PROGRESS`, `COMPLETION_PENDING`) | `History` (`COMPLETED`, `CANCELLED`, `UNDER_REVIEW`). *(Retains `COMPLETED` and `CANCELLED` rows in history views permanently.)*
  4. **Request Detail & Proposal Review Panel (`/customer/requests/:requestId`):**
     - Full request metadata, status badge, attachments (loaded with Bearer via `fetchProtectedMediaBlobUrl`), edit/cancel/pay-fee actions where permitted by state.
     - **Proposals List (`GET /api/v1/customers/me/requests/{requestId}/proposals`):** Expandable cards displaying `ProposalProviderSummary` (public skills, experience, service area, pricing summary, photo via public endpoint if `profilePhotoAvailable`), `proposedPrice` (ETB), `expectedTimeline`, `providerMessage`, `conditions`, and proposal `status`.
     - **Actions per `PENDING` Proposal:**
       - `Message Provider` -> calls `POST /api/v1/me/conversations` with `{ requestId, counterpartAccountId: providerId }` and opens `/messages/:conversationId`.
       - `Reject Proposal` -> `POST /api/v1/customers/me/proposals/{proposalId}/reject`.
       - `Accept & Confirm Booking` -> opens Scheduling Modal requiring **offset-aware ISO-8601 `scheduledStart` and `scheduledEnd`** (Addis Ababa `+03:00` offset preserved cleanly), double-click guard while submitting `POST /api/v1/customers/me/proposals/{proposalId}/accept`, navigating to `/customer/bookings/:bookingId` upon `CONFIRMED` Booking creation.
- **Responsive Breakpoints:**
  - `>=1024px`: 4-col KPI bar, master-detail split or stacked expandable proposal cards.
  - `<768px`: Scrollable filter tabs, stacked proposal cards with full-width actions.
- **UI States:**
  - *Loading:* KPI + card skeletons.
  - *Double-tap / Conflict:* Disables confirm button during flight; handles `BOOKING_SCHEDULE_CONFLICT`, `PROVIDER_NOT_AVAILABLE`, `BOOKING_SCHEDULE_INVALID`, `REQUEST_ALREADY_HAS_BOOKING`, `PROPOSAL_NOT_ACCEPTABLE` inline in modal via `ProblemAlert`.

## API & Domain Contract
- **`GET /api/v1/customers/me/requests?page=0&size=20`** & **`GET /api/v1/customers/me/requests/{requestId}`**
- **`POST /api/v1/customers/me/requests/{requestId}/cancel`**
- **`GET /api/v1/customers/me/requests/{requestId}/proposals`** & **`GET /api/v1/customers/me/proposals/{proposalId}`**
- **`POST /api/v1/customers/me/proposals/{proposalId}/reject`**
- **`POST /api/v1/customers/me/proposals/{proposalId}/accept`** (`{ scheduledStart, scheduledEnd }` ISO-8601 offset-aware; **do not send** customerId/providerId/status)
- **`GET /api/v1/customers/me/bookings?page=0&size=20`**
- **`POST /api/v1/me/conversations`**

## TDD Test Plan
- **Unit / Integration (Vitest + MSW):**
  - Sends strictly `{ scheduledStart, scheduledEnd }` with timezone offset (e.g. `+03:00`) to `POST .../proposals/{id}/accept`, prevents duplicate submission while in flight, and redirects to the returned Booking ID.
  - Surfaces `BOOKING_SCHEDULE_CONFLICT` and `PROVIDER_NOT_AVAILABLE` clearly inside the confirmation modal.
  - Retains `COMPLETED` and `CANCELLED` booking rows in the history tab.
- **Playwright E2E (`tests/e2e/customer-proposals-booking.spec.ts`):**
  - Reviews a pending proposal, selects a valid time slot, confirms booking, and arrives on `/customer/bookings/:bookingId`.

## User Notes & Change Requests
<!-- Add custom requirements or adjustments below. -->
