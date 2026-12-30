-- Run once in the shop Supabase SQL editor to enable single-use customer approvals.
-- No portrait or customer information is stored here.
begin;
create schema if not exists sam_private;
create table if not exists sam_private.portrait_codes (
  shop text not null,
  owner_id uuid not null,
  ticket uuid primary key default gen_random_uuid(),
  expires_at timestamptz not null default now()+interval '5 minutes'
);
revoke all on sam_private.portrait_codes from public,anon,authenticated;
alter table sam_private.portrait_codes enable row level security;

create or replace function public.issue_portrait_code(shop_ref text)
returns text language plpgsql security definer set search_path='' as $$
declare ticket_value uuid;
begin
  if not exists(select 1 from public.shops where shop_unique_id=shop_ref and user_id=auth.uid())
    then raise exception 'Shop owner required'; end if;
  delete from sam_private.portrait_codes where expires_at<=now() or shop=shop_ref;
  insert into sam_private.portrait_codes(shop,owner_id) values(shop_ref,auth.uid()) returning ticket into ticket_value;
  return replace(ticket_value::text,'-','');
end $$;
revoke all on function public.issue_portrait_code(text) from public,anon;
grant execute on function public.issue_portrait_code(text) to authenticated;

create or replace function public.consume_portrait_code(shop_ref text,code text)
returns boolean language plpgsql security definer set search_path='' as $$
begin
  if code !~ '^[0-9a-f]{32}$' then return false; end if;
  delete from sam_private.portrait_codes c where c.ticket=code::uuid and c.shop=shop_ref
    and c.expires_at>now() and exists(select 1 from public.shops s where s.shop_unique_id=c.shop and s.user_id=c.owner_id);
  return found;
end $$;
revoke all on function public.consume_portrait_code(text,text) from public;
grant execute on function public.consume_portrait_code(text,text) to anon,authenticated;
commit;
