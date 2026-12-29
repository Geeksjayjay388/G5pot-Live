-- G5POT LIVE — Supabase schema. Run in the Supabase SQL editor.
-- Idempotent: safe to re-run. RLS enabled on every table.
-- Public (anon/publishable key) can only READ episodes/events/active
-- products/chat_messages. All writes (rsvps, messages, chat) go through
-- Next.js API routes using the service-role key server-side, after
-- validation + rate limiting + moderation. No anon write policies.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role text not null default 'fan' check (role in ('fan', 'admin')),
  created_at timestamptz not null default now()
);

create table if not exists public.episodes (
  id text primary key, -- YouTube video id
  title text not null,
  published_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.episodes add column if not exists thumbnail text;
alter table public.episodes add column if not exists url text;

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  starts_at timestamptz,
  venue text,
  status text not null default 'upcoming' check (status in ('upcoming', 'past')),
  created_at timestamptz not null default now()
);

create table if not exists public.rsvps (
  id uuid primary key default gen_random_uuid(),
  event_id text not null,
  name text not null check (char_length(name) <= 100),
  email text not null check (char_length(email) <= 254),
  created_at timestamptz not null default now()
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) <= 100),
  email text not null check (char_length(email) <= 254),
  type text not null check (type in ('Booking', 'Sponsorship', 'Other')),
  message text not null check (char_length(message) <= 2000),
  created_at timestamptz not null default now()
);

create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) <= 40),
  text text not null check (char_length(text) <= 280),
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  price_kes integer not null check (price_kes >= 0), -- server is price authority
  sizes text[] not null default '{}',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id),
  total_kes integer not null check (total_kes >= 0),
  status text not null default 'pending' check (status in ('pending', 'paid', 'failed', 'refunded')),
  aggregator_ref text unique, -- idempotency: duplicate callbacks ignored
  created_at timestamptz not null default now()
);

create table if not exists public.entitlements (
  user_id uuid not null references auth.users (id) on delete cascade,
  content_id text not null,
  granted_at timestamptz not null default now(),
  primary key (user_id, content_id)
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor uuid,
  action text not null,
  detail jsonb not null default '{}',
  created_at timestamptz not null default now()
);

create index if not exists episodes_published_at_idx on public.episodes (published_at desc);
create index if not exists events_starts_at_idx on public.events (starts_at);
create index if not exists chat_messages_created_at_idx on public.chat_messages (created_at desc);
create index if not exists rsvps_event_id_idx on public.rsvps (event_id);

alter table public.profiles enable row level security;
alter table public.episodes enable row level security;
alter table public.events enable row level security;
alter table public.rsvps enable row level security;
alter table public.messages enable row level security;
alter table public.chat_messages enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.entitlements enable row level security;
alter table public.audit_logs enable row level security;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- Public reads
drop policy if exists "episodes public read" on public.episodes;
create policy "episodes public read" on public.episodes for select using (true);
drop policy if exists "events public read" on public.events;
create policy "events public read" on public.events for select using (true);
drop policy if exists "products public read" on public.products;
create policy "products public read" on public.products for select using (active);
drop policy if exists "chat public read" on public.chat_messages;
create policy "chat public read" on public.chat_messages for select using (true);

-- Writes go through server routes (service role) with validation + rate limits.
-- No anon insert policies: rsvps/messages/chat inserts are server-only.

-- Owner/admin
drop policy if exists "profiles self read" on public.profiles;
create policy "profiles self read" on public.profiles for select using (id = auth.uid() or public.is_admin());
drop policy if exists "orders owner read" on public.orders;
create policy "orders owner read" on public.orders for select using (user_id = auth.uid() or public.is_admin());
drop policy if exists "entitlements owner read" on public.entitlements;
create policy "entitlements owner read" on public.entitlements for select using (user_id = auth.uid() or public.is_admin());
drop policy if exists "rsvps admin read" on public.rsvps;
create policy "rsvps admin read" on public.rsvps for select using (public.is_admin());
drop policy if exists "messages admin read" on public.messages;
create policy "messages admin read" on public.messages for select using (public.is_admin());
drop policy if exists "audit admin read" on public.audit_logs;
create policy "audit admin read" on public.audit_logs for select using (public.is_admin());
drop policy if exists "episodes admin write" on public.episodes;
create policy "episodes admin write" on public.episodes for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists "events admin write" on public.events;
create policy "events admin write" on public.events for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists "products admin write" on public.products;
create policy "products admin write" on public.products for all using (public.is_admin()) with check (public.is_admin());

-- Admin auth (email magic link): profile row per auth user.
alter table public.profiles add column if not exists email text;
create unique index if not exists profiles_email_idx on public.profiles (lower(email));

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, role)
  values (new.id, new.email, 'fan')
  on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Backfill profiles for users who signed up before this trigger existed.
insert into public.profiles (id, email, role)
select id, email, 'fan' from auth.users
on conflict (id) do update set email = excluded.email;

-- Admin moderation / inbox policies (dashboard also verifies server-side
-- and uses service role only after that check).
drop policy if exists "chat admin delete" on public.chat_messages;
create policy "chat admin delete" on public.chat_messages for delete using (public.is_admin());
drop policy if exists "messages admin delete" on public.messages;
create policy "messages admin delete" on public.messages for delete using (public.is_admin());
drop policy if exists "rsvps admin delete" on public.rsvps;
create policy "rsvps admin delete" on public.rsvps for delete using (public.is_admin());
drop policy if exists "profiles admin update" on public.profiles;
create policy "profiles admin update" on public.profiles for update
  using (public.is_admin()) with check (public.is_admin());

-- To make someone admin without ADMIN_EMAILS env (after they sign in once):
--   update public.profiles set role = 'admin' where lower(email) = 'you@example.com';
