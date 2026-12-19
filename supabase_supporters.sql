-- NearbyPrint Supporters / Donors Wall Schema + Auto PhonePe Email Sync
-- Run this in Supabase Dashboard -> SQL Editor

-- 1. Supporters table (creates if missing, then adds new columns safely)
create table if not exists public.supporters (
  id uuid default gen_random_uuid() primary key,
  name text not null,
  shop_or_city text,
  amount numeric(10, 2),
  txn_id text,
  source text default 'manual',
  created_at timestamptz default now() not null
);

alter table public.supporters add column if not exists amount numeric(10, 2);
alter table public.supporters add column if not exists txn_id text;
alter table public.supporters add column if not exists source text default 'manual';

create unique index if not exists supporters_txn_id_unique
  on public.supporters (txn_id)
  where txn_id is not null;

alter table public.supporters enable row level security;

drop policy if exists "Public read supporters" on public.supporters;
create policy "Public read supporters"
  on public.supporters
  for select
  using (true);

drop policy if exists "Admin insert supporters" on public.supporters;
create policy "Admin insert supporters"
  on public.supporters
  for insert
  to authenticated
  with check (lower(coalesce(auth.jwt() ->> 'email', '')) = 'menootankumar@gmail.com');

drop policy if exists "Admin delete supporters" on public.supporters;
create policy "Admin delete supporters"
  on public.supporters
  for delete
  to authenticated
  using (lower(coalesce(auth.jwt() ->> 'email', '')) = 'menootankumar@gmail.com');

-- 2. Donation Intents table (records optional name + QR open timestamp for matching)
create table if not exists public.donation_intents (
  id uuid default gen_random_uuid() primary key,
  donor_name text,
  shop_or_city text,
  opened_at timestamptz default now() not null,
  matched_txn_id text
);

alter table public.donation_intents enable row level security;

drop policy if exists "Public insert donation_intents" on public.donation_intents;
create policy "Public insert donation_intents"
  on public.donation_intents
  for insert
  to anon, authenticated
  with check (true);

drop policy if exists "Public update unmatched donation_intents" on public.donation_intents;
create policy "Public update unmatched donation_intents"
  on public.donation_intents
  for update
  to anon, authenticated
  using (matched_txn_id is null)
  with check (matched_txn_id is null);

-- 3. Internal secret storage (locked by RLS; only readable by SECURITY DEFINER RPC)
create table if not exists public.app_secrets (
  key text primary key,
  value text not null
);

alter table public.app_secrets enable row level security;

-- IMPORTANT: Change 'CHANGE_ME_PHONEPE_SYNC_SECRET' to a strong random string
-- and put the exact same string in Google Apps Script (SYNC_SECRET).
insert into public.app_secrets (key, value)
values ('phonepe_sync_secret', 'CHANGE_ME_PHONEPE_SYNC_SECRET')
on conflict (key) do nothing;

-- 4. Secure RPC called by Google Apps Script when a PhonePe Business email arrives
create or replace function public.ingest_phonepe_donation(
  p_secret text,
  p_txn_id text,
  p_amount numeric,
  p_paid_by text default null,
  p_email_time timestamptz default now()
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_expected_secret text;
  v_intent record;
  v_final_name text;
  v_final_shop text;
  v_existing_id uuid;
  v_inserted_id uuid;
begin
  select value into v_expected_secret
  from public.app_secrets
  where key = 'phonepe_sync_secret';

  if v_expected_secret is null or p_secret is null or p_secret <> v_expected_secret then
    raise exception 'Unauthorized sync secret';
  end if;

  if p_txn_id is null or length(trim(p_txn_id)) = 0 then
    raise exception 'Missing txn_id';
  end if;

  -- Skip if already synced
  select id into v_existing_id
  from public.supporters
  where txn_id = trim(p_txn_id)
  limit 1;

  if v_existing_id is not null then
    return jsonb_build_object('status', 'duplicate', 'id', v_existing_id);
  end if;

  -- Match most recent unmatched QR intent opened within 15 minutes before the payment email
  select id, donor_name, shop_or_city
  into v_intent
  from public.donation_intents
  where matched_txn_id is null
    and opened_at >= (coalesce(p_email_time, now()) - interval '15 minutes')
    and opened_at <= (coalesce(p_email_time, now()) + interval '2 minutes')
    and coalesce(length(trim(donor_name)), 0) > 0
  order by opened_at desc
  limit 1;

  v_final_name := coalesce(
    nullif(trim(v_intent.donor_name), ''),
    nullif(trim(p_paid_by), ''),
    'Supporter'
  );
  v_final_shop := nullif(trim(v_intent.shop_or_city), '');

  insert into public.supporters (name, shop_or_city, amount, txn_id, source)
  values (v_final_name, v_final_shop, p_amount, trim(p_txn_id), 'phonepe_email')
  returning id into v_inserted_id;

  if v_intent.id is not null then
    update public.donation_intents
    set matched_txn_id = trim(p_txn_id)
    where id = v_intent.id;
  end if;

  return jsonb_build_object(
    'status', 'inserted',
    'id', v_inserted_id,
    'name', v_final_name,
    'amount', p_amount,
    'matched_intent', v_intent.id is not null
  );
end;
$$;

grant execute on function public.ingest_phonepe_donation(text, text, numeric, text, timestamptz) to anon, authenticated;
