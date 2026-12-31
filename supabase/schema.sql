-- G5POT LIVE — Supabase schema (idempotent). Safe to re-run in SQL editor or CI.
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

-- Automatically provision a 'fan' profile row when a new auth user signs up.
-- Admin role must always be promoted intentionally in SQL / owner console.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, role, email, full_name)
  values (
    new.id,
    'fan',
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', '')
  )
  on conflict (id) do update
    set email = excluded.email,
        full_name = case when excluded.full_name <> '' then excluded.full_name else public.profiles.full_name end;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Public reads (idempotent)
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

-- Owner/admin (idempotent)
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

drop policy if exists "rsvps admin delete" on public.rsvps;
create policy "rsvps admin delete" on public.rsvps for delete using (public.is_admin());

drop policy if exists "messages admin delete" on public.messages;
create policy "messages admin delete" on public.messages for delete using (public.is_admin());

-- Table & function privileges required by PostgREST / Supabase Data API.
-- Row Level Security policies above still strictly enforce who can read or write each row.
grant usage on schema public to anon, authenticated;

grant select on public.episodes, public.events, public.products, public.chat_messages to anon;

grant select on
  public.profiles,
  public.episodes,
  public.events,
  public.products,
  public.chat_messages,
  public.rsvps,
  public.messages,
  public.orders,
  public.entitlements,
  public.audit_logs
to authenticated;

grant insert, update, delete on public.episodes, public.events, public.products to authenticated;
grant delete on public.rsvps, public.messages to authenticated;

grant execute on function public.is_admin() to anon, authenticated;

-- Allow hiding/deleting YouTube RSS episodes from the public site via Admin.
alter table public.episodes add column if not exists hidden boolean not null default false;

-- Public submission policies (write-only; reads remain strictly admin-only or public chat).
-- Inputs are also validated and rate-limited by Next.js API routes (/api/rsvp, /api/booking, /api/chat).
drop policy if exists "rsvps public insert" on public.rsvps;
create policy "rsvps public insert" on public.rsvps
  for insert to anon, authenticated
  with check (char_length(trim(name)) between 1 and 100 and char_length(trim(email)) between 3 and 254 and char_length(trim(event_id)) between 1 and 100);

drop policy if exists "messages public insert" on public.messages;
create policy "messages public insert" on public.messages
  for insert to anon, authenticated
  with check (char_length(trim(name)) between 1 and 100 and char_length(trim(email)) between 3 and 254 and char_length(trim(message)) between 1 and 2000 and type in ('Booking', 'Sponsorship', 'Other'));

drop policy if exists "chat public insert" on public.chat_messages;
create policy "chat public insert" on public.chat_messages
  for insert to anon, authenticated
  with check (char_length(trim(name)) between 1 and 40 and char_length(trim(text)) between 1 and 280);

grant insert on public.rsvps, public.messages, public.chat_messages to anon, authenticated;

-- Custom imagery and product descriptions for merch, events, and studio gallery pictures
alter table public.products add column if not exists image_url text;
alter table public.products add column if not exists description text not null default '';
alter table public.events add column if not exists image_url text;

create table if not exists public.gallery_photos (
  id uuid primary key default gen_random_uuid(),
  title text not null default '' check (char_length(title) <= 140),
  caption text not null default '' check (char_length(caption) <= 500),
  category text not null default 'Studio' check (category in ('Studio', 'Live Session', 'Merch', 'Behind the Scenes')),
  image_url text not null,
  created_at timestamptz not null default now()
);

alter table public.gallery_photos enable row level security;

drop policy if exists "gallery public read" on public.gallery_photos;
create policy "gallery public read" on public.gallery_photos for select using (true);

drop policy if exists "gallery admin write" on public.gallery_photos;
create policy "gallery admin write" on public.gallery_photos for all using (public.is_admin()) with check (public.is_admin());

grant select on public.gallery_photos to anon, authenticated;
grant insert, update, delete on public.gallery_photos to authenticated;

-- Public media bucket for Admin image uploads (g5pot-media)
insert into storage.buckets (id, name, public)
values ('g5pot-media', 'g5pot-media', true)
on conflict (id) do update set public = true;

drop policy if exists "g5pot media public read" on storage.objects;
create policy "g5pot media public read" on storage.objects
  for select using (bucket_id = 'g5pot-media');

drop policy if exists "g5pot media admin insert" on storage.objects;
create policy "g5pot media admin insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'g5pot-media' and public.is_admin());

drop policy if exists "g5pot media admin update" on storage.objects;
create policy "g5pot media admin update" on storage.objects
  for update to authenticated
  using (bucket_id = 'g5pot-media' and public.is_admin());

drop policy if exists "g5pot media admin delete" on storage.objects;
create policy "g5pot media admin delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'g5pot-media' and public.is_admin());

-- User accounts & Pay-on-Delivery eligibility
alter table public.profiles add column if not exists email text;
alter table public.profiles add column if not exists full_name text default '';
alter table public.profiles add column if not exists allow_pay_on_delivery boolean not null default false;

drop policy if exists "profiles admin update" on public.profiles;
create policy "profiles admin update" on public.profiles
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "orders user insert" on public.orders;
create policy "orders user insert" on public.orders
  for insert to authenticated
  with check (user_id = auth.uid());

grant update on public.profiles to authenticated;
grant insert on public.orders to authenticated;

-- Admin invitations / email-based admin promotion managed from the Admin Panel
create table if not exists public.admin_emails (
  email text primary key,
  note text not null default '' check (char_length(note) <= 160),
  added_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.admin_emails enable row level security;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public, auth as $$
  select exists (
    select 1 from public.profiles where id = auth.uid() and role = 'admin'
  )
  or exists (
    select 1
    from public.admin_emails ae
    join auth.users u on u.id = auth.uid()
    where lower(ae.email) = lower(coalesce(u.email, ''))
      and u.email_confirmed_at is not null
  );
$$;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  invited_admin boolean;
begin
  select exists (
    select 1 from public.admin_emails ae
    where lower(ae.email) = lower(coalesce(new.email, ''))
  ) into invited_admin;

  insert into public.profiles (id, role, email, full_name)
  values (
    new.id,
    case when invited_admin and new.email_confirmed_at is not null then 'admin' else 'fan' end,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', '')
  )
  on conflict (id) do update
    set email = excluded.email,
        full_name = case when excluded.full_name <> '' then excluded.full_name else public.profiles.full_name end,
        role = case
          when invited_admin and new.email_confirmed_at is not null then 'admin'
          else public.profiles.role
        end;
  return new;
end;
$$;

drop policy if exists "admin emails admin manage" on public.admin_emails;
create policy "admin emails admin manage" on public.admin_emails
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

grant select, insert, delete on public.admin_emails to authenticated;

-- Editable Weekly Programme Guide managed from Admin Panel -> Guide
create table if not exists public.program_guide (
  id text primary key,
  day text not null,
  show text not null check (char_length(show) <= 80),
  time_label text not null default '' check (char_length(time_label) <= 60),
  format text not null default 'live' check (format in ('live', 'recorded')),
  link_url text not null default '' check (char_length(link_url) <= 500),
  sort_order integer not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.program_guide enable row level security;

drop policy if exists "program guide public read" on public.program_guide;
create policy "program guide public read" on public.program_guide for select using (true);

drop policy if exists "program guide admin write" on public.program_guide;
create policy "program guide admin write" on public.program_guide
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

grant select on public.program_guide to anon, authenticated;
grant insert, update, delete on public.program_guide to authenticated;


