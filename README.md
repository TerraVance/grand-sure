# Grand Sure

Phase 1 marketing site + Phase 2 ops console for Grand Sure solar supply and installation.
Next.js App Router, TypeScript, Prisma, Supabase Postgres (or local Postgres), deployed on Vercel.

## Scripts

- `npm run dev` — local site + `/admin`
- `npm run build` — production build
- `npm test` — unit and component tests
- `npm run lint` and `npm run typecheck`
- `npm run db:migrate` — `prisma migrate dev`
- `npm run db:deploy` — `prisma migrate deploy` (CI/production)
- `npm run db:seed` — seed owner login + Main godown only (no demo items)
- `npm run db:clear` — wipe items, customers, stock, jobs, invoices (keeps users)
- `npm run db:studio` — Prisma Studio
- `npm run build:widget` — rebuild `public/reviews-widget.js` (runs automatically before `dev` and `build`)

## Environment

Copy `.env.example` to `.env.local`.

### Phase 1

- `NEXT_PUBLIC_SITE_URL` — canonical URL for metadata, sitemap, robots
- `RESEND_API_KEY` and `QUOTE_TO_EMAIL` — quote notifications
- `QUOTE_FROM_EMAIL` — verified Resend sender
- `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` — optional rate limit
- Reviews (homepage, admin, widget) — see [Reviews](#reviews-google-and-more) below

### Phase 2 (ops)

- `DATABASE_URL` — Supabase **Transaction** pooler (`6543` + `?pgbouncer=true`)
- `DIRECT_URL` — Supabase **Session** pooler (`5432`) for migrations
- `AUTH_SECRET` — Auth.js secret (`openssl rand -base64 32`)
- `AUTH_URL` — e.g. `http://localhost:3003` or `https://grandsureelectricals.in`
- `ADMIN_EMAIL` / `ADMIN_PASSWORD` — seed owner for `npm run db:seed`
- `SELLER_PAN` / `SELLER_GSTIN` / `SELLER_BANK_*` — optional one-time seed into Admin **Settings** (runtime source of truth is the DB)

See [`supabase/README.md`](supabase/README.md) and the Supabase Connect dialog for exact pooler strings.

Marketing contact lives in `src/content/business.ts`. Tax-invoice seller identity is edited at `/admin/settings` (`OrgSettings`).

## Reviews (Google and more)

The homepage reviews section, the `/admin/reviews` page and an embeddable widget are all powered by
[`packages/review-hub`](packages/review-hub/README.md), a self-contained backend package kept in this repo
(its README covers the architecture, adding providers or locations, and reusing it in other projects).
The browser only ever talks to our own API, never to Google.

```
Provider (Google Business Profile API, Google Places API, ...)
    │  sync agent: lock → fetch → upsert → prune → record outcome
    ▼
Postgres (ExternalReview, ExternalReviewSyncState)
    │
    ▼
GET /api/reviews?location=&limit=6&offset=0 ─► homepage section, <review-widget> on any site
```

**Endpoints**

- `GET /api/reviews?location=&limit=6&offset=0` — public, read-only, served from the database
  (`limit` 1–50, default 6; `location` defaults to the first configured one). Returns
  `{ location, stats, reviews, page }`: pinned first, then newest; hidden reviews never appear; owner
  replies are included. CDN-cacheable (`s-maxage=300`). If stored data is older than 1 hour a refresh is
  scheduled after the response, so visitors never wait on the provider.
- `GET|POST /api/reviews/sync[?location=]` — runs the sync now. Requires `Authorization: Bearer $CRON_SECRET`.
  200 on success, 502 if a provider failed, 401/503 if unauthorised/unconfigured.

**Sync behaviour**

- Triggered by Vercel Cron (`vercel.json`, daily; Hobby plans only allow daily), lazily by `GET /api/reviews`
  when the data is stale, and on demand from **Admin → Reviews → Sync now**.
- One sync per location at a time (DB lock, auto-expires after 2 min). After any attempt there is no
  auto-retry for 10 min, so a provider outage is not hit on every request.
- Business Profile reads every page and, on a complete list, removes reviews deleted on Google. Places
  returns at most 5 reviews, so it only adds/updates (reviews accumulate over syncs).
- A failed sync keeps the stored reviews and records `lastError` (visible in the admin).
- Hide / pin choices are ours and survive every sync. Owner replies come from the provider.
- Only reviews with written text are stored; the provider's average and total count (which include
  rating-only reviews) are stored separately.

**Setup**

1. Run `npm run db:deploy`. It creates `ExternalReview` / `ExternalReviewSyncState`; if you had already applied the
   earlier `GoogleReview` migration, the new migration renames those tables and keeps your rows.
2. Set a provider in `.env.local` / Vercel (see `.env.example`): `GOOGLE_PLACES_API_KEY` + `GOOGLE_PLACE_ID`, or the
   four `GOOGLE_BUSINESS_*` vars (preferred: every review plus replies; needs Google's API approval). For several
   locations or other providers use `REVIEWS_LOCATIONS` instead.
3. Set `CRON_SECRET`.
4. Populate once from **Admin → Reviews → Sync now**, or
   `curl -H "Authorization: Bearer $CRON_SECRET" https://<site>/api/reviews/sync`.
   Self-hosting without Vercel Cron? Call that URL from any scheduler.

With nothing configured or synced, the API returns an empty list and the homepage section stays hidden.

**Use on another website**

```html
<script src="https://<this-site>/reviews-widget.js" async></script>
<review-widget location="default" limit="6"></review-widget>
```

That site's address must be allowed: set `REVIEWS_ALLOWED_ORIGINS=https://their-site.com` (comma separated, or `*`).
`public/reviews-widget.js` is generated by `npm run build:widget` and is not committed.

## Admin ops (`/admin`)

Sign in with the seeded owner. Console starts empty — add your real data:

1. **Settings** (OWNER) — permanent company/tax + bank/terms for every PDF
2. **Items** — catalog (name, HSN, GST %, sell price → invoice lines)
3. **Customers** — buyers (and suppliers / website leads)
4. **Stock in** — supplier arrivals → godown qty up
5. **Jobs** — kit → issue material → stock out
6. **Invoices** — create from job → issue → PDF → payments
7. **Reviews** (OWNER) — sync status, hide / pin reviews, reply to Google reviews, widget embed code

Default seed login (change in production): `owner@grandsure.local` / value of `ADMIN_PASSWORD`.

## Deploy

1. Create Supabase project, `prisma` DB role, set `DATABASE_URL` + `DIRECT_URL` on Vercel.
2. Set `AUTH_SECRET`, `AUTH_URL`, Phase 1 email vars.
3. Release step: `npm run db:deploy` then `npm run db:seed` (once).
4. Domain steps for `grandsureelectricals.in` unchanged from Phase 1.

Website quotes still email via Resend; they also upsert **Customer** + **Lead** when the database is reachable (`src/server/quotes.ts`).
