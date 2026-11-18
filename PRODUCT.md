# PRODUCT.md — LENNY (Skilled Services Booking Platform)

## Product Overview

**LENNY** is an Addis Ababa home-services and skilled-trades marketplace connecting residential customers with vetted local service providers across all 11 canonical Addis Ababa districts/sub-cities (Arada, Addis Ketema, Akaky Kaliti, Bole, Gullele, Kirkos, Kolfe Keranio, Lemi Kura, Lideta, Nifas Silk-Lafto, and Yeka).

- **Client Scope:** Responsive **Web Application only** (`Public Web`, `Customer Web`, `Service Provider Web`, and `Admin Web`). Native mobile app frames, device chrome, and bottom-tab app navigation are strictly excluded.
- **Bilingual Experience:** Full English (`EN`) and Amharic (`AM` / `አማርኛ`) UI localization, including bilingual service category and subcategory taxonomies (`name.en` / `name.am`).
- **Currency & Time:** Monetary values are denominated in Ethiopian Birr (**ETB**) using decimal-safe handling; schedules use Addis Ababa wall-clock / offset-aware ISO-8601 timestamps (`UTC+03:00` / EAT).

## Visual & Design System Authority

Figma Web frames (`fileKey: qsFspLmtj4GImE8pTuOqc8`, page `2130:2`) are the **sole visual authority**. Never override these tokens with an external generated palette or font:

- **Brand Colors:**
  - Deep Ethiopian Teal Primary: `#004341` (hover `#075c55`, active console `#0d5c5a`)
  - Soft Teal Tint: `#e6f2f0`
  - Mint Accent: `#6ffbbe` (ink `#002113`)
  - Aqua Secondary Accents: `#8fd2cf`, `#abefeb`
- **Surfaces & Neutrals:**
  - App Canvas: `#f8f9ff` (`#f8fafb` hero gradient top)
  - Card Surface: `#ffffff`
  - Subtle Surface / Input Fill: `#eef4ff`
  - Muted Chip / Toggle Track: `#e5eeff`
  - Elevated Surface / Badge: `#dfe9fa`
  - Glass Header Overlays: `rgba(248, 249, 255, 0.90)` / `rgba(255, 255, 255, 0.90)`
- **Ink & Borders:**
  - Primary Text: `#121c28` (Hero `#1a202c`)
  - Secondary Text: `#3f4948` (Marketing body `#4a5568`, muted `#6b7280`, placeholder `#9ca3af`)
  - Borders: `#f3f4f6` (subtle), `#d9e3f4` (default), `#e2e8f0` (marketing), `#bec9c7` (strong)
- **Semantic Statuses:**
  - Success / Active / Approved: `#6cf8bb` bg / `#006c49` or `#00714d` ink
  - Warning / Pending: `#ffddb8` bg / `#2a1700` ink
  - Danger / Error / Rejected: `#ffdad6` bg / `#ba1a1a` or `#93000a` ink
- **Typography:** `'Inter', 'Noto Sans Ethiopic', system-ui, sans-serif` with crisp type hierarchy (`52px`, `32px`, `24px`, `18px`, `16px`, `14px`, `13px`, `12px`, `11px`).
- **Radii & Elevation:** Crisp `8px` (`--radius-md`) for inputs/buttons and `12px` (`--radius-lg`) for cards, with subtle `1px`/`8px` layered elevation shadows.
- **Motion Discipline:** Restrained, tactile ease-out transitions (`cubic-bezier(0.165, 0.84, 0.44, 1)`), subtle `scale(0.98)` active press feedback, full `@media (prefers-reduced-motion: reduce)` compliance, and zero decorative bounce or glow animations.

## Domain Integrity & Non-Negotiable Rules

1. **Onboarding vs. Marketplace Eligibility:**
   - Setup completeness (`setupComplete`) never implies `marketplaceEligible === true` (`verificationStatus === 'APPROVED'`).
   - Contact verification (`emailVerified` / `phoneVerified`) is distinct from administrative document verification.
   - Verification copy MUST state that verification reflects platform review of submitted information only — **never** describe it as a government database check, criminal/background check, competence guarantee, or safety guarantee.
2. **Privacy & Data Protection:**
   - Public provider projections never expose email, phone, exact address, or verification notes.
   - Customer `exactLocation` and `customerPhone` are revealed **only** to the selected provider after a Booking is `CONFIRMED`.
   - Protected profile photos, request attachments, and verification evidence stream through authenticated API endpoints with Bearer tokens (`Cache-Control: no-store`); never construct raw storage bucket URLs.
3. **Honest Aggregates & Pricing:**
   - Unrated providers (`averageRating === null`, `ratingCount === 0`) MUST display **"Unrated / New"** — never fabricate `0.0` stars.
   - AI category suggestion (`POST /customers/me/category-suggestions`) is strictly advisory (`advisory=true`) and optional; the customer's chosen category is authoritative.
4. **Booking Lifecycle & Explicit Feature Exclusions:**
   - Direct Invitations (`DIRECT_INVITATION`) have no Posting Fee. Provider invitation acceptance only marks interest (`ACCEPTED`); a separate Proposal is required before Booking confirmation.
   - Job Postings (`JOB_POSTING`) require verified Posting Fee payment (`OPEN` status) before appearing in the provider feed. Clients poll status and never call payment webhook endpoints.
   - **Strictly Excluded UI:** Never build UI or client transitions for provider booking cancellation, service payments, escrow holds/releases, provider wallets, payouts, automatic final pricing, or refund promises on support/dispute cases. Any such placeholder labels in raw Figma mocks are reconciled out of the production web app.
