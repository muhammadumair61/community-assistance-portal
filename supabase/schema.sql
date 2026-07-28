create extension if not exists pgcrypto;

create table if not exists public.assistance_requests (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  full_name text not null,
  phone text not null,
  email text,
  street_address text not null,
  city text not null,
  state text not null,
  zip_code text not null,
  household_size integer not null check (household_size > 0),
  category text not null,
  items_needed text not null,
  urgency text not null,
  consent boolean not null check (consent = true),
  status text not null default 'New' check (status in ('New','Reviewing','Approved','Completed','Declined')),
  admin_notes text
);

alter table public.assistance_requests enable row level security;

create policy "Public may submit requests"
on public.assistance_requests for insert
to anon
with check (consent = true);

create policy "Authenticated admin may read requests"
on public.assistance_requests for select
to authenticated
using (true);

create policy "Authenticated admin may update requests"
on public.assistance_requests for update
to authenticated
using (true)
with check (true);

-- No public select policy is created, so visitors cannot read submitted requests.
