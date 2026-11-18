# Provider Directory, Search & Compare (`provider-directory`)

## Overview & Access
- **Status:** `SPEC_READY`
- **Figma Frame:** `Html → Body` — Page 4 (`node-id: 2130:831`, `1280x1899.5`)
- **Web Routes:** `/providers`, `/providers/compare`
- **Required Role:** `PUBLIC` / `CUSTOMER`
- **Onboarding / Verification Gating:** None for public browsing and comparison. Direct Invite CTA routes into `/customer/requests/invite/:providerId` (gated by Customer auth & eligibility on submission).

## Figma Visual & Responsive Spec
- **Layout Hierarchy:**
  1. Page Header & Search Bar (`Search pricing/summary keywords`, district selector populated from `GET /api/v1/districts`, `Sort` selector).
  2. Two-column workspace:
     - **Left Filter Sidebar (`4 cols`):** Category & subcategory tree (`GET /api/v1/categories`), Addis Ababa sub-city filter, `Available` switch, `Minimum Experience (0–80)`, `Minimum Rating (1–5)`, `Preferred Service Date` + optional paired `Start Time` / `End Time` (`requestedDate`, `startTime`, `endTime`), `Pricing Summary` keyword filter, and privacy/trust explainer card.
     - **Right Results Grid (`8 cols`):** Provider cards showing public avatar (`/api/v1/providers/{providerId}/profile-photo?v=...` without auth header, fallback monogram), district/serviceArea, experience years, rating badge (**`"Unrated / New"`** when `averageRating === null && ratingCount === 0`), pricing summary disclaimer (`Estimates set by professionals, not final binding quotes`), skill chips, `Compare (2–5)` checkbox toggle, `View Profile`, and `Invite Provider` CTA.
  3. **Sticky Comparison Tray + `/providers/compare` Matrix:** Appears when 2–5 providers are selected; opens neutral side-by-side comparison table backed by `GET /api/v1/providers/compare?ids=...` **without ranking or picking a winner**.
- **Responsive Breakpoints:**
  - `>=1024px`: Sticky left filter sidebar + 2-col provider grid.
  - `768px–1023px`: Collapsible top filter drawer + 2-col provider grid.
  - `<768px`: Slide-over filter panel + single-column provider cards.
- **UI States:**
  - *Loading:* Filter skeleton + 6 provider card skeletons.
  - *Empty:* Clear filters CTA when zero matching approved providers exist.
  - *Comparison Validation:* Disable Compare action when `<2` or `>5` providers selected; show clear limit hint at 5.
  - *Error:* `ProblemAlert` handling `UNSUPPORTED_PROVIDER_SORT`, `400` invalid compare IDs/count, `404` non-public provider.

## API & Domain Contract
- **`GET /api/v1/providers`** — Query params: `categoryId`, `serviceArea`, `available`, `minExperience`, `requestedDate`, `startTime`, `endTime`, `pricingText`, `minRating`, `sort` (`updatedAt,asc|desc`, `experience,asc|desc`, `rating,asc|desc`), `page`, `size` (max 100) -> `PageResponse<PublicProviderResponse>`.
- **`GET /api/v1/providers/compare?ids=<uuid>&ids=<uuid>`** -> `PublicProviderResponse[]` (2–5 items, unranked).
- **`GET /api/v1/categories`**, **`GET /api/v1/districts`**.
- **`GET /api/v1/providers/{providerId}/profile-photo`** — Loaded directly without `Authorization` header only when `profilePhotoUrl` is non-null.
- **Non-Negotiable Rules:**
  - Unrated providers (`averageRating === null`, `ratingCount === 0`) MUST render `"Unrated / New"` — never `0.0` stars.
  - Never expose email, phone, exact address, or verification notes.
  - Availability is labeled a schedule hint, not a guaranteed booking slot.

## TDD Test Plan
- **Unit / Integration (Vitest + MSW):**
  - Serializes all discovery filters into query parameters and renders `PageResponse.items` + pagination via `totalItems`/`hasNext`.
  - Renders `"Unrated / New"` for `averageRating: null, ratingCount: 0` and star average for rated providers.
  - Enforces 2–5 provider selection range for `/providers/compare` and renders unranked matrix from `GET /api/v1/providers/compare`.
  - Loads provider photo URL without `Authorization` header and never constructs raw external storage URLs.
- **Playwright E2E (`tests/e2e/provider-directory.spec.ts`):**
  - Filters providers by category and district, selects 2 providers, compares them side-by-side.

## User Notes & Change Requests
<!-- Add custom requirements or adjustments below. -->
