# CareerDNA — Neon + Cloudflare deployment

CareerDNA is a Next.js 16 job board. This deployment branch moves application data to Neon PostgreSQL, uses Neon Managed Auth for accounts, and prepares the app for Cloudflare Workers through the OpenNext adapter.

## Stack

- Next.js 16 / React 19
- Neon PostgreSQL with `@neondatabase/serverless`
- Neon Managed Auth with `@neon/auth`
- Cloudflare Workers with `@opennextjs/cloudflare`

## Required environment variables

Set these as Cloudflare Workers **Build variables and secrets** and as runtime secrets:

- `DATABASE_URL`: Neon PostgreSQL connection string. Keep it private.
- `NEON_AUTH_BASE_URL`: Auth URL shown in the Neon project.
- `NEON_AUTH_COOKIE_SECRET`: Random secret of at least 32 characters. Keep it private.

The cookie secret must be present during the build as well as at runtime.

## Database setup

1. In Neon SQL Editor, run `database/neon-schema.sql`.
2. Seed the sample job listings from a trusted local terminal after setting `DATABASE_URL`:

   ```bash
   npm install
   npm run db:seed:neon
   ```

   The eight records are demonstration listings with invented employers and salaries. They are marked `is_demo = true`; replace them before making the site public.

## Local development

Requires Node.js 22.19 or later (required by the current Wrangler release).

```bash
npm install
npm run dev
```

Create a local `.env.local` using the three environment variables above. Never commit that file or paste its values into chat.

## Cloudflare Workers

The repository includes `wrangler.jsonc` and `open-next.config.ts`.

```bash
npm install
npx wrangler login
npm run preview
npm run deploy
```

For Git-connected Workers Builds, connect the `neon-cloudflare-deployment` branch and configure the required environment variables/secrets in the Workers build settings. Use `npm run deploy` as the deploy command if using a build pipeline that runs commands directly.

## Administrator access

New signups receive the `user` role. After creating your own account, retrieve its user ID from Neon Auth and promote it in Neon SQL Editor:

```sql
INSERT INTO public.user_roles (user_id, role)
VALUES ('PASTE_YOUR_NEON_AUTH_USER_ID', 'admin')
ON CONFLICT (user_id)
DO UPDATE SET role = 'admin', updated_at = NOW();
```

Do not promote unknown accounts. The role table is separate from Neon Auth's internal tables.

## Important status notes

- This branch is the migration branch. The `main` branch is not changed.
- Password reset uses Neon Auth's server API and the reset token from the emailed link.
- The admin user list is based on rows in `public.user_roles`; it does not enumerate all Neon Auth accounts.
- Build and live deployment must still be verified in your Cloudflare account after secrets are configured.
