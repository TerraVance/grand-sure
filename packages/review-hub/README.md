# review-hub

Sync business reviews from Google (and other sources) into **your own database**, serve them over a small
JSON API, and show them anywhere: a React component, or a `<review-widget>` tag for any website.

It lives in this repo as an npm workspace package, but it knows nothing about this app: no `@/` imports, no
Next.js, and Prisma only inside one adapter file (ESLint enforces this in `eslint.config.mjs`).

```
Provider ──► sync agent ──► ReviewStore (Postgres) ──► service ──► HTTP handlers ──► UI / widget
(Google …)   lock, fetch,     your database              moderation   Request → Response   React / any site
             upsert, prune,                              + replies
             record outcome
```

## Why a sync agent and not "call Google from the page"

- Visitors never wait on Google and never use your API quota: the page reads your database.
- Google's Business Profile API needs a secret OAuth token. Secrets stay on the server.
- A provider outage or quota error never blanks the site: the last good copy keeps being served.
- You can moderate (hide / pin) and reply, which a direct embed cannot.

There is no AI in the loop. "Agent" here means an autonomous, idempotent background worker.

## Entry points

| Import | Runs in | What it is |
| --- | --- | --- |
| `review-hub` | server | service, locations, providers, sync, errors, types |
| `review-hub/http` | server | Web-standard `Request → Response` handlers (works in Next route handlers, Hono, Workers, Bun, Deno; Express needs a thin adapter) |
| `review-hub/prisma` | server | `createPrismaReviewStore(prisma)` |
| `review-hub/testing` | tests | `createMemoryStore()` with the same semantics as the Prisma store |
| `review-hub/client` | browser | `fetchReviewsApi()` + types (no Node imports) |
| `review-hub/react` | browser/server | `<ReviewsView />`, presentational and unstyled by default |
| `review-hub/widget` | browser | the `<review-widget>` custom element (also bundled to `public/reviews-widget.js`) |

## Wiring it into an app (Next.js example, see `src/server/reviews.ts`)

```ts
import { createReviewsService, readLocationsFromEnv } from "review-hub";
import { createReviewsHttp } from "review-hub/http";
import { createPrismaReviewStore } from "review-hub/prisma";

export const reviewsService = createReviewsService({
  store: createPrismaReviewStore(prisma),
  locations: () => readLocationsFromEnv(process.env, { name: "My shop", reviewsUrl: "https://maps.app.goo.gl/…" }),
});

export const reviewsHttp = createReviewsHttp({
  service: reviewsService,
  cronSecret: () => process.env.CRON_SECRET,
  scheduleBackground: (task) => after(task), // next/server; omit to disable lazy refresh
});
```

```ts
// app/api/reviews/route.ts
export const GET = (req: Request) => reviewsHttp.getReviews(req);
export const OPTIONS = (req: Request) => reviewsHttp.optionsReviews(req);
// app/api/reviews/sync/route.ts
export const GET = (req: Request) => reviewsHttp.sync(req);
export const POST = (req: Request) => reviewsHttp.sync(req);
```

Pass `locations` as a function so a bad config shows up as a message in your admin instead of breaking the build.

## Locations (multi-tenant)

A **location** is one business, branch or client. Sync state, reviews, moderation and CORS are all per location.

```jsonc
// REVIEWS_LOCATIONS (one line in the env)
[
  { "id": "main", "name": "Main shop", "provider": "google-business-profile",
    "config": { "clientId": "…", "clientSecret": "…", "refreshToken": "…", "locationName": "accounts/1/locations/2" },
    "reviewsUrl": "https://maps.app.goo.gl/…", "allowedOrigins": ["https://partner.example"] },
  { "id": "branch", "name": "Branch", "provider": "google-places",
    "config": { "apiKey": "…", "placeId": "…" } }
]
```

- `id`: lowercase slug, used as `?location=` and as the database key. The **first** location is the default.
- `allowedOrigins`: `[]` = same-origin only, `["*"]` = any site, otherwise exact origins. Controls CORS for the widget.
- `config` holds secrets and is **never** returned by any endpoint (the admin status omits it; there is a test for this).
- Without `REVIEWS_LOCATIONS`, the simple variables (`GOOGLE_BUSINESS_*` or `GOOGLE_PLACES_API_KEY` + `GOOGLE_PLACE_ID`,
  plus `REVIEWS_ALLOWED_ORIGINS`) create one location with id `default`.

## HTTP API

`GET /api/reviews?location=&limit=6&offset=0` returns:

