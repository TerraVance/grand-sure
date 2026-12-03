# Supabase for Grand Sure

This app uses **Supabase Postgres** as the database and **Prisma** for queries/migrations.
It does **not** use the Supabase JS Data API for ops tables.

## Cloud project checklist

1. Create project `grandsure` (region Mumbai `ap-south-1` if available).
2. Save the database password.
3. In **SQL Editor**, create the `prisma` role (see plan / [Prisma guide](https://supabase.com/docs/guides/database/prisma)).
4. **Connect** → copy Transaction pooler (`6543`) → `DATABASE_URL` with `?pgbouncer=true`.
5. Copy Session pooler (`5432`) → `DIRECT_URL`.
6. Put both in `.env.local` and Vercel env.
7. Run:

```bash
npx prisma migrate deploy
npx prisma db seed
```

Local development can use Homebrew Postgres (`brew services start postgresql@15`) with the same schema; swap URLs to Supabase before production deploy.
