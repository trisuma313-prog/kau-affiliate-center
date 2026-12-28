# KAU Affiliate Center

A web-based affiliate product catalog and link-management platform built with **Next.js**, **TypeScript**, **Tailwind CSS**, and **Supabase**, deployed on **Vercel**.

**Live Demo:** [kau-affiliate-center.vercel.app](https://kau-affiliate-center.vercel.app)

## Overview

KAU Affiliate Center helps affiliate marketers organize product listings, manage redirect links, and share curated recommendations with clear marketplace provenance so users can recognize destination platforms rather than opaque short URLs.

## Key Features

- **Affiliate Catalog Management:** Create, organize, and present curated product listings alongside direct marketplace destination links.
- **Tracked Redirect Routes (/go/[id]):** Dynamic Next.js route handler resolving affiliate URLs and recording click events in Supabase.
- **Open Graph Preview Metadata:** Dynamic preview generation on redirect routes for messaging and social sharing.
- **Multi-Select Social Sharing:** Bulk selection controls and copy/share workflows for WhatsApp and social feeds.
- **Responsive UI:** Tailwind CSS interface built for both desktop management and mobile browsing.

## Tech Stack

- **Framework:** Next.js (App Router)
- **Language:** TypeScript
- **Styling:** Tailwind CSS
- **Database & Backend:** Supabase (PostgreSQL)
- **Hosting & Deployment:** Vercel

## Local Setup

`powershell
git clone https://github.com/trisuma313-prog/kau-affiliate-center.git
cd kau-affiliate-center
npm install
`

Create .env.local (never commit secret keys):

`env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
`

Run locally and verify before pushing:

`powershell
npm run dev
npx tsc --noEmit
npm run build
`

## Screenshots

| Storefront & Categories | Catalog & Sharing | Click Analytics |
| --- | --- | --- |
| ![Storefront](docs/catalog-storefront.png) | ![Catalog](docs/catalog-management.png) | ![Analytics](docs/click-analytics.png) |
## Author

Built and maintained by **Tri Sudarmawan** — [GitHub](https://github.com/trisuma313-prog)
