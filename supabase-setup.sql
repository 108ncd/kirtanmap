-- Kirtan Map database setup.
-- Paste this whole file into Supabase > SQL Editor > New query, then click Run.
-- Before running, change the email on the last line to YOUR email (the organizer).

create extension if not exists pgcrypto;

create table if not exists public.events (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  status      text not null default 'pending' check (status in ('pending','approved','rejected')),
  title       text not null check (char_length(title) between 2 and 120),
  host        text not null check (char_length(host) between 1 and 100),
  venue       text check (char_length(venue) <= 100),
  address     text check (char_length(address) <= 200),
  is_home     boolean not null default false,
  area        text check (char_length(area) <= 100),
  lat         double precision not null check (lat between -90 and 90),
  lng         double precision not null check (lng between -180 and 180),
  repeat      text not null default 'once' check (repeat in ('once','weekly')),
  start_date  date not null,
  end_date    date,
  weekday     smallint check (weekday between 0 and 6),
  start_time  time not null,
  end_time    time,
  description text check (char_length(description) <= 1000),
  contact     text check (char_length(contact) <= 200),
  language    text check (char_length(language) <= 10),
  is_sample   boolean not null default false,
  -- home kirtans never store a street address
  constraint home_has_no_address check (not is_home or address is null)
);

-- Organizers who can approve, decline, remove and add listings directly.
create table if not exists public.admins (email text primary key);

-- True when the signed-in person's email is in the admins table.
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')));
$$;
grant execute on function public.is_admin() to anon, authenticated;

alter table public.events enable row level security;
alter table public.admins enable row level security;  -- no policies: nobody reads it through the website

drop policy if exists "read approved" on public.events;
drop policy if exists "submit for review" on public.events;
drop policy if exists "admin insert" on public.events;
drop policy if exists "admin update" on public.events;
drop policy if exists "admin delete" on public.events;

-- Everyone sees approved listings; organizers see everything.
create policy "read approved" on public.events for select
  using (status = 'approved' or public.is_admin());

-- Anyone can submit, but only as 'pending' (waiting for review).
create policy "submit for review" on public.events for insert to anon, authenticated
  with check (status = 'pending' and is_sample = false);

-- Organizers can add live listings and change or remove any listing.
create policy "admin insert" on public.events for insert to authenticated with check (public.is_admin());
create policy "admin update" on public.events for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admin delete" on public.events for delete to authenticated using (public.is_admin());

grant select, insert on public.events to anon, authenticated;
grant update, delete on public.events to authenticated;

-- >>> CHANGE THIS to your email, then Run. Add more organizers the same way.
insert into public.admins (email) values ('your-email@example.com') on conflict do nothing;


-- ===================================================================
-- Mridanga lesson sign-ups and harmonium rental requests (added Dec 2026).
-- Safe to run on its own: paste from here down into SQL Editor and click Run.
-- Visitors can only send a request; only organizers can read them.
-- ===================================================================
create table if not exists public.inquiries (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  status      text not null default 'new' check (status in ('new','done')),
  kind        text not null check (kind in ('mridanga','harmonium')),
  name        text not null check (char_length(name) between 1 and 100),
  email       text not null check (char_length(email) between 3 and 200),
  phone       text check (char_length(phone) <= 40),
  choice      text check (char_length(choice) <= 40),
  start_date  date,
  message     text check (char_length(message) <= 1000),
  language    text check (char_length(language) <= 10)
);
alter table public.inquiries enable row level security;

drop policy if exists "send request" on public.inquiries;
drop policy if exists "admin read requests" on public.inquiries;
drop policy if exists "admin update requests" on public.inquiries;
drop policy if exists "admin delete requests" on public.inquiries;

create policy "send request" on public.inquiries for insert to anon, authenticated
  with check (status = 'new');
create policy "admin read requests" on public.inquiries for select to authenticated using (public.is_admin());
create policy "admin update requests" on public.inquiries for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admin delete requests" on public.inquiries for delete to authenticated using (public.is_admin());

grant insert on public.inquiries to anon, authenticated;
grant select, update, delete on public.inquiries to authenticated;
