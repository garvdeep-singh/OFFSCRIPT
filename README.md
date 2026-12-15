# OFFSCRIPT — *"Meet beyond your circle."*

OFFSCRIPT is a college-exclusive social discovery and library study-partner web application built initially for **Dr B R Ambedkar National Institute of Technology Jalandhar (NIT Jalandhar)**, with a multi-college-ready PostgreSQL architecture.

> **"Good things happen when you step outside your usual circle."**

---

## Architecture & Technology Stack

- **Frontend**: Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Lucide icons, custom accessible UI primitives (`src/components/ui/`)
- **Validation & Forms**: Zod + React Hook Form
- **Backend & Database**: Next.js API Routes + Server Components + Supabase (`@supabase/ssr`, `@supabase/supabase-js`)
  - PostgreSQL normalized schema (`supabase/migrations/0001_initial_schema.sql`)
  - Row Level Security policies (`supabase/migrations/0002_rls_policies.sql`)
  - Database triggers & transactional RPCs (`supabase/migrations/0003_functions_and_triggers.sql`)
  - Base campus metadata seed (`supabase/seed.sql`) and local-dev-only demo seed (`supabase/seed.dev.sql`)
- **Testing**: Vitest (unit & integration tests) and Playwright (end-to-end browser tests)

---

## Core Implemented Features

1. **Public Marketing & Legal Pages (`/`, `/terms`, `/privacy`, `/community-guidelines`)**
   - Editorial landing page communicating NITJ exclusivity, Study Sessions, Study Roulette, privacy-first safeguards, FAQ, and support details—with zero fabricated testimonials or fake activity counters.
2. **Institutional Authentication & Onboarding (`/signup`, `/login`, `/verify-email`, `/forgot-password`, `/reset-password`, `/onboarding`)**
   - Strict `@nitj.ac.in` institutional email validation and normalization.
   - Real verification workflow (`auth/callback` for Supabase Auth; token verification in local dev/test mode).
   - Required & optional onboarding profile collection backed by database-configurable NITJ branches and academic years.
3. **Rule-Based Campus Discovery (`/discover`)**
   - Weighted compatibility scoring (35% shared interests, 30% availability overlap, 20% study preferences, 15% academic overlap), respecting user privacy toggles.
   - Search, multi-criteria filters, pagination, skip tracking, and mutual-consent connection requests.
4. **Mutual Matching (`/matches`)**
   - Incoming, outgoing, accepted, and history tabs; server-enforced state transitions; connection removal.
5. **Study Sessions (`/study-sessions`, `/study-sessions/create`, `/study-sessions/[id]`)**
   - Create, edit, cancel, filter, and join sessions across approved campus locations (`Central Library`, `Reading Room`, `Campus Commons / Courtyard`).
   - Capacity enforcement, duplicate prevention, past-date rejection, optional host approval, and participant notifications.
6. **Study Roulette (`/study-roulette`)**
   - Opt-in rule-based matcher pairing availability windows, study styles, and subjects with fellow opted-in students or open sessions while preserving consent before revealing private info or starting chats.
7. **Real-Time Private Messaging (`/messages`, `/messages/[id]`)**
   - Strictly restricted to mutually connected, unblocked participants; rate-limited; Supabase Realtime `postgres_changes` channel subscription with unread indicators.
8. **Notifications, Profiles, Privacy & Safety (`/notifications`, `/profile`, `/profile/[id]`, `/settings`)**
   - Granular visibility toggles (discovery opt-in, Study Roulette opt-in, availability, music/movies, Instagram handle hidden by default; institutional email never exposed publicly).
   - Mutual blocking, categorized reporting, offline safety guidance, account deactivation, and documented deletion requests.
9. **Protected Admin Dashboard (`/admin`, `/admin/users`, `/admin/reports`, `/admin/sessions`, `/admin/settings`)**
   - Protected server-side via `admin_roles`; aggregate stats, user moderation (warn/suspend/ban/restore) with audit log, report queue, session oversight, and campus metadata management—with **no unrestricted access to private messages**.

---

## Environment Variables (`.env.example`)

Copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

Required manual credentials for Supabase:

| Variable | Visibility | Where to obtain |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Public | Supabase Project Settings → API → Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public | Supabase Project Settings → API → `anon` `public` key |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server-only** | Supabase Project Settings → API → `service_role` secret (NEVER prefix with `NEXT_PUBLIC_`) |
| `NEXT_PUBLIC_SITE_URL` | Public | `http://localhost:3000` locally, or your Vercel production URL |
| `ALLOWED_EMAIL_DOMAINS` | Server | Defaults to `nitj.ac.in` |

> **Local Development / E2E Test Mode (without live Supabase):**
> Setting `OFFSCRIPT_DATA_BACKEND=local` activates a local file-backed repository (`.offscript-local-data/`) with clearly labelled `[Demo]` accounts (`demo.aarav@nitj.ac.in`, `demo.meera@nitj.ac.in`, `demo.kabir@nitj.ac.in`, `demo.admin@nitj.ac.in`, password `OffscriptDemo!2026`). **Never enable `OFFSCRIPT_DATA_BACKEND=local` in staging or production.**

---

## Supabase Setup Instructions

1. Create a new project at [supabase.com](https://supabase.com).
2. In the **SQL Editor**, run the migration files in exact order:
   1. `supabase/migrations/0001_initial_schema.sql`
   2. `supabase/migrations/0002_rls_policies.sql`
   3. `supabase/migrations/0003_functions_and_triggers.sql`
   4. `supabase/seed.sql` *(base NITJ branches, years, locations, session types, interests—contains zero fake student accounts)*
   5. *(Local dev only)* `supabase/seed.dev.sql` *(creates clearly labelled `[Demo]` local dev accounts)*
3. In **Authentication → URL Configuration**:
   - Set **Site URL** to your app URL (`http://localhost:3000` or your Vercel domain).
   - Add Redirect URLs: `http://localhost:3000/auth/callback` and `https://<your-domain>/auth/callback`.
4. In **Authentication → Providers → Email**:
   - Ensure **Confirm email** is enabled so institutional `@nitj.ac.in` ownership is verified.
5. In **Database → Replication**:
   - Enable Realtime for `public.messages` and `public.notifications`.
6. To grant administrator access to a verified user, insert their user UUID into `public.admin_roles` via the Supabase SQL Editor (users cannot elevate themselves through the app).

---

## Local Development

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

To preview locally without Supabase credentials yet:
```bash
OFFSCRIPT_DATA_BACKEND=local npm run dev
```

---

## Testing Instructions

```bash
# TypeScript & ESLint verification
npm run typecheck
npm run lint

# Unit & integration tests (Vitest)
npm test

# Production build + Playwright End-to-End tests
npm run build
npm run test:e2e
```

*(If Playwright browsers are not installed yet, run `npx playwright install chromium` once.)*

---

## Deploying to Vercel

1. Push this repository to GitHub/GitLab/Bitbucket and import it into **Vercel**.
2. Configure all environment variables from `.env.example` in Vercel Project Settings (`OFFSCRIPT_DATA_BACKEND=supabase` or unset).
3. Set `NEXT_PUBLIC_SITE_URL` to your production `https://...` URL and add `https://<your-domain>/auth/callback` to Supabase Auth Redirect URLs.
4. Deploy.

---

## Known Limitations & Future Improvements

- **Email Delivery & Rate Limits in Local Dev**: Without a connected Supabase project + custom SMTP (e.g., Resend/Postmark), verification emails are simulated via in-app verification links when `OFFSCRIPT_DATA_BACKEND=local`.
- **In-Memory Rate Limiter**: The API sliding-window rate limiter (`src/lib/domain/state-machines.ts`) operates per server instance; for multi-region serverless scale on Vercel, back it with Upstash Redis or a Supabase rate-limit table.
- **Future Enhancements**:
  - Scheduled email/push digest reminders 1 hour before confirmed Study Sessions.
  - Multi-college onboarding portal allowing verified campus ambassadors from additional institutes to request activation.
  - Automated image moderation & EXIF stripping on uploaded profile photos.
