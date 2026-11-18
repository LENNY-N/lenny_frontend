# Conversations & Messages (`conversations-messages`)

## Overview & Access
- **Status:** `SPEC_READY`
- **Figma Frame:** Shared Participant Web Shell + Contact Triggers (`2130:6010` / `2130:3443` / `2130:3017`)
- **Web Routes:** `/messages`, `/messages/:conversationId`
- **Required Role:** `CUSTOMER` or `SERVICE_PROVIDER`
- **Onboarding / Verification Gating:** Authenticated marketplace participant with an active relationship (`requestId` or `bookingId`).

## Figma Visual & Responsive Spec
- **Layout Hierarchy:**
  1. `ParticipantShell` top navigation (`Messages` active).
  2. **Two-Pane Web Inbox (`1280px` max container):**
     - **Left Pane (`360px` thread list):** Paginated conversations (`GET /api/v1/me/conversations`), showing counterpart role/context (`Booking #...` or `Request #...`), `state` (`ACTIVE` | `CLOSED`), `lastActivityAt`, and relative timestamp.
     - **Right Pane (Active Thread):**
       - Thread Header: Relationship link (`/customer/bookings/:id` or `/provider/bookings/:id` or request link), **Block / Unblock Counterpart** action (`POST /api/v1/me/blocks` / `DELETE /api/v1/me/blocks/{accountId}`), and **Report Conversation** action (`POST /api/v1/me/reports` with `relatedEntityType: 'CONVERSATION'`).
       - Message Feed (`GET /api/v1/me/conversations/{conversationId}/messages`): Paginated history (`Load earlier messages` via `hasNext`), read indicators (`readAt`), and `Mark Read` on open (`POST /api/v1/me/conversations/{conversationId}/read`).
       - Composer (`POST /api/v1/me/conversations/{conversationId}/messages`): `1–4000` character textarea + Send CTA. If blocked by either party, composer clearly indicates messaging is disabled while **continuing to display full message history and reminding user that blocking does NOT cancel existing Bookings**.
- **Responsive Breakpoints:**
  - `>=1024px`: Side-by-side 360px thread list + fluid message pane.
  - `<1024px`: List view at `/messages` navigating into full-pane thread view at `/messages/:conversationId` with Back button.
- **UI States:**
  - *Empty Inbox:* `EmptyState` explaining conversations open from requests, proposals, or bookings.
  - *Blocked State:* Preserves historical messages and disables composer cleanly without implying Booking cancellation.

## API & Domain Contract
- **`POST /api/v1/me/conversations`** (`{ bookingId }` or `{ requestId, counterpartAccountId }`)
- **`GET /api/v1/me/conversations?page=0&size=20`** -> `PageResponse<ConversationResponse>`
- **`GET /api/v1/me/conversations/{conversationId}`** -> `ConversationResponse`
- **`GET /api/v1/me/conversations/{conversationId}/messages?page=0&size=50`** -> `PageResponse<MessageResponse>`
- **`POST /api/v1/me/conversations/{conversationId}/messages`** (`{ body }`, 1–4000 chars)
- **`POST /api/v1/me/conversations/{conversationId}/read`**
- **`GET|POST|DELETE /api/v1/me/blocks`** & **`POST /api/v1/me/reports`**
- **Privacy Rule:** Conversations intentionally never duplicate exact location or phone data.

## TDD Test Plan
- **Unit / Integration (Vitest + MSW):**
  - Lists conversations using `PageResponse.items`, opens thread, marks unread received messages read (`POST .../read`), and sends 1–4000 char message.
  - When a counterpart is blocked (`GET /api/v1/me/blocks` or block action), historical messages remain visible, composer disables with explicit non-cancellation notice, and unblocking re-enables messaging.
- **Playwright E2E (`tests/e2e/conversations.spec.ts`):**
  - Opens a conversation from a Booking, sends a message, blocks and unblocks user while confirming message history stays intact.

## User Notes & Change Requests
<!-- Add custom requirements or adjustments below. -->
