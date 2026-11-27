# CakeStudio – car detailing booking and workflow demo

A demo car detailing website with a transparent price estimate, date booking with daily capacity, and a staff workflow. **Fictional business, demo data only.**
Languages: English (default), Dutch, French (`/en`, `/nl`, `/fr`).

## What it does
- **Customer:** pick a vehicle size (small, sedan, SUV, van), a package (express wash, full detail, protection plus) and optional add-ons. The estimate is **calculated on the server**: `package price x vehicle multiplier + add-ons`, with a clear "estimate only" disclaimer. Then choose a day (closed or full days are refused) and send the request. A private link shows live job progress and allows cancelling until check-in. Also: packages page with JSON-LD, before/after gallery (inline illustrations), FAQ with FAQPage JSON-LD.
- **Staff admin (`/en/admin`):** dashboard (jobs today, upcoming, estimated sales from demo data, work queue, package popularity), jobs list with search/filter and the strict workflow **booked -> checked in -> in progress -> quality check -> completed** (steps cannot be skipped; cancel only before work starts). Owners also manage packages, add-ons, vehicle multipliers, daily capacity and closed weekdays, customers and the activity log. Staff users run jobs only.
- **Capacity is enforced on the server:** bookings for one day are serialized with a PostgreSQL advisory lock, so simultaneous requests can never exceed the daily capacity (tested with 5 parallel requests for 3 spots).

## Stack
Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · PostgreSQL + Prisma 7 · Auth.js (credentials) · Zod · Vitest · Playwright

## Setup
```bash
npm install
cp .env.example .env        # fill DATABASE_URL, DIRECT_URL, AUTH_SECRET
npx prisma migrate deploy   # create tables
npx prisma db seed          # demo data (this also RESETS the database)
npm run dev
```
Local PostgreSQL option: `docker run -e POSTGRES_PASSWORD=pw -p 5432:5432 postgres:16`, then use `postgresql://postgres:pw@localhost:5432/postgres` for both URLs.

Demo logins (fake accounts, password `demo1234`): `owner@cakestudio.demo` (owner), `staff@cakestudio.demo` (staff).
**Reset the demo:** `npm run db:seed` wipes everything and recreates the demo data.

## Tests
```bash
npm test                    # unit + integration tests (integration tests use the database in .env)
npm run build && npx playwright test   # end-to-end workflow (BASE_URL=... to test a deployment)
node scripts/check-i18n.mjs # EN/NL/FR dictionaries have identical keys
```

## Deployment (free tier)
Vercel (Hobby) + Neon (free Postgres). Set `DATABASE_URL` (pooled), `DIRECT_URL`, `AUTH_SECRET`, `AUTH_TRUST_HOST=true`, `NEXT_PUBLIC_SITE_URL` in the Vercel project settings, then deploy.

## SEO and privacy notes
Unique titles/descriptions, canonical + hreflang, Open Graph, `sitemap.xml`, `robots.txt`, Schema.org JSON-LD (`AutoWash`, `ItemList` of `Service`, `FAQPage`); no invented address, rating or phone. Admin, login, booking-token and lookup pages are `noindex`, disallowed in robots and excluded from the sitemap. Technical SEO does not guarantee rankings.
Only name, email, optional phone and a free-text vehicle description are collected. **Registration plates are not collected.** The privacy page is a placeholder to replace before real use.

## Simulated / simplified
- No emails, no payments. Prices are estimates only.
- Date-level capacity (no hourly slots or individual bays).
- Gallery uses drawn illustrations, not photos.
