# FlyerCraft AI

AI-assisted promotional flyer generator for grocery stores, supermarkets, and retail chains. Built with Next.js + Supabase + Stripe, deployable to Vercel.

## What this scaffold gives you

A runnable foundation, not a finished product. The wiring that's hard to get right — auth, multi-tenant data isolation, usage-metered billing, and a print-accurate flyer engine — is in place.

### Done and working
- **Auth** — email signup/login, Google OAuth, password reset (`(auth)/login`, `(auth)/signup`), with route protection in `middleware.ts`.
- **Database** — full schema in `supabase/migrations/0001_init.sql`: stores (brand kit), products (with a generated `discount_pct` column), campaigns, flyers. Row Level Security so each user only sees their own rows. A profile row is auto-created on signup.
- **Usage metering** — `consume_flyer_quota()` is an atomic Postgres function enforcing the Free tier's 5-flyers/month limit and rolling the period over each month. Pro/Agency are unlimited.
- **Billing** — Stripe checkout (`api/stripe/checkout`) and a webhook (`api/stripe/webhook`) that syncs subscription state back to each profile's `plan`. Tiers and limits live in one file: `lib/plans.ts`.
- **Flyer engine** — `lib/flyer-engine.ts` holds the auto-layout brain (column count, grid geometry, discount math) and every print + social format with correct pixel dimensions (print at 300 DPI). `lib/flyer-html.ts` renders it; the **same engine** drives preview and export so they always match.
- **Export pipeline** — `api/flyers/export` consumes quota, renders with Puppeteer, watermarks free-tier output, and returns PNG / JPG / PDF.
- **Dashboard** — real counts and quota from Supabase.

### Not built yet (your next milestones)
- Product & brand-kit CRUD UI (the API/data layer is ready; the forms aren't).
- The live preview React component (port the demo widget into `components/flyer`).
- Real image upload to Supabase Storage + background removal (Sharp).
- "Generate all sizes" → ZIP packaging across every format.
- Drag-and-drop editor.
- 200-template library (start with ~20 theme presets — the 4 in `THEMES` are the seed).
- CSV/Excel bulk import (dependency `xlsx` is already included).
- AI captions/hashtags (Phase 2), video/reels (Phase 3).

## Setup

1. `npm install`
2. Create a Supabase project. Run `supabase/migrations/0001_init.sql` in the SQL editor.
3. Create a Storage bucket named `assets` (public) for logos and product images.
4. In Supabase Auth, enable Email and Google providers.
5. Create a Stripe account, add Pro and Agency recurring prices, and a webhook pointing to `/api/stripe/webhook` (events: `checkout.session.completed`, `customer.subscription.*`).
6. Copy `.env.example` to `.env.local` and fill in the values.
7. `npm run dev`

## Deploying to Vercel

Puppeteer's full Chromium won't fit a serverless function. Before deploying, switch the export route to `puppeteer-core` + `@sparticuz/chromium` (a comment marks the spot in `api/flyers/export/route.ts`). Everything else deploys as-is.

## A note on the stack

The original brief listed a separate Node.js backend. With Next.js App Router on Vercel plus Supabase, you don't need one — API routes and Supabase cover the backend, which saves hosting cost and a whole service to maintain.
