# ClipFlow Supabase setup

Version 1.1 uses Supabase Auth, Postgres, and private Storage. AI generation,
payments, and third-party posting integrations remain simulated in the app.

## 1. Create a project

Create a Supabase project, then copy the project URL, anon key, and service-role
key into a local `.env.local` file. Do not commit `.env.local`.

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

Supabase projects using the newer key names are also supported: use
`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in place of the anon key and
`SUPABASE_SECRET_KEY` in place of the service-role key. The secret key remains
server-only.

The service-role key is server-only. It must never be imported by a Client
Component or placed in a `NEXT_PUBLIC_` variable.

## 2. Configure Google login

In Supabase Dashboard → Authentication → Providers → Google:

1. Create a Google OAuth client.
2. Add the Supabase-provided callback URL to Google's **Authorized redirect URIs**.
3. Add `http://localhost:3000` and `http://127.0.0.1:3000` as authorized origins when using local development.
4. Set the Supabase Site URL to the application URL.
5. Add these Supabase redirect URLs:
   - `http://localhost:3000/auth/callback`
   - `http://127.0.0.1:3000/auth/callback`
6. Request only the minimum identity scope required for sign-in. ClipFlow does
   not request Google Sheets or other API permissions.

For production, add the production site URL and its `/auth/callback` URL in
both Supabase and the Google OAuth client configuration.

## 3. Apply the database and storage migration

Run every file in `supabase/migrations/` in filename order in the Supabase SQL
Editor, or use the Supabase CLI after installing it:

```bash
supabase db push
```

The migrations create all ClipFlow tables, indexes, timestamp triggers, RLS
policies, secure credit functions, least-privilege Data API grants, and these
private Storage buckets:

* `product-assets`
* `storyboard-assets`
* `generated-assets`

The buckets are private. The app stores bucket/path pairs and creates short-
lived signed URLs when images need to be displayed.

`supabase/seed.sql` is intentionally a documentation-only seed placeholder.
Development seed data must be created for the currently authenticated user so
that it cannot accidentally grant access to a production account.

## 4. Run and test the application

```bash
npm install
npm run dev
```

Open `http://localhost:3000` or `http://127.0.0.1:3000`, sign in with Google,
complete onboarding, upload a product image, and create a project.

The app uses the authenticated Supabase session from cookies. It does not put
access tokens or refresh tokens in localStorage. A local demo fallback remains
available only when Supabase environment variables are absent, so the visual
prototype can still be inspected before credentials are added.

## 5. Security notes

* Every application table has Row Level Security enabled.
* Workspace access is checked through membership helpers, not client-supplied user IDs.
* Wallet balances cannot be updated directly by authenticated clients.
* Free-credit reservation functions are authenticated, workspace-scoped, and idempotent; their security-definer implementations are private-schema only.
* Storage paths begin with a workspace UUID and storage policies verify membership.
* The service-role client is server-only and is used only for bootstrap/cleanup work.

To test isolation, create two Google users and verify that a project ID, scene
ID, or storage path from User A cannot be read or changed by User B. Also try
to update `credit_wallets` from the browser; RLS and table grants must reject it.

## Current local setup limitation

This repository does not contain Supabase credentials and the Supabase CLI is
not installed in the current environment. The migration is ready to apply, but
the developer must create the project, configure OAuth, copy credentials into
`.env.local`, and run the migration before real authentication and persistence
can be exercised.
