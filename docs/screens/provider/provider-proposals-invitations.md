# Provider Direct Invitations & Proposals (`provider-proposals-invitations`)

## Overview & Access
- **Status:** `SPEC_READY`
- **Figma Frame:** `Html → Body` — Page 12 (`node-id: 2130:4376`, `1280x1658`)
- **Web Routes:** `/provider/proposals`, `/provider/invitations/:invitationId`
- **Required Role:** `SERVICE_PROVIDER`
- **Onboarding / Verification Gating:** Provider must remain `ACTIVE` and `marketplaceEligible` to accept pending invitations or submit proposals.

## Figma Visual & Responsive Spec
- **Layout Hierarchy:**
  1. Page Header & Segmented Tabs (`Invitations`, `Active / Pending Proposals`, `Accepted / Closed`).
  2. **Direct Invitations Tab & Detail (`/provider/invitations/:invitationId`):**
     - Lists `GET /api/v1/providers/me/invitations`. Privacy-safe projection: shows `generalArea`, description, schedule, budget, urgency, and `attachments` (Bearer protected). Never renders `exactLocation`, customer ID, email, or phone.
     - For `PENDING` invitations:
       - `Accept Invitation (Express Interest)` (`POST .../accept` -> transitions invitation to `ACCEPTED` **only**; does NOT create a Proposal or Booking — immediately reveals the **Submit Formal Proposal** card!).
       - `Decline Invitation` (`POST .../decline` -> transitions invitation to `DECLINED`).
     - For `ACCEPTED` invitations: renders **Submit Proposal Form** (`POST /api/v1/providers/me/requests/{requestId}/proposals`) + `Message Customer` (`POST /api/v1/me/conversations` with `{ requestId }`).
  3. **Proposals Management:** Tracks submitted proposals, displays `proposedPrice` (ETB), `expectedTimeline`, `providerMessage`, `conditions`, status (`PENDING`, `ACCEPTED`, `REJECTED`, `WITHDRAWN`, `EXPIRED`), and allows `Withdraw Proposal` (`POST /api/v1/providers/me/proposals/{proposalId}/withdraw`) while `PENDING` (noting backend prohibits resubmission after withdrawal/rejection).
- **Figma-to-Backend Reconciliation:**
  - Strip `"Telebirr / Escrow Protected"` copy from proposal cards.
- **Responsive Breakpoints:**
  - `>=1024px`: Two-column split for invitation detail + proposal submission.
  - `<768px`: Single-column cards with sticky action footer.

## API & Domain Contract
- **`GET /api/v1/providers/me/invitations?page=0&size=20`** & **`GET /api/v1/providers/me/invitations/{invitationId}`**
- **`POST /api/v1/providers/me/invitations/{invitationId}/accept`** & **`.../decline`**
- **`POST /api/v1/providers/me/requests/{requestId}/proposals`**
- **`POST /api/v1/providers/me/proposals/{proposalId}/withdraw`**
- **Handled `ProblemDetail.code`:** `INVITATION_NOT_FOUND`, `INVITATION_NOT_PENDING`, `INVITATION_NOT_OWNED`, `PROPOSAL_ALREADY_EXISTS`, `PROPOSAL_NOT_PENDING`, `PROPOSAL_NOT_OWNED`.

## TDD Test Plan
- **Unit / Integration (Vitest + MSW):**
  - Accepting a `PENDING` invitation transitions state to `ACCEPTED` without claiming a Booking exists, and immediately unlocks the Proposal submission form.
  - Declining a `PENDING` invitation calls `.../decline`; withdrawing a `PENDING` proposal warns that resubmission is unavailable and calls `.../withdraw`.
  - Handles `INVITATION_NOT_PENDING` and `PROPOSAL_ALREADY_EXISTS` via `ProblemAlert`.
- **Playwright E2E (`tests/e2e/provider-invitations.spec.ts`):**
  - Provider accepts direct invitation, submits formal proposal with ETB quote, and sees pending proposal confirmation.

## User Notes & Change Requests
<!-- Add custom requirements or adjustments below. -->
