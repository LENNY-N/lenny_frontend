# Admin Accounts & Status Operations (`admin-users-accounts`)

## Overview & Access
- **Status:** `SPEC_READY`
- **Figma Frame:** `Admin Dashboard: Users Management — LENNY` (`node-id: 2130:10375`, `1280x1096`)
- **Web Route:** `/admin/users`
- **Required Role:** `ADMIN`
- **Onboarding / Verification Gating:** Strictly `ADMIN`. Self-status changes are denied by backend.

## Figma Visual & Responsive Spec
- **Layout Hierarchy:**
  1. `AdminShell` (`Users` active).
  2. **Account Totals Summary Row:** `totalCustomers`, `totalProviders`, and total accounts from `GET /api/v1/admin/dashboard`.
  3. **Split Workspace (8 Cols Account References Table / 4 Cols Account Status Action Panel):**
     - *Left Table:* Known marketplace account references aggregated from `GET /api/v1/admin/verifications` (`subjectUserId`, `subjectType`, `status`, `updatedAt`) and `GET /api/v1/admin/audit-events` (`actorAccountId` / `subjectId`), plus direct UUID lookup input so an admin can inspect or act on any `accountId`.
     - *Right Action Panel (`POST /api/v1/admin/accounts/{accountId}/status`):*
       - Displays target `accountId` (pre-filled on row click or entered manually as UUID), audit history filtered by `actorId=accountId`, status selector (`ACTIVE` | `SUSPENDED` | `DEACTIVATED`), confirmation warning noting that changing status revokes active refresh sessions and invalidates access tokens, and `Update Account Status` submit button.
       - Prevents submitting status change on admin's own `account.id`.
- **Figma-to-Backend Reconciliation:**
  - `openapi.json` does **not** include a `GET /api/v1/admin/users` directory endpoint. Reconcile by combining `/admin/dashboard` counts, verification/audit account references, and the direct UUID `POST /api/v1/admin/accounts/{accountId}/status` operation.
- **Responsive Breakpoints:**
  - `>=1024px`: 8/4 table + status action panel.
  - `<1024px`: Stacked action panel above table.

## API & Domain Contract
- **`GET /api/v1/admin/dashboard`** (`totalCustomers`, `totalProviders`)
- **`GET /api/v1/admin/verifications?page=0&size=20`**
- **`GET /api/v1/admin/audit-events?actorId=<uuid>&page=0&size=20`**
- **`POST /api/v1/admin/accounts/{accountId}/status`** -> `{ status: 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED' }` -> `AdminAccountResponse` (`{ id, roles, status, updatedAt }`)

## TDD Test Plan
- **Unit / Integration (Vitest + MSW):**
  - Blocks admin from changing their own `accountId` status client-side and surfaces backend error if attempted.
  - Submits `POST /api/v1/admin/accounts/{accountId}/status` with confirmation, updates rendered `AdminAccountResponse.status` and `roles`, and refreshes `/admin/audit-events?actorId=...`.
- **Playwright E2E (`tests/e2e/admin-users.spec.ts`):**
  - Admin selects an account from verifications/audit references, suspends and reactivates the account.

## User Notes & Change Requests
<!-- Add custom requirements or adjustments below. -->