```jsonc
{
  "location": { "id": "main", "name": "Main shop", "reviewsUrl": "https://…" },
  "stats": { "provider": "google-business-profile", "averageRating": 4.8, "totalReviewCount": 132, "lastSyncedAt": "…" },
  "reviews": [{ "id": "…", "authorName": "Asha", "rating": 5, "text": "…", "publishedAt": "…",
                "reply": { "text": "Thank you!", "repliedAt": "…" } }],
  "page": { "limit": 6, "offset": 0, "total": 41 }
}
```

Pinned first, then newest. Hidden reviews and moderation flags never leave the server.
Errors: `400` bad query, `404` unknown location, `503` temporary failure (`Cache-Control: no-store`).
`GET|POST /api/reviews/sync[?location=]` needs `Authorization: Bearer <cronSecret>`; `503` if no secret is configured.

## Providers

| Provider id | Reviews | Replies | Needs |
| --- | --- | --- | --- |
| `google-business-profile` | all, paginated, with owner replies; prunes deleted ones | yes | approved API access + OAuth refresh token (`business.manage`) |
| `google-places` | the 5 Google considers most relevant; accumulates over syncs | no | API key + Place ID |

Reply semantics: the reply is posted to the provider **first**; only on success is it stored, so the site never shows
a reply that is not live on Google. Replies Google marks `PENDING` or `REJECTED` are not shown.

### Adding another source (Facebook, Trustpilot, a CSV import …)

```ts
import { defineProvider } from "review-hub";

const myProvider = defineProvider<{ token: string }>({
  id: "trustpilot",
  label: "Trustpilot",
  capabilities: { fullHistory: true, reply: false },
  parseConfig: (raw) => { /* validate; throw an Error with a readable message */ return raw as { token: string }; },
  async fetchReviews(config, { fetchImpl, now }) {
    // call the API, then:
    return { provider: "trustpilot", complete: true, averageRating: 4.7, totalReviewCount: 90, reviews: [/* … */] };
  },
});

createReviewsService({ store, locations, providers: [myProvider] });
```

Set `complete: true` only if you returned *every* review; the sync deletes stored reviews that are missing from a
complete, non-empty fetch (and never from a partial or empty one).

## Database

Prisma apps: copy the two models from `prisma/review-hub.prisma` into your schema (this repo already has them in
`prisma/schema.prisma` with a migration). Other databases: implement `ReviewStore` from `src/store.ts`; the
in-memory store in `src/testing/memory-store.ts` is a short reference.

## Show reviews

**React** (`review-hub/react`): `<ReviewsView data={…} />` renders markup with `rh-*` class hooks. Pass `classNames`
(Tailwind, CSS modules …), `labels` (translations), `locale`, `timeZone`. See `src/features/reviews/ReviewsSection.tsx`.

**Any website** (`review-hub/widget`):

```html
<script src="https://YOUR-SITE/reviews-widget.js" async></script>
<review-widget location="main" limit="6" theme="light" heading="What customers say"></review-widget>
```

Attributes: `location`, `limit` (1–50), `api-base` (defaults to the origin the script was loaded from), `theme`
(`light`/`dark`), `heading`, `locale`, `time-zone`. Events: `review-widget:loaded`, `review-widget:error`.
Style it with CSS variables on the element: `--rw-font`, `--rw-text`, `--rw-muted`, `--rw-card-bg`, `--rw-border`,
`--rw-accent`, `--rw-radius`. It renders in a Shadow DOM (host CSS cannot break it), only ever uses `textContent`
(review text cannot inject HTML), and only links to `http(s)` URLs. If the API fails it renders nothing.
The site hosting the API must list the embedding site in that location's `allowedOrigins`.

## Tests

`npx vitest run packages` runs the package tests (no database needed). The Prisma store has an integration test that
only runs when you point it at a database that already has the schema:

```sh
REVIEWS_TEST_DATABASE_URL=postgresql://… npx vitest run prisma.integration
```

It uses random location ids and deletes only its own rows.

## Status and limits

- The package ships TypeScript sources (`exports` point at `.ts`), so consumers must transpile it (Next:
  `transpilePackages: ["review-hub"]`). Publishing to npm would need a build step that emits JS and `.d.ts`.
- Not yet exercised against live Google credentials, and the widget has been tested in jsdom, not in real browsers.
- The public API is CDN-cached (`s-maxage=300`), so hide/pin/reply can take up to about 5 minutes to appear.
