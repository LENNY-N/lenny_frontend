# Shared Notifications & Notification Preferences (`shared-notifications`)

## Overview & Access
- **Status:** `SPEC_READY`
- **Figma Frame:** `Shared Notifications — LENNY Web` (`node-id: 2130:6010`, `1280x1842`)
- **Web Route:** `/notifications`
- **Required Role:** `CUSTOMER` | `SERVICE_PROVIDER` | `ADMIN`
- **Onboarding / Verification Gating:** Any authenticated `ACTIVE` account.

## Figma Visual & Responsive Spec
- **Layout Hierarchy:**
  1. Role-appropriate shell header (`ParticipantShell` or `AdminShell`).
  2. Page Header & Utility Bar (`Notifications`, unread count pill, `Mark All as Read` CTA calling `POST /api/v1/me/notifications/read-all`).
  3. **Two-Column Layout (`9 cols` Feed / `3 cols` Preferences & Filters Sidebar):**
     - *Feed:* Segmented tabs (`All` | `Unread Only` mapped to `unreadOnly=true` query), notification cards with unread indicator dot, `title`, `message` (safe hint text), timestamp, `Mark Read` button (`POST /api/v1/me/notifications/{id}/read`), and navigation action derived from `relatedEntityType` + `relatedEntityId` (e.g., Booking, Request, Proposal, Conversation, SupportCase) — fetching authoritative resource state upon navigation.
     - *Right Sidebar:* Live category preference switches (`GET|PUT /api/v1/me/preferences`: `marketplaceNotificationsEnabled`, `communicationNotificationsEnabled`, `supportNotificationsEnabled`, `preferredLanguage`).
- **Figma-to-Backend Reconciliation:**
  - Strip mock `"release escrow within 24 hours"` and `"GPS stamp"` copy in Figma examples; render actual `title`/`message` returned by `/api/v1/me/notifications`.
- **Responsive Breakpoints:**
  - `>=1024px`: 9/3 column feed + preferences sidebar.
  - `<1024px`: Preferences card collapses/moves below feed; tabs remain horizontally scrollable.

## API & Domain Contract
- **`GET /api/v1/me/notifications?unreadOnly=false&page=0&size=20`** -> `PageResponse<NotificationResponse>`
- **`POST /api/v1/me/notifications/{notificationId}/read`** -> `NotificationResponse`
- **`POST /api/v1/me/notifications/read-all`**
- **`GET /api/v1/me/preferences`** & **`PUT /api/v1/me/preferences`**
- **Polling Strategy:** Poll `GET /api/v1/me/notifications?unreadOnly=true&page=0&size=20` in authenticated shell when tab is visible; pause polling on `401` or `hidden` document visibility.

## TDD Test Plan
- **Unit / Integration (Vitest + MSW):**
  - Toggles `unreadOnly=true` filter, marks individual notification read, and marks all read updating unread badge counts.
  - Resolves navigation target cleanly from `relatedEntityType` + `relatedEntityId` without treating notification text as authoritative state.
  - Updates notification toggles via `PUT /api/v1/me/preferences`.
- **Playwright E2E (`tests/e2e/notifications.spec.ts`):**
  - Views unread notifications, marks one read, clicks through to linked Booking, and toggles notification preferences.

## User Notes & Change Requests
<!-- Add custom requirements or adjustments below. -->
