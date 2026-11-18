# Provider Profile Setup — Onboarding Step 1 (`provider-profile-setup`)

## Overview & Access
- **Status:** `SPEC_READY`
- **Figma Frame:** `Page 20: Provider Profile Setup — LENNY Web` (`node-id: 2130:7782`, `1280x2366.5`)
- **Web Route:** `/provider/onboarding/profile`
- **Required Role:** `SERVICE_PROVIDER`
- **Onboarding / Verification Gating:** Step 1 of 4 in Provider Onboarding (`GET /api/v1/providers/me/onboarding`).

## Figma Visual & Responsive Spec
- **Layout Hierarchy:**
  1. Stepper Header (`1. Profile` active -> `2. Verification` -> `3. Availability` -> `4. Complete`).
  2. **Main Card Container:**
     - *Personal & Contact Info:* Photo upload (`PUT /api/v1/me/profile-photo`), `Full Name *` (required for onboarding completeness), `Phone` (E.164 `+251...`) + inline Phone OTP verification (`POST /api/v1/me/contact-verification/phone/otp` & `/verify`), `Email`, `Primary Service Area *` (Addis Ababa district selector from `/districts` or summary string).
     - *Professional Info:* `Experience Years *` (`0–80`), `Pricing Summary *` (2–1000 chars, with disclaimer that estimates are non-binding), `Professional Description *` (20–4000 chars), `Portfolio Summary` (optional), `Skills` tag input (0–30 unique tags).
     - *Service Categories (`PUT /api/v1/providers/me/categories`):* Select 1–20 active categories/subcategories from `GET /api/v1/categories`.
     - Footer CTA: `Save & Continue to Verification` -> `/provider/onboarding/verification`.
- **Responsive Breakpoints:**
  - `>=1024px`: Centered `960px` card with 2-column grid for personal & professional metadata.
  - `<768px`: Single-column vertical flow with stepper pills wrapping cleanly.

## API & Domain Contract
- **`GET /api/v1/providers/me/onboarding`**, **`GET /api/v1/districts`**, **`GET /api/v1/categories`**
- **`GET /api/v1/providers/me/profile`** (`404` if first-time) & **`PUT /api/v1/providers/me/profile`**
- **`GET /api/v1/providers/me/categories`** & **`PUT /api/v1/providers/me/categories`**
- **`PUT|GET|DELETE /api/v1/me/profile-photo`**, **`POST /api/v1/me/contact-verification/phone/otp` & `/verify`**

## TDD Test Plan
- **Unit / Integration (Vitest + MSW):**
  - Handles `404` on initial profile GET cleanly, saves `ProviderProfileRequest` + `ProviderCategoriesRequest`, and verifies `fullNameProvided` & `professionalProfileProvided` updates via `/providers/me/onboarding`.
  - Enforces minimum 20 chars on `professionalDescription`, `0–80` on `experienceYears`, and >=1 category selection.
- **Playwright E2E (`tests/e2e/provider-onboarding.spec.ts`):**
  - Completes Step 1 profile + category selection and advances to Step 2.

## User Notes & Change Requests
<!-- Add custom requirements or adjustments below. -->
