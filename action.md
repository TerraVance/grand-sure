# Grand Sure — Actions & Commands

Everything you need to run, wire the database, use `/admin`, and deploy. Copy-paste ready.

---

## 1. One-time project setup

```bash
# From repo root
cd /Users/varadadhav/TerraVance/Chikhali/GrandSure

# Install dependencies (also runs prisma generate via postinstall)
npm install

# Env file
cp .env.example .env.local
```

Generate Auth.js secret and put it in `.env.local` as `AUTH_SECRET`:

```bash
openssl rand -base64 32
```

Fill at least:

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Prisma runtime DB (pooler or local) |
| `DIRECT_URL` | Prisma migrations |
| `AUTH_SECRET` | Admin login sessions |
| `AUTH_URL` | `http://localhost:3003` locally |
| `ADMIN_EMAIL` | Seed owner email |
| `ADMIN_PASSWORD` | Seed owner password |
| `NEXT_PUBLIC_SITE_URL` | Site URL |
| `RESEND_API_KEY` / `QUOTE_TO_EMAIL` / `QUOTE_FROM_EMAIL` | Quote emails (optional in dev) |

Also copy into `.env` if Prisma CLI should pick the same URLs (Prisma loads `.env` by default):

```bash
cp .env.local .env
```

---

## 2. Local Postgres (dev without Supabase cloud)

```bash
# Start Homebrew Postgres 15
brew services start postgresql@15

# Check it is up
/opt/homebrew/opt/postgresql@15/bin/pg_isready

# Create DB once (use your macOS username if needed)
/opt/homebrew/opt/postgresql@15/bin/createdb grandsure

# Optional: open SQL shell
/opt/homebrew/opt/postgresql@15/bin/psql -d grandsure
```

Set in `.env` / `.env.local` (replace `USER` with `whoami`):

```bash
whoami
```

```dotenv
DATABASE_URL="postgresql://USER@127.0.0.1:5432/grandsure?schema=public"
DIRECT_URL="postgresql://USER@127.0.0.1:5432/grandsure?schema=public"
```

Stop local Postgres later:

```bash
brew services stop postgresql@15
```

---

## 3. Supabase cloud (production / real DB)

Dashboard steps (no CLI required):

