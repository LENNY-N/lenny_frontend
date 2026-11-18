# Public Homepage & Category Browse (`public-homepage`)

## Overview & Access
- **Status:** `SPEC_READY`
- **Figma Frame:** `LENNY Website — Page 1: Public Homepage` (`node-id: 2130:3`, `1280x3102`)
- **Web Route:** `/`
- **Required Role:** `PUBLIC` (accessible unauthenticated; if signed in, shows quick link to role workspace `/customer`, `/provider`, or `/admin`)
- **Onboarding / Verification Gating:** None for browsing active categories and marketplace-approved providers.

## Figma Visual & Responsive Spec
- **Layout Hierarchy:**
  1. `PublicShell` sticky translucent header (`64px` height, `--color-bg-glass`, `--shadow-header`): LENNY brand monogram + wordmark, primary links (`Find Providers`, `Browse Services`, `How It Works`), `EN` / `AM` toggle, `Log In` & `Sign Up` CTAs.
  2. **Hero Section (`2130:5`):** 12-column grid (7 cols left copy, 5 cols right photo card). Pill badge (`#e6f2f0` bg, `#075c55` ink/dot), `52px` bold hero `<h1>` ("Find the Right Professional for Your Job"), `18px` subcopy, prominent CTAs (`Find a Provider` primary `#075c55`, `Post a Job` secondary white `#ffffff` with `#e2e8f0` border), supporting trade summary, and right-column hero card with floating glass overlay (`VERIFIED PROFESSIONAL NETWORK`).
  3. **Browse Services (`2130:41`):** 3-column × 2-row responsive grid of category cards populated live from `GET /api/v1/categories` (`name.en` / `name.am` based on active locale). Clicking a category navigates to `/providers?categoryId=<uuid>`.
  4. **How LENNY Works:** 3-step visual breakdown (`Find a Provider` / `Post a Job` / `Confirm & Complete`).
  5. **For Service Providers CTA Band:** Direct entry to `/auth/signup?role=SERVICE_PROVIDER`.
  6. **Footer:** Explore, For Providers, Support (`/support`), legal links, and Addis Ababa attribution.
- **Responsive Breakpoints:**
  - `>=1280px`: Full 12-col hero, 3-col category grid, `1280px` max container.
  - `768px–1279px`: 2-col hero stack (`7/5` -> `6/6` or vertical below `960px`), 2-col category grid.
  - `<768px` (mobile web): Single-column vertical stack, hamburger navigation drawer, no native bottom tabs.
- **UI States:**
  - *Loading:* Category card skeletons matching `64px` card geometry (`animate-pulse` suppressed under reduced motion).
  - *Empty:* Graceful message if zero active categories exist.
  - *Error:* `ProblemAlert` with retry trigger on `GET /api/v1/categories` failure.

## API & Domain Contract
- **`GET /api/v1/categories`** (Public): Returns `CategoryResponse[]` with `{ id, name: { en, am }, description, parentId, active, subcategories }`. Only active categories are returned.
- **`GET /api/v1/providers`** (Public, optional preview): `PageResponse<PublicProviderResponse>` using `{ items, page, size, totalItems, totalPages, hasNext }`.
- **`GET /api/v1/health`** (Public): Liveness check `{ status }`.
- **Handled `ProblemDetail.code`:** Network/5xx fallback rendered via `ProblemAlert`.
- **Privacy & Domain Rules:**
  - Never describe platform verification as a government check, background/criminal check, or safety/competence guarantee.
  - Unauthenticated clicks on `Post a Job` route via `/auth/login?next=/customer/requests/new`.

## TDD Test Plan
- **Unit / Integration (Vitest + MSW):**
  - Renders bilingual category titles from `GET /api/v1/categories` in `EN` and switches to `AM` (`name.am`) when language toggles.
  - Clicking a category card navigates to `/providers?categoryId=<id>`.
  - Renders loading skeleton before category response resolves and `ProblemAlert` with retry when `503` returns.
- **Playwright E2E (`tests/e2e/public-homepage.spec.ts`):**
  - Loads `/` across desktop (`1280x800`), tablet (`768x1024`), and mobile web (`390x844`) with zero horizontal overflow and zero console errors.
  - Navigates from `Find a Provider` to `/providers` and from category card to filtered directory.

## User Notes & Change Requests
<!-- Add custom requirements or adjustments below. When asked to apply updates, the agent will sync tests and implementation from this section. -->
