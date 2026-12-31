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
