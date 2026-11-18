# Provider Availability Setup — Onboarding Step 3 (`provider-availability-setup`)

## Overview & Access
- **Status:** `SPEC_READY`
- **Figma Frame:** `Page 22: Provider Availability Setup — LENNY Web` (`node-id: 2130:8581`, `1280x1238`)
- **Web Route:** `/provider/onboarding/availability`
- **Required Role:** `SERVICE_PROVIDER`
- **Onboarding / Verification Gating:** Step 3 of 4 in Provider Onboarding.

## Figma Visual & Responsive Spec
- **Layout Hierarchy:**
  1. Stepper Header (`1. Profile` -> `2. Verification` -> `3. Availability` active -> `4. Complete`).
  2. **Primary Availability Card:**
     - Master `Available to Receive Requests` switch (`available: boolean`).
     - Quick Shift Presets (`8:00 AM – 5:00 PM`, `8:00 AM – 1:00 PM`, `1:00 PM – 6:00 PM`) + per-day (`MONDAY`–`SUNDAY`) add/remove time-range rows (`startTime`, `endTime`).
     - Availability Summary Bar showing total weekly hours & active days.
     - Footer Actions: `Set Availability Later` (navigates to `/onboarding/complete` without blocking) and `Save & Complete Setup` (`PUT /api/v1/providers/me/availability` -> `/onboarding/complete`).
- **Figma-to-Backend Reconciliation:**
  - Omit Figma's single-date blackout calendar widget because `ProviderAvailabilityRequest` stores weekly recurring `dayOfWeek` + `startTime`/`endTime` ranges and global `available` only.
- **Responsive Breakpoints:**
  - `>=1024px`: Centered `960px` card with 3-column preset cards and 7-day grid.
  - `<768px`: Stacked preset buttons and compact day rows.

## API & Domain Contract
- **`GET /api/v1/providers/me/availability`** -> `ProviderAvailabilityResponse`
- **`PUT /api/v1/providers/me/availability`** -> `ProviderAvailabilityRequest`
- **`GET /api/v1/providers/me/onboarding`** -> `ProviderOnboardingStatusResponse`

## TDD Test Plan
- **Unit / Integration (Vitest + MSW):**
  - Applying a preset populates selected days with valid non-overlapping `HH:mm:ss` intervals.
  - Submits `PUT /api/v1/providers/me/availability`, handles `INVALID_AVAILABILITY_RANGE`, and navigates cleanly to `/onboarding/complete`.
- **Playwright E2E (`tests/e2e/provider-availability-setup.spec.ts`):**
  - Applies Standard Shift preset across Mon–Fri, saves availability, and reaches Step 4 completion page.

## User Notes & Change Requests
<!-- Add custom requirements or adjustments below. -->
