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
2. For production, do not run the demo seed. Jobs marked `is_demo = true` are excluded from public listings and applications but remain visible to admins. In Admin → Jobs, review and remove any existing samples if their records are no longer needed. Deleting a job also deletes its saved-job and application records.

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

For Git-connected Workers Builds, deploy the production branch using `npm run deploy` on the existing `rafaassociates` Worker. The production origin is [rafaassociates.getcareer.workers.dev](https://rafaassociates.getcareer.workers.dev). Check Worker → Settings → Domains & Routes before changing the Worker name or auth origin.

## Google sign-in

1. In [Neon Console](https://console.neon.tech), open production branch → Auth. Add `https://rafaassociates.getcareer.workers.dev` to **Trusted Domains**.
2. Enable Google under the Auth social providers. For production, create a Web application OAuth client in [Google Cloud](https://console.cloud.google.com/auth/clients). Add the exact **`NEON_AUTH_BASE_URL` + `/callback/google`** as Google's authorized redirect URI (no duplicate slash). Do not enter the database connection string or the site's callback path there.
3. Set the Google Client ID and Secret in Neon's Google provider settings. Publish the OAuth consent screen for public access, or add test users while in Testing.
4. Use **Continue with Google** on the deployed login page and check that the signed-in account can save a job. If the domain changes, add the new site origin in Neon before switching traffic.

## Administrator access

New signups receive the `user` role. To promote an existing account, open [promote-admin.sql](database/promote-admin.sql), replace the email with the exact registered email, and run it in Neon SQL Editor on the production branch and database used by the Worker. It resolves the real Neon Auth user ID and grants the role in `public.user_roles` only when exactly one identity matches.

Check that the result is **Admin access granted**, and that the returned user ID matches the ID on the admin access screen. If the account is not found, check the branch and registered address before retrying. Do not promote unknown accounts. A role record is not an account and does not set a password.

Sign in and open the [production admin dashboard](https://rafaassociates.getcareer.workers.dev/admin). Signed-in admins also see **Admin dashboard** in the account menu. The server checks the role before rendering the admin layout; admin APIs continue to check the role separately.

**Remove demo admins:** First promote your own account and confirm that it can open `/admin` in a separate browser session. In Neon Auth → Users, match each demo email to its exact user ID. In Admin → Accounts, remove admin access for those IDs. Then delete only those confirmed demo identities in Neon Auth → Users. The app's Accounts screen manages roles, not login identities. Do not delete your own account or the last working admin.

## Grant local deployment access

- **Cloudflare:** In your own terminal, run `npx wrangler login`, approve access in your browser, then run `npx wrangler whoami`. No password or token needs to be shared in chat.
- **Neon:** Copy `.env.example` to the ignored `.env.local` and fill in the branch's database URL and Neon Auth settings on your machine. This lets local tools connect to the database; it does not grant access to the Neon Auth dashboard. Configure providers and remove login identities from the dashboard, or use separate authorized Neon project access. Keep production credentials out of Git and chat.


NEON AND CLOUDFARE USED RAFA LOGIN WITH 2 ADMINISTRATORS CAN ACCESS THE ADMIN PANEL CASE SENSITIVE PASSWORD INSTRUCTIONS ARE ALSO USED FOR NEW ACCOUNTS 
