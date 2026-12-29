# G5POT LIVE

Media brand website for the G5POT LIVE podcast — shows, events, paid content, merch and live radio.

**Concept: THE BROADCAST** — the whole site is a live studio you tune into.
- Intro: black and white. The G appears alone at full size and stays put, then "5POT LIVE" slides out from behind it until the long G5POT LIVE lockup forms.
- Pages change like switching channels (01–07).
- Episodes like tapes on a shelf, events like tickets.
- Persistent player with a live waveform follows you everywhere.
- Mobile: bottom thumb tab bar, swipe to zap channels, haptics, safe-area player dock. Desktop: wide studio layout with top channel nav.

YouTube: [@hhthepriest](https://youtube.com/@hhthepriest) — latest episodes import automatically.

## Stack plan
- Next.js + Supabase (Postgres, auth, RLS, storage) on Vercel, Cloudflare DNS/WAF
- Payments: aggregator (Paystack / Flutterwave / IntaSend / Pesapal) for M-Pesa + card — no direct Daraja initially
- Exclusive video: Cloudflare Stream / Mux signed URLs
- Live radio: AzuraCast/Icecast VPS + moderated chat

See [docs/ROADMAP.md](docs/ROADMAP.md) and [docs/SECURITY.md](docs/SECURITY.md).

## Develop
```bash
npm install
cp .env.example .env.local   # fill Supabase keys; never commit secrets
npm run dev                  # http://localhost:3000
npm run typecheck
npm run build
```
Deploy: Vercel + Cloudflare DNS. See docs/ROADMAP.md, docs/SECURITY.md.

## Supabase setup

Config is **env vars only** — never hardcode the project URL or keys, never
commit `.env.local` (it is gitignored).

1. Create a project at [supabase.com](https://supabase.com).
2. In the Supabase dashboard: **SQL Editor → New query**, paste all of
   [`supabase/schema.sql`](supabase/schema.sql), and run it. It is idempotent
   (safe to re-run) and enables **Row Level Security on every table**:
   - Public/publishable key: read-only on `episodes`, `events`, active
     `products`, and `chat_messages`. No anon writes.
   - `rsvps`, `messages`, and chat inserts happen only in the Next.js API
     routes (`/api/rsvp`, `/api/booking`, `/api/chat`) using the service-role
     key server-side, after validation, rate limiting, and chat moderation.
   - Admin writes require a `profiles` row with `role = 'admin'`.
3. Copy env vars (dashboard: **Project Settings → API**):
   ```bash
   cp .env.example .env.local
   ```
   ```dotenv
   NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable/anon key>
   SUPABASE_SERVICE_ROLE_KEY=<service-role key — server only, never NEXT_PUBLIC_>
   ```
   The publishable key is browser-visible by design; RLS is what protects
   the data. The service-role key bypasses RLS — keep it server-only, never
   in client code, chat, or git.
4. On Vercel: **Project → Settings → Environment Variables** — add the same
   three vars (Production + Preview), then redeploy.
5. Verify: `GET /api/health` returns
   `{"ok":true,"supabase":{"configured":true,"serverConfigured":true,"reachable":true}}`
   (booleans only, no secrets).

Without Supabase configured the site still runs: episodes fall back to the
YouTube import, events/products to marked placeholders, and the API routes
respond with `persisted: false` instead of saving.

## Admin dashboard (email sign-in only)

Admin is **not** a public directory path — there is no nav link to it.
Sign-in is by **email magic link** (Supabase Auth), and only allowlisted
admin emails get in. Everyone else is bounced back to the login page,
and every dashboard action re-verifies the admin session server-side
before the service-role key is used.

Setup:

1. Run [`supabase/schema.sql`](supabase/schema.sql) in the SQL editor
   (idempotent; adds `profiles.email`, the new-user trigger, RLS policies).
2. Supabase dashboard → **Authentication → Providers → Email**: enable
   Email. Magic links are on by default with the email provider.
3. **Authentication → URL Configuration**:
   - Site URL: your production URL (e.g. `https://<your-domain>`)
   - Redirect URLs: `http://localhost:3000/auth/callback` and
     `https://<your-domain>/auth/callback`
     (add Vercel preview URLs too if you test admin there).
4. Env vars (`.env.local` locally, Vercel → Settings → Environment
   Variables in prod — redeploy after changing):
   ```dotenv
   NEXT_PUBLIC_SITE_URL=https://<your-domain>
   NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable/anon key>
   SUPABASE_SERVICE_ROLE_KEY=<service-role key — server only>
   ADMIN_EMAILS=you@example.com,teammate@example.com
   ```
   `ADMIN_EMAILS` is the comma-separated admin allowlist, server-only —
   never prefix it with `NEXT_PUBLIC_`. Alternatively, after someone
   signs in once, promote them in SQL:
   `update public.profiles set role='admin' where lower(email)='you@example.com';`
   (or from the dashboard's Admins section).
5. Go to `/admin/login`, enter an allowlisted email, click the link in
   your inbox → you land on the dashboard: overview counts, episodes /
   events / products CRUD, booking inbox, RSVPs, chat moderation.
   Sign out from the dashboard header.

Notes: magic-link requests for non-allowlisted emails get the same
"check your inbox" response but no email is sent, so the form can't be
used to probe who the admins are. Once your admins exist you can also
disable new sign-ups in Supabase Auth settings for extra hardening.
Without Supabase env vars, `/admin` redirects to a setup screen and the
public site keeps running on its fallbacks.
