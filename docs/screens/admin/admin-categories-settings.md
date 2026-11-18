# Admin Categories & Console Settings (`admin-categories-settings`)

## Overview & Access
- **Status:** `VERIFIED`
- **Figma Frame:** `Admin Dashboard: Settings — LENNY` (`node-id: 2130:12044`, `1280x1662`)
- **Web Route:** `/admin/settings`
- **Required Role:** `ADMIN`
- **Onboarding / Verification Gating:** Strictly `ADMIN`.

## Figma Visual & Responsive Spec
- **Layout Hierarchy:**
  1. `AdminShell` (`Settings` active).
  2. **Left Column (8 Cols) — Bilingual Service Categories & Subcategories Manager:**
     - Fetches `GET /api/v1/admin/categories` (includes both active and inactive categories).
     - Displays root categories with their one-level nested `subcategories[]`, `name.en`, `name.am`, `description`, and `active` pill.
     - **Create Category / Subcategory Modal/Drawer (`POST /api/v1/admin/categories`):** Inputs `nameEn` (2–120 chars), `nameAm` (2–120 chars), optional `description` (<=1000 chars), optional `parentId` (root category UUID for subcategory; enforces one-level hierarchy only), and `active` toggle.
     - **Edit / Deactivate Category (`PATCH /api/v1/admin/categories/{categoryId}`):** Updates `nameEn`, `nameAm`, `description`, and `active` (prefers deactivation over deletion). Handles `409 CATEGORY_DUPLICATE` cleanly.
  3. **Right Column (4 Cols) — Admin Identity & Preferences Card:**
     - Shows `GET /api/v1/me` admin identity (`email`, `roles`, `status`) and `GET|PUT /api/v1/me/preferences` (`EN`/`AM` UI language + notification switches) + `Log Out`.
- **Figma-to-Backend Reconciliation:**
  - Omit Figma's `"Security & Password Card / Change Password"` form since `openapi.json` has no password-change endpoint.
- **Responsive Breakpoints:**
  - `>=1024px`: 8/4 category tree + console preferences card.
  - `<1024px`: Single-column stack.

## API & Domain Contract
- **`GET /api/v1/admin/categories`** -> `CategoryResponse[]` (active + inactive)
- **`POST /api/v1/admin/categories`** -> `{ active, nameEn, nameAm, description?, parentId? }` -> `CategoryResponse`
- **`PATCH /api/v1/admin/categories/{categoryId}`** -> `{ active?, nameEn?, nameAm?, description? }` -> `CategoryResponse`
- **`GET /api/v1/me`**, **`GET|PUT /api/v1/me/preferences`**, **`POST /api/v1/auth/logout`**
- **Handled `ProblemDetail.code`:** `CATEGORY_DUPLICATE`, `CATEGORY_NOT_FOUND`.

## TDD Test Plan
- **Unit / Integration (Vitest + MSW):**
  - Renders both active and inactive categories/subcategories from `/admin/categories`.
  - Creates a root category and one-level subcategory via `POST /api/v1/admin/categories` (prevents nesting deeper than 1 level).
  - Deactivates/reactivates and updates bilingual names via `PATCH /api/v1/admin/categories/{id}` and displays `CATEGORY_DUPLICATE` error inline.
- **Playwright E2E (`tests/e2e/admin-settings.spec.ts`):**
  - Admin creates a new subcategory (`EN` + `AM`), toggles it inactive, and reloads to confirm state.

## User Notes & Change Requests
<!-- Add custom requirements or adjustments below. -->
- **[2026-11-18 Sync]:** Verified implementation in `src/features/admin/AdminCategoriesSettingsPage.tsx`, `src/features/admin/adminService.ts`, and `src/app/router.tsx` (`/admin/settings`). Covered by `tests/features/admin/adminCategoriesSettings.test.tsx` (4 Vitest integration tests) and `tests/e2e/admin-settings.spec.ts` (1 Playwright E2E scenario across desktop/tablet/mobile-web viewports). Confirmed zero user change requests pending.