1. Go to [https://supabase.com/dashboard](https://supabase.com/dashboard) → **New project**
2. Name: `grandsure` · Plan: **Free** · Region: **Mumbai (`ap-south-1`)** if available
3. Save the database password
4. Open **SQL Editor** → **New query** → run (replace password):

```sql
create user "prisma" with password 'REPLACE_WITH_STRONG_PASSWORD' bypassrls createdb;

grant "prisma" to "postgres";

grant usage on schema public to prisma;
grant create on schema public to prisma;
grant all on all tables in schema public to prisma;
grant all on all routines in schema public to prisma;
grant all on all sequences in schema public to prisma;
alter default privileges for role postgres in schema public grant all on tables to prisma;
alter default privileges for role postgres in schema public grant all on routines to prisma;
alter default privileges for role postgres in schema public grant all on sequences to prisma;
```

5. Click **Connect** (top of project)
6. Prefer **ORM → Prisma**, or copy manually:
   - **Transaction pooler** port `6543` → `DATABASE_URL` (append `?pgbouncer=true`)
   - **Session pooler** port `5432` → `DIRECT_URL`
7. Username on pooler is usually `prisma.<PROJECT_REF>`
8. Percent-encode special characters in the password
9. Paste both URLs into `.env.local` and Vercel env

Then from the machine:

```bash
npx prisma migrate deploy
npx prisma db seed
# or
npm run db:deploy
npm run db:seed
```

More notes: [`supabase/README.md`](supabase/README.md)

---

## 4. Database commands (Prisma)

```bash
# Create / apply migrations while developing (writes migration files)
npm run db:migrate
# same as: npx prisma migrate dev

# Apply existing migrations (CI / production / Supabase)
npm run db:deploy
# same as: npx prisma migrate deploy

# Seed owner, Main godown, SKUs, 5kW BOM template
npm run db:seed
# same as: npx prisma db seed

# Regenerate Prisma Client after schema changes
npx prisma generate

# Validate schema
npx prisma validate

# Pull remote schema (rarely needed)
npx prisma db pull

# Browse data in UI
npm run db:studio
# same as: npx prisma studio

# Named migration example
npx prisma migrate dev --name describe_your_change
```

Ops smoke script (GRN → job issue → invoice) against the configured DB:

```bash
npx tsx scripts/smoke-ops.ts
```

---

## 5. App run / quality commands

```bash
# Dev server (marketing + /admin) — http://localhost:3003
npm run dev

# Production build (runs prisma generate first)
npm run build

# Start production server on port 3003
npm run start

# Lint
npm run lint

# Typecheck
npm run typecheck

# Unit / component tests
npm test
# same as: npx vitest run

# Watch tests
npx vitest
```

---

## 6. Admin login

```text
URL:   http://localhost:3003/admin/login
Email: value of ADMIN_EMAIL   (seed default: owner@grandsure.local)
Pass:  value of ADMIN_PASSWORD
```

After login you land on `/admin` (Today).

Logout: top bar **Logout**.

---

## 7. Admin UI actions (daily ops)

Do these in the browser after login.

### Today — `/admin`

| Action | How |
|---|---|
| See low stock / arrivals / open jobs / unpaid | Scroll Today panels |
| Log arrival | Click **Log arrival** |
| Email low-stock alert | Click **Email low stock** (OWNER; uses Resend if configured, else logs) |

### Arrived (GRN) — `/admin/receive`

| Action | How |
|---|---|
| List receipts | Open **Arrived** |
| New receipt | **Log arrival** → `/admin/receive/new` |
| Pick supplier | Dropdown (or add in side form) |
| Add SKU lines | Typeahead search → set qty / rate |
| Confirm into godown | **Confirm arrival** (creates GRN + stock IN) |
| Quick supplier | Side form **Save supplier** |

### Stock — `/admin/stock`

| Action | How |
|---|---|
| Filter | Chips: All / Low / Panels / Inverters / Batteries |
| Set opening qty | OWNER form: select SKU → qty → **Save** |
| CSV import | OWNER: paste `code,qty` lines → **Import opening stock** |

CSV example:

```text
mono-perc-550,40
hybrid-inverter-5,2
lifepo4-5,2
roof-rail-kit,20
protection-kit,10
```

### Jobs — `/admin/jobs`

| Action | How |
|---|---|
| Quick customer | Right form → **Save customer** |
| New job | Customer + BOM template (+ site / kW) → **Create job** |
| Open job | Click job number → `/admin/jobs/[id]` |
| Issue material | Tick lines → **Issue selected** (stock OUT) |
| Create invoice | After issue → **Create invoice from job** |

### Bills — `/admin/invoices`

| Action | How |
|---|---|
| List invoices | Open **Bills** |
| Open invoice | Click number |
| Issue draft | **Issue invoice** |
| PDF / print | **PDF** (opens print-friendly page) |
| Record payment | Amount + method → **Mark paid** |
| Void | OWNER only → **Void** |

### SKUs — `/admin/skus`

| Action | How |
|---|---|
| Browse catalog | View seeded / managed SKUs |

### People — `/admin/people`

| Action | How |
|---|---|
| Add customer / supplier | Forms at top |
| View website leads | **Website leads** table (from quote form) |

---

## 8. Marketing site actions

```bash
npm run dev
```

| Action | URL / how |
|---|---|
| Home | `/` |
| About | `/about` |
| Contact / quote | `/contact` or home contact section |
| Local SEO page | `/solar-installation-chikhli` |
| Submit quote | Form → `POST /api/quote` (email + DB lead if DB up) |

---

## 9. Git commands (when you are ready to save work)

```bash
git status
git diff
git add -A
git commit -m "$(cat <<'EOF'
Add Phase 2 ops console with Prisma godown and invoices.

EOF
)"
git status
```

Push only when you intend to:

```bash
git push -u origin HEAD
```

---

## 10. Vercel / production deploy actions

1. Import repo in Vercel
2. Set env vars (Production + Preview):

```text
DATABASE_URL
DIRECT_URL
AUTH_SECRET
AUTH_URL=https://grandsureelectricals.in
NEXT_PUBLIC_SITE_URL=https://grandsureelectricals.in
ADMIN_EMAIL
ADMIN_PASSWORD
RESEND_API_KEY
QUOTE_TO_EMAIL
QUOTE_FROM_EMAIL
```

3. After first deploy (or in a one-off shell / CI):

```bash
npm run db:deploy
npm run db:seed
```

4. Domains: add `grandsureelectricals.in` + `www` in Vercel → point DNS at registrar  
5. Confirm site + `/admin/login`  
6. Optional: Search Console sitemap `https://grandsureelectricals.in/sitemap.xml`

---

## 11. Useful URLs (local)

| Page | URL |
|---|---|
| Marketing home | http://localhost:3003/ |
| Admin login | http://localhost:3003/admin/login |
| Today | http://localhost:3003/admin |
| Arrived | http://localhost:3003/admin/receive |
| Log arrival | http://localhost:3003/admin/receive/new |
| Stock | http://localhost:3003/admin/stock |
| Jobs | http://localhost:3003/admin/jobs |
| Bills | http://localhost:3003/admin/invoices |
| SKUs | http://localhost:3003/admin/skus |
| People | http://localhost:3003/admin/people |
| Prisma Studio | runs on the port printed by `npm run db:studio` |

Dev and production start both use port **3003**:

```bash
npm run build && npm run start
# http://localhost:3003
```

---

## 12. Typical day — shortest path

```bash
# Terminal
brew services start postgresql@15   # or use Supabase URLs
npm run dev
```

In browser:

1. `/admin/login` → sign in  
2. **Arrived** → Log arrival → Confirm  
3. **Jobs** → create from **5kW residential** → Issue selected  
4. **Create invoice from job** → Issue → PDF → Mark paid  

---

## 13. Troubleshooting commands

```bash
# Is Postgres accepting connections?
/opt/homebrew/opt/postgresql@15/bin/pg_isready

# Can Prisma see the DB?
npx prisma validate
npx prisma migrate status

# Reset local DB schema (DESTRUCTIVE — local only)
# npx prisma migrate reset

# Regenerate client if imports fail
npx prisma generate

# Clear Next cache if weird build errors
rm -rf .next && npm run dev
```

Auth / seed issues: re-run seed after changing `ADMIN_PASSWORD`:

```bash
npm run db:seed
```
