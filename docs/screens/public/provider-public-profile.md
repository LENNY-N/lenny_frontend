# Public Provider Profile & Reviews (`provider-public-profile`)

## Overview & Access
- **Status:** `SPEC_READY`
- **Figma Frame:** `Html → Body` — Page 5 (`node-id: 2130:1572`, `1280x2549`)
- **Web Route:** `/providers/:providerId`
- **Required Role:** `PUBLIC` / `CUSTOMER`
- **Onboarding / Verification Gating:** Publicly accessible only when the provider is `APPROVED`, `ACTIVE`, and has at least one active category (`404` otherwise).

## Figma Visual & Responsive Spec
- **Layout Hierarchy:**
  1. Breadcrumb navigation (`Home` / `Find Providers` / Provider Summary).
  2. **Provider Hero Card:** Public photo (`profilePhotoUrl`, no auth header, fallback monogram), service area, experience years, rating summary (`"Unrated / New"` when `ratingCount === 0`), and compliant platform-review verification badge (`"Platform Verification Approved"` with tooltip/caption noting review of submitted documents only).
  3. **Two-Column Workspace (`70%` Main / `30%` Sticky Action Sidebar):**
     - *Main:* `About Me` (`professionalDescription`), `Skills & Categories` (`skills`, `categories` in `EN`/`AM`), `Portfolio Summary` (`portfolioSummary`), `Weekly Availability Summary` (`availability` ranges with hint disclaimer), and `Customer Reviews` paginated list (`GET /api/v1/providers/{providerId}/reviews`).
     - *Right Sidebar (`Hire This Provider`):* `pricingSummary` with disclaimer ("Estimate set by professional; final price is agreed via proposal"), `Invite Provider` CTA (`/customer/requests/invite/:providerId`), and privacy reminder (`Contact & exact location shared only upon confirmed Booking`).
- **Figma-to-Backend Reconciliation:**
  - Figma shows a `"Contact"` button in the sidebar; direct messaging requires an existing relationship (`requestId` or `bookingId`) per `POST /api/v1/me/conversations`. Replace direct cold-message button with `"Send Direct Invitation"` (and show `"Message"` only if navigating from an existing request/booking).
  - Public `PublicProviderResponse` does not include personal `fullName` (privacy-safe projection); display primary category/trade headline + provider ID/avatar cleanly without inventing fake names when absent.
- **Responsive Breakpoints:**
  - `>=1024px`: 70/30 two-column layout with sticky right sidebar.
  - `<1024px`: Single-column layout with hire summary card below hero.
- **UI States:**
  - *Loading:* Profile header + review list skeletons.
  - *Not Found (`404`):* Clear empty state explaining provider profile is unavailable or pending review, with link back to `/providers`.
  - *No Reviews:* `"No customer reviews yet"` paired with `"Unrated / New"` header pill.

## API & Domain Contract
- **`GET /api/v1/providers/{providerId}`** -> `PublicProviderResponse`.
- **`GET /api/v1/providers/{providerId}/reviews?page=0&size=20`** -> `PageResponse<PublicProviderReviewResponse>` (`reviewerLabel` = `"Verified customer"`).
- **`GET /api/v1/providers/{providerId}/profile-photo?v=...`** — Public byte stream (no Bearer header).
- **Non-Negotiable Rules:**
  - Verification copy MUST state platform review of submitted info only (no background/government/safety guarantee).
  - Zero email, phone, or exact address fields.

## TDD Test Plan
- **Unit / Integration (Vitest + MSW):**
  - Renders `PublicProviderResponse` including `skills`, `categories`, `availability`, `pricingSummary`, and `"Unrated / New"` when `averageRating === null`.
  - Paginates `GET /api/v1/providers/{providerId}/reviews` using `items` and `hasNext` and renders `reviewerLabel` (`"Verified customer"`).
  - Shows graceful 404 screen when backend returns `404` for unapproved/inactive providers.
- **Playwright E2E (`tests/e2e/provider-public-profile.spec.ts`):**
  - Opens a provider profile from `/providers`, inspects reviews, and clicks `Invite Provider`.

## User Notes & Change Requests
<!-- Add custom requirements or adjustments below. -->
