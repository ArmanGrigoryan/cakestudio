# PROJECT_STATUS – 08 CakeStudio

**Status:** complete except the limitations below.

## Links
- Repo: https://github.com/ArmanGrigoryan/cakestudio (branch `main`)
- Live demo: https://cakestudio-blond.vercel.app (Vercel Hobby + Neon free Postgres, eu-central-1)
- Demo logins (fake): `owner@cakestudio.demo` (owner), `baker@cakestudio.demo` (baker), password `demo1234`

## Architecture
Same foundation as 01-07, new domain: CakeSize (servings, base price, lead days), Flavor/Filling (price delta, allergens), Decoration (price, extra lead days), Blackout dates, Setting (daily capacity, closed weekdays, horizon), CakeOrder with decoration price snapshots. Pure rules in `src/lib/rules.ts` (quote, lead time, date validation, earliest date, inscription, workflow); `src/lib/cakes.ts` re-quotes on the server and creates orders in a transaction with an advisory lock per collection day. Board and customer page poll with `AutoRefresh`.

## Verified (actually run)
- `npx vitest run`: 23 passed (quote 6200+300+300+800, lead = size + most complex decoration, allergens, client price ignored, unknown options, too soon / closed Sun+Mon / past / too far / blackout, inscription validation, capacity 2 -> full -> cancel frees -> refill, 4 simultaneous requests for capacity 2 -> exactly 2, full production workflow, skip rejected, no cancel once in production, quote adjustment only while inquiry).
- Playwright e2e locally: 4 passed (live quote EUR 88.00 and 4 days notice, too-soon and closed-day messages, request saved, baker moves it through all stages on the board with no skipping and no cancel after production, customer page follows; owner adjusts quote to EUR 99.00 and customer sees it, customer cancels; baker blocked from owner pages; EN/NL/FR homepages).
- Playwright e2e against the production URL: 4 passed.
- `npm run build`, `npx tsc --noEmit`, `npx eslint src prisma` clean; `node scripts/check-i18n.mjs` ok.

## Known limitations
- No emails/payments (simulated: the quote is not an invoice). No collection time of day. Polling instead of WebSockets.
- No photo upload for reference images (free-text wishes only). Gallery is drawn illustrations.
- Board has no drag-and-drop (buttons only). Accessibility audit / Lighthouse not run; layouts not screenshot-reviewed.
- Demo and production share one Neon database; `npx prisma db seed` resets it. E2E runs leave `e2e-*@example.com` requests behind.

## Next action
Project 09 (CleanDesk).
