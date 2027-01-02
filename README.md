# KAU Affiliate Center

A production **Next.js 16**, **TypeScript**, **Tailwind CSS**, and **Supabase** SaaS platform for affiliate product curation, tracked smart redirects, Open Graph messaging previews, and multi-tenant creator catalogs—deployed on **Vercel**.

**Live Demo:** [kau-affiliate-center.vercel.app](https://kau-affiliate-center.vercel.app)

## Overview

KAU Affiliate Center helps affiliate marketers and small teams organize product catalogs, share clean redirect links with transparent marketplace provenance, measure click performance per channel without double-counting link-preview bots, and convert traffic through a lightweight creator storefront.

## Key Features

- **Smart Redirects & Anti-Double-Click Tracking (`/go/[id]`, `/api/track-click`):** Resolves official destination URLs (including optional per-channel `source_links` for `wa`, `fb`, `tt`, and `bio` without modifying marketplace URLs), filters bots/prefetches, validates origin headers, and keeps `products.click_count` synced 1:1 with `clicks` rows via a single PostgreSQL trigger.
- **Dynamic Open Graph Card Generator (`/go/og/[id]`):** Renders high-contrast 1200x630 PNG preview banners (`v=10`) with clean WhatsApp descriptions leading directly with price range and benefits.
- **Creator Bio Storefront (`/bio`):** Mobile-first storefront featuring a Top 3 most-clicked strip, touch-friendly category chips (max 8, zero native `<select>` lag in Android WebView), marketplace filtering, and 24-item lazy pagination.
- **Performance Ranking & Opportunity Detector (`/ranking`):** Highlights high-click, zero-sales products (`5+` clicks, `0` sales), KPI summary cards, quick status filters, and one-tap plain-text WhatsApp copy actions.
- **Fail-Closed Telegram Automation (`/api/telegram/cron`):** Protected by constant-time `CRON_SECRET` verification (`401`/`503` fail-closed), supporting both daily product rotation and weekly digest reports (`?mode=weekly`) with top 3 performers and channel breakdown.
- **Multi-Tenant SaaS Foundation (`/admin-paket`, `/sewa`):** Includes workspace/plan structures (`user_access`, `subscription_plans`, `workspaces`), admin-only package management, and row-level security isolation.
- **Multi-Select Social Sharing & Forms:** Bulk copy/share workflows for WhatsApp and social feeds plus collapsible official per-channel `Sub_id` custom link inputs on create/edit product forms.

## Tech Stack

- **Framework:** Next.js 16 (App Router, Turbopack)
- **Language:** TypeScript
- **Styling:** Tailwind CSS
- **Database & Auth:** Supabase (PostgreSQL, RLS, Triggers)
- **Hosting & Deployment:** Vercel

## Architecture Highlights

- **Integrity-first click counting:** Client-triggered `POST /api/track-click` prevents WhatsApp crawlers, link prefetches, and browser prerenders from inflating click stats.
- **Security hardening:** Protocol validation (`http://`/`https://`), constant-time secret comparison on cron routes, server-side origin checks, and strict owner/admin RLS policies.
- **Cross-platform readiness:** Built for desktop management, mobile browsers, PWA installation, and lightweight Android WebView (`.apk`) usage.

## Local Setup

```powershell
git clone [https://github.com/trisuma313-prog/kau-affiliate-center.git](https://github.com/trisuma313-prog/kau-affiliate-center.git)
cd kau-affiliate-center
npm install
```

Create `.env.local` (never commit secret keys):

```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
NEXT_PUBLIC_SITE_URL=[https://kau-affiliate-center.vercel.app](https://kau-affiliate-center.vercel.app)
NEXT_PUBLIC_ADMIN_EMAIL=your_admin_email
BOT_TOKEN=your_telegram_bot_token
CRON_SECRET=your_random_cron_secret
```

Verify locally before pushing:

```powershell
npm run dev
npx tsc --noEmit
npm run build
```

## Screenshots

| Storefront & Categories | Catalog & Sharing | Click Analytics |
| --- | --- | --- |
| ![Storefront](docs/catalog-storefront.png) | ![Catalog](docs/catalog-management.png) | ![Analytics](docs/click-analytics.png) |
## Author

Built and maintained by **Tri Sudarmawan** — [GitHub](https://github.com/trisuma313-prog)
