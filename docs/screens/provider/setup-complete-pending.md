# Setup Complete & Pending Verification — Onboarding Step 4 (`setup-complete-pending`)

## Overview & Access
- **Status:** `SPEC_READY`
- **Figma Frame:** `Page 23: Setup Complete & Pending Verification — LENNY Web` (`node-id: 2130:8940`, `1280x1584`)
- **Web Route:** `/onboarding/complete`
- **Required Role:** `SERVICE_PROVIDER` or `CUSTOMER`
- **Onboarding / Verification Gating:** Reads live `GET /api/v1/providers/me/onboarding` (or `/customers/me/onboarding`) and `.../verification`. Explicitly separates `setupComplete === true` from `marketplaceEligible === true` (`verificationStatus === 'APPROVED'`).

## Figma Visual & Responsive Spec
- **Layout Hierarchy:**
  1. Stepper Header (all 4 setup steps marked done when `setupComplete === true`).
  2. **Main Completion & Eligibility Status Card:**
     - Clearly displays **two distinct status pills**:
       - `Profile Setup`: `Complete` / `In Progress` (`setupStatus`)
       - `Marketplace Eligibility`: `Pending Review` / `Approved` / `Rejected` (`verificationStatus` + `marketplaceEligible`)
     - Explicit banner: *"Completing your profile setup does not make your profile publicly discoverable yet. An administrator must review and approve your verification submission before customers can discover or invite you."*
     - Setup Summary Grid (Contact Verification state `emailVerified`/`phoneVerified`, Profile summary, Submitted evidence count).
     - Action CTAs: `Go to Dashboard` (`/provider` or `/customer`), `Review Verification Submission` (`/provider/onboarding/verification` or `/customer/onboarding/verification`).
  3. **What Happens Next Cards:** Clear 2-card marketplace guide (Direct Invitations vs Open Job Postings with transparent ETB proposals).
- **Figma-to-Backend Reconciliation (Mandatory Exclusions):**
  - **Strictly remove** Figma's `"3. Telebirr Escrow: Client funds are locked securely..."` card and `"Ready For Dispatch"` / `"TVET Certificate"` mock claims! Replace with accurate non-escrow marketplace guidance.
- **Responsive Breakpoints:**
  - `>=1024px`: Centered `960px` completion card with 3-col status summary.
  - `<768px`: Single-column vertical cards.

## API & Domain Contract
- **`GET /api/v1/providers/me/onboarding`** or **`GET /api/v1/customers/me/onboarding`**
- **`GET /api/v1/providers/me/verification`** or **`GET /api/v1/customers/me/verification`**

## TDD Test Plan
- **Unit / Integration (Vitest + MSW):**
  - Given `setupComplete: true, verificationStatus: 'PENDING', marketplaceEligible: false`, clearly displays that marketplace discovery/eligibility is still pending admin approval and does NOT label the user `"Approved"` or `"Ready For Dispatch"`.
  - Given `verificationStatus: 'REJECTED'`, renders `decisionReason` and prominent Resubmit Verification CTA.
  - Contains zero `"Escrow"` text.
- **Playwright E2E (`tests/e2e/onboarding-complete.spec.ts`):**
  - Lands on `/onboarding/complete`, verifies distinct setup vs marketplace eligibility badges, and routes to `/provider`.

## User Notes & Change Requests
<!-- Add custom requirements or adjustments below. -->
