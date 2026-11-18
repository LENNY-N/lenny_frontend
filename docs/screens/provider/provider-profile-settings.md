# Provider Profile & Categories Management (`provider-profile-settings`)

## Overview & Access
- **Status:** `SPEC_READY`
- **Figma Frame:** `Html → Body` — Page 13 (`node-id: 2130:4756`, `1280x1367`)
- **Web Route:** `/provider/profile`
- **Required Role:** `SERVICE_PROVIDER`
- **Onboarding / Verification Gating:** Authenticated `SERVICE_PROVIDER`; displays verification status pill (`PENDING` | `APPROVED` | `REJECTED`) from `GET /api/v1/providers/me/verification`.

## Figma Visual & Responsive Spec
- **Layout Hierarchy:**
  1. Page Header (`Provider Profile & Services` + `View Public Profile` link when `marketplaceEligible === true`).
  2. Top Profile Summary Card (avatar via Bearer `fetchProtectedMediaBlobUrl`, `fullName`, primary service area, verification badge).
  3. **Workspace Grid (3-Col Settings Sidebar / 9-Col Active Pane):**
     - *Tab 1 — Personal & Contact Info:* `fullName`, `email` (warning: changing clears `emailVerified`), `phone` (E.164, warning: changing clears `phoneVerified` + inline OTP verification shortcut), `serviceArea` (Addis Ababa district selector / summary).
     - *Tab 2 — Professional Profile:* `experienceYears` (0–80), `pricingSummary` (2–1000 chars), `professionalDescription` (20–4000 chars), `portfolioSummary` (<=4000 chars), `skills` tag chip editor (max 30 unique items).
     - *Tab 3 — Service Categories (`GET|PUT /api/v1/providers/me/categories`):* Multi-select from active categories & subcategories (`GET /api/v1/categories`, 1–20 IDs).
     - *Tab 4 — Profile Photo:* Upload/replace (`PUT /api/v1/me/profile-photo`, JPEG/PNG <=10 MiB) or remove (`DELETE /api/v1/me/profile-photo`).
- **Figma-to-Backend Reconciliation (Critical Scope Exclusion):**
  - **Strictly remove** Figma's `"Telebirr & CBE Payout Quick Card"` and `"Earnings transfer automatically to your Telebirr wallet"` sidebar card! Payouts and wallets are explicitly excluded from the platform. Replace with an **Availability & Verification Quick Card** linking to `/provider/availability` and `/provider/onboarding/verification`.
- **Responsive Breakpoints:**
  - `>=1024px`: 3/9 sidebar + pane layout.
  - `<1024px`: Horizontal tab strip + full-width form panes.

## API & Domain Contract
- **`GET /api/v1/providers/me/profile`** & **`PUT /api/v1/providers/me/profile`**
- **`GET /api/v1/providers/me/categories`** & **`PUT /api/v1/providers/me/categories`** (`{ categoryIds }`, min 1, max 20)
- **`GET /api/v1/categories`**, **`GET /api/v1/districts`**
- **`PUT|GET|DELETE /api/v1/me/profile-photo`**, **`GET /api/v1/providers/me/verification`**

## TDD Test Plan
- **Unit / Integration (Vitest + MSW):**
  - Loads private provider profile and selected categories, updates `skills` and `categoryIds` (1–20), and enforces 20+ char `professionalDescription`.
  - Warns clearly when `email` or `phone` changes so user expects verification reset.
  - Verifies zero payout/wallet/Telebirr payout UI exists in rendered DOM.
- **Playwright E2E (`tests/e2e/provider-profile.spec.ts`):**
  - Provider edits professional bio, adds a skill tag, toggles a subcategory, and saves cleanly.

## User Notes & Change Requests
<!-- Add custom requirements or adjustments below. -->
