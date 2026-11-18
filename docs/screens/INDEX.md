# LENNY Web Application — Master Screen Tracker (`INDEX.md`)

> **Strict Client Scope — Web Screens Only:**
> This tracker governs the responsive **Web application** (`Public Web`, `Customer Web`, `Service Provider Web`, and `Admin Web`). All native mobile app screens from Figma page `0:1` (`mobile`, `390px`) are strictly excluded and cataloged in the appendix below.

## Status Legend

- `SPEC_READY` — Screen specification and TDD test plan written and reconciled against Figma & `docs/backend/openapi.json`.
- `IN_PROGRESS` — Currently being implemented via Red $\rightarrow$ Green TDD.
- `IMPLEMENTED` — Components, API wiring, and unit/integration tests complete.
- `VERIFIED` — Playwright browser checks, multi-viewport responsiveness, Impeccable audit, and motion polish complete.

---

## 1. Public Web

| Screen Name | Figma Frame & Node ID | Web Route | Status | Tests (Unit / E2E) | Spec Link |
| --- | --- | --- | --- | --- | --- |
| Public Homepage & Category Browse | `LENNY Website — Page 1: Public Homepage` (`2130:3`) | `/` | `SPEC_READY` | `0 / 0` | [public-homepage.md](file:///c:/Users/micha/IdeaProjects/lenny_frontend/docs/screens/public/public-homepage.md) |
| Authentication (Login, Sign Up & Google Link) | `LENNY Web — Page 2: Authentication (Login & Sign Up)` (`2130:288`) | `/auth/login`, `/auth/signup`, `/auth/link-google` | `SPEC_READY` | `Core Auth Service: Covered / E2E: 0` | [auth-login-signup.md](file:///c:/Users/micha/IdeaProjects/lenny_frontend/docs/screens/public/auth-login-signup.md) |
| Provider Directory, Search & Compare | `Html → Body` — Page 4 (`2130:831`) | `/providers`, `/providers/compare` | `SPEC_READY` | `0 / 0` | [provider-directory.md](file:///c:/Users/micha/IdeaProjects/lenny_frontend/docs/screens/public/provider-directory.md) |
| Public Provider Profile & Reviews | `Html → Body` — Page 5 (`2130:1572`) | `/providers/:providerId` | `SPEC_READY` | `0 / 0` | [provider-public-profile.md](file:///c:/Users/micha/IdeaProjects/lenny_frontend/docs/screens/public/provider-public-profile.md) |

---

## 2. Customer Web

| Screen Name | Figma Frame & Node ID | Web Route | Status | Tests (Unit / E2E) | Spec Link |
| --- | --- | --- | --- | --- | --- |
| Customer Home Dashboard | `Html → Body` — Page 3 (`2130:466`) | `/customer` | `SPEC_READY` | `0 / 0` | [customer-home.md](file:///c:/Users/micha/IdeaProjects/lenny_frontend/docs/screens/customer/customer-home.md) |
| Customer Profile & Verification Setup | `Page 19: Customer Profile Setup — LENNY Web` (`2130:7586`) | `/customer/onboarding/profile`, `/customer/onboarding/verification` | `SPEC_READY` | `0 / 0` | [customer-profile-setup.md](file:///c:/Users/micha/IdeaProjects/lenny_frontend/docs/screens/customer/customer-profile-setup.md) |
| Invite Provider (Direct Invitation) | `Html → Body` — Page 6 (`2130:2113`) | `/customer/requests/invite/:providerId` | `SPEC_READY` | `0 / 0` | [customer-invite-provider.md](file:///c:/Users/micha/IdeaProjects/lenny_frontend/docs/screens/customer/customer-invite-provider.md) |
| Post a Job, AI Suggestion & Posting Fee | `Html → Body` — Page 7 (`2130:2504`) | `/customer/requests/new`, `/customer/requests/:requestId/edit`, `/customer/requests/:requestId/posting-fee` | `SPEC_READY` | `0 / 0` | [customer-post-job.md](file:///c:/Users/micha/IdeaProjects/lenny_frontend/docs/screens/customer/customer-post-job.md) |
| Customer My Jobs & Proposal Review | `Html → Body` — Page 8 (`2130:3017`) | `/customer/jobs`, `/customer/requests/:requestId` | `SPEC_READY` | `0 / 0` | [customer-jobs-proposals.md](file:///c:/Users/micha/IdeaProjects/lenny_frontend/docs/screens/customer/customer-jobs-proposals.md) |
| Booking Detail, Lifecycle & Reciprocal Feedback | `Html → Body` — Page 9 (`2130:3443`) | `/customer/bookings/:bookingId` *(shared spec w/ Provider)* | `SPEC_READY` | `0 / 0` | [booking-detail.md](file:///c:/Users/micha/IdeaProjects/lenny_frontend/docs/screens/customer/booking-detail.md) |
| Conversations & Messages (Shared) | Shared Participant Flow (`2130:6010` / `2130:3443`) | `/messages`, `/messages/:conversationId` | `SPEC_READY` | `0 / 0` | [conversations-messages.md](file:///c:/Users/micha/IdeaProjects/lenny_frontend/docs/screens/customer/conversations-messages.md) |
| Notifications & Preferences (Shared) | `Shared Notifications — LENNY Web` (`2130:6010`) | `/notifications` | `SPEC_READY` | `0 / 0` | [shared-notifications.md](file:///c:/Users/micha/IdeaProjects/lenny_frontend/docs/screens/customer/shared-notifications.md) |
| Help, Support & Dispute Cases (Shared) | `Shared Help & Support — LENNY Web` (`2130:6506`) | `/support` | `SPEC_READY` | `0 / 0` | [shared-help-support.md](file:///c:/Users/micha/IdeaProjects/lenny_frontend/docs/screens/customer/shared-help-support.md) |
| Account Settings, Security & Blocks (Shared) | `Shared Account Settings — LENNY Web` (`2130:6968`) | `/settings` | `SPEC_READY` | `0 / 0` | [shared-account-settings.md](file:///c:/Users/micha/IdeaProjects/lenny_frontend/docs/screens/customer/shared-account-settings.md) |

---

## 3. Service Provider Web

| Screen Name | Figma Frame & Node ID | Web Route | Status | Tests (Unit / E2E) | Spec Link |
| --- | --- | --- | --- | --- | --- |
| Provider Home Dashboard | `Html → Body` — Page 10 (`2130:3833`) | `/provider` | `SPEC_READY` | `0 / 0` | [provider-home.md](file:///c:/Users/micha/IdeaProjects/lenny_frontend/docs/screens/provider/provider-home.md) |
| Provider Open Job Feed & Job Detail | `Html → Body` — Page 11 (`2130:4111`) | `/provider/jobs`, `/provider/jobs/:requestId` | `SPEC_READY` | `0 / 0` | [provider-jobs-feed-detail.md](file:///c:/Users/micha/IdeaProjects/lenny_frontend/docs/screens/provider/provider-jobs-feed-detail.md) |
| Provider Direct Invitations & Proposals | `Html → Body` — Page 12 (`2130:4376`) | `/provider/proposals`, `/provider/invitations/:invitationId` | `SPEC_READY` | `0 / 0` | [provider-proposals-invitations.md](file:///c:/Users/micha/IdeaProjects/lenny_frontend/docs/screens/provider/provider-proposals-invitations.md) |
| Provider Profile & Categories Management | `Html → Body` — Page 13 (`2130:4756`) | `/provider/profile` | `SPEC_READY` | `0 / 0` | [provider-profile-settings.md](file:///c:/Users/micha/IdeaProjects/lenny_frontend/docs/screens/provider/provider-profile-settings.md) |
| Provider Weekly Availability Manager | `Html → Body` — Page 14 (`2130:5084`) | `/provider/availability` | `SPEC_READY` | `0 / 0` | [provider-availability-schedule.md](file:///c:/Users/micha/IdeaProjects/lenny_frontend/docs/screens/provider/provider-availability-schedule.md) |
| Provider Profile Setup (Onboarding Step 1) | `Page 20: Provider Profile Setup — LENNY Web` (`2130:7782`) | `/provider/onboarding/profile` | `SPEC_READY` | `0 / 0` | [provider-profile-setup.md](file:///c:/Users/micha/IdeaProjects/lenny_frontend/docs/screens/provider/provider-profile-setup.md) |
| Provider Verification Setup (Onboarding Step 2) | `Page 21: Provider Verification Setup — LENNY Web` (`2130:8230`) | `/provider/onboarding/verification` | `SPEC_READY` | `0 / 0` | [provider-verification-setup.md](file:///c:/Users/micha/IdeaProjects/lenny_frontend/docs/screens/provider/provider-verification-setup.md) |
| Provider Availability Setup (Onboarding Step 3) | `Page 22: Provider Availability Setup — LENNY Web` (`2130:8581`) | `/provider/onboarding/availability` | `SPEC_READY` | `0 / 0` | [provider-availability-setup.md](file:///c:/Users/micha/IdeaProjects/lenny_frontend/docs/screens/provider/provider-availability-setup.md) |
| Setup Complete & Pending Verification (Step 4) | `Page 23: Setup Complete & Pending Verification — LENNY Web` (`2130:8940`) | `/onboarding/complete` | `SPEC_READY` | `0 / 0` | [setup-complete-pending.md](file:///c:/Users/micha/IdeaProjects/lenny_frontend/docs/screens/provider/setup-complete-pending.md) |
| Booking Detail (Provider View) | `Html → Body` — Page 9 (`2130:3443`) | `/provider/bookings/:bookingId` | `SPEC_READY` | `0 / 0` | [booking-detail.md](file:///c:/Users/micha/IdeaProjects/lenny_frontend/docs/screens/customer/booking-detail.md) |
| Conversations & Messages (Shared) | Shared Participant Flow (`2130:6010` / `2130:3443`) | `/messages`, `/messages/:conversationId` | `SPEC_READY` | `0 / 0` | [conversations-messages.md](file:///c:/Users/micha/IdeaProjects/lenny_frontend/docs/screens/customer/conversations-messages.md) |
| Notifications & Preferences (Shared) | `Shared Notifications — LENNY Web` (`2130:6010`) | `/notifications` | `SPEC_READY` | `0 / 0` | [shared-notifications.md](file:///c:/Users/micha/IdeaProjects/lenny_frontend/docs/screens/customer/shared-notifications.md) |
| Help, Support & Dispute Cases (Shared) | `Shared Help & Support — LENNY Web` (`2130:6506`) | `/support` | `SPEC_READY` | `0 / 0` | [shared-help-support.md](file:///c:/Users/micha/IdeaProjects/lenny_frontend/docs/screens/customer/shared-help-support.md) |
| Account Settings, Security & Blocks (Shared) | `Shared Account Settings — LENNY Web` (`2130:6968`) | `/settings` | `SPEC_READY` | `0 / 0` | [shared-account-settings.md](file:///c:/Users/micha/IdeaProjects/lenny_frontend/docs/screens/customer/shared-account-settings.md) |

---

## 4. Admin Web

| Screen Name | Figma Frame & Node ID | Web Route | Status | Tests (Unit / E2E) | Spec Link |
| --- | --- | --- | --- | --- | --- |
| Admin Dashboard Overview | `Html → Body` — Page 15 (`2130:5601`) | `/admin` | `SPEC_READY` | `0 / 0` | [admin-overview-dashboard.md](file:///c:/Users/micha/IdeaProjects/lenny_frontend/docs/screens/admin/admin-overview-dashboard.md) |
| Admin Verification Review Queue | `Admin Dashboard: Provider Verifications — LENNY` (`2130:9194`) | `/admin/verifications`, `/admin/verifications/:verificationId` | `SPEC_READY` | `0 / 0` | [admin-verifications.md](file:///c:/Users/micha/IdeaProjects/lenny_frontend/docs/screens/admin/admin-verifications.md) |
| Admin Jobs & Bookings Operations Ledger | `Admin Dashboard: Jobs Management — LENNY` (`2130:9794`) | `/admin/jobs` | `SPEC_READY` | `0 / 0` | [admin-jobs-operations.md](file:///c:/Users/micha/IdeaProjects/lenny_frontend/docs/screens/admin/admin-jobs-operations.md) |
| Admin Accounts & Status Operations | `Admin Dashboard: Users Management — LENNY` (`2130:10375`) | `/admin/users` | `SPEC_READY` | `0 / 0` | [admin-users-accounts.md](file:///c:/Users/micha/IdeaProjects/lenny_frontend/docs/screens/admin/admin-users-accounts.md) |
| Admin Posting Fee Metrics & Events | `Admin Dashboard: Posting Fee Payments — LENNY` (`2130:10949`) | `/admin/payments` | `VERIFIED` | `3 / 1 (3 viewports)` | [admin-posting-fee-metrics.md](file:///c:/Users/micha/IdeaProjects/lenny_frontend/docs/screens/admin/admin-posting-fee-metrics.md) |
| Admin Support, Reports & Feedback Moderation | `Admin Dashboard: Support & Disputes — LENNY` (`2130:11527`) | `/admin/support` | `VERIFIED` | `4 / 1 (3 viewports)` | [admin-support-disputes-moderation.md](file:///c:/Users/micha/IdeaProjects/lenny_frontend/docs/screens/admin/admin-support-disputes-moderation.md) |
| Admin Categories & Console Settings | `Admin Dashboard: Settings — LENNY` (`2130:12044`) | `/admin/settings` | `VERIFIED` | `4 / 1 (3 viewports)` | [admin-categories-settings.md](file:///c:/Users/micha/IdeaProjects/lenny_frontend/docs/screens/admin/admin-categories-settings.md) |

---

## Appendix: Excluded Mobile Frames / Sections (Strictly Out of Scope)

All frames residing on Figma page **`0:1` (`mobile`)** represent the native iOS/Android application (`390px` viewport width, native mobile onboarding sheets, and mobile bottom-tab navigation) and are **excluded** from this Web codebase:

- **Page `0:1` (`mobile`) — 56 mobile nodes excluded:**
  - **Mobile Onboarding & Auth:** `2001:3` (`Onboarding 1 - Find Professional`), `2001:77` (`Onboarding 2 - Choose How You Hire`), `2001:47` (`Onboarding 3 - Stay Informed`), `2001:116` (`Html → Body → Main`, `390x924`), `2001:144`, `2001:216`, `2001:257`, `2001:311`, `2001:400`, `2001:406` (`Sign Up with Email`), `2001:497` (`Sign In with Email`), `2001:568` (`Verify Code`), `2001:670` (`Enter Phone Number`), `2020:2` (`Monogram`).
  - **Mobile Discovery & Requests:** `2001:721`, `2001:892`, `2001:1198`, `2191:68`, `2001:1306`, `2001:1559`, `2001:1699`, `2001:1875`, `2001:1881`, `2001:1891`, `2001:2028`, `2001:2212`, `2001:2415` (`Matching Providers - Pure English`), `2001:2671` (`Matching Providers - Filter Sheet`), `2001:2818`, `2001:5229` (`Problem Description - Input State`), `2001:5527`.
  - **Mobile Invitations, Proposals & Job Lifecycle:** `2001:3203` (`Review Service Invitation`), `2001:3365` (`Job Posted — Confirmation`), `2001:3478` & `2001:3619` (`Proposal Details`), `2001:3760` (`Proposal Accepted — Confirmation`), `2001:3854` (`Main`, `390x1138`), `2001:3938` & `2001:4404` (`Customer — Confirmed Job`), `2001:4106` & `2001:4572` (`Provider — Confirmed Job`), `2001:4251` & `2001:4717` (`Provider — In Progress Job`), `2001:4403`.
  - **Mobile Shared & Profiles:** `2001:4870`, `2001:5004`, `2001:5116`, `2001:5292`, `2001:5377`, `2001:6247`, `2001:6426`, `2001:6573`, `2055:2`, `2158:2`, `2158:4`, `2203:8` (`My Profile — Service Provider`, `390px`), `2203:248` (`My Profile — Customer`, `390px`).
