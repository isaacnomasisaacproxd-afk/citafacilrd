create table if not exists public.app_feedback (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  category text not null check (category in ('idea','bug','experience','other')),
  rating smallint check (rating between 1 and 5),
  message text not null check (char_length(message) between 10 and 2000),
  status text not null default 'new' check (status in ('new','reviewing','resolved','closed')),
  created_at timestamptz not null default now()
);

create index if not exists app_feedback_business_created_idx
  on public.app_feedback(business_id, created_at desc);

alter table public.app_feedback enable row level security;
revoke all on public.app_feedback from anon, authenticated;
grant select on public.app_feedback to authenticated;

drop policy if exists "business managers read own feedback" on public.app_feedback;
create policy "business managers read own feedback"
  on public.app_feedback
  for select to authenticated
  using (public.is_manager(business_id));

create or replace function public.submit_app_feedback(
  p_business_id uuid,
  p_user_id uuid,
  p_category text,
  p_rating smallint,
  p_message text
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_id uuid;
begin
  if p_business_id is null or p_user_id is null
    or p_category not in ('idea', 'bug', 'experience', 'other')
    or p_message is null
    or char_length(trim(p_message)) < 10
    or char_length(trim(p_message)) > 2000
    or (p_rating is not null and p_rating not between 1 and 5)
  then
    raise exception 'feedback_invalid';
  end if;

  if not exists (
    select 1
    from public.business_members bm
    where bm.business_id = p_business_id
      and bm.user_id = p_user_id
      and bm.role in ('owner', 'admin')
  ) then
    raise exception 'feedback_forbidden';
  end if;

  insert into public.app_feedback (business_id, user_id, category, rating, message)
  values (p_business_id, p_user_id, p_category, p_rating, trim(p_message))
  returning id into v_id;

  return v_id;
end;
$$;

create or replace function public.list_app_feedback(p_business_id uuid)
returns table (
  id uuid,
  category text,
  rating smallint,
  message text,
  status text,
  created_at timestamptz
)
language sql
security definer
set search_path = public, pg_temp
as $$
  select f.id, f.category, f.rating, f.message, f.status, f.created_at
  from public.app_feedback f
  where f.business_id = p_business_id
  order by f.created_at desc
  limit 20;
$$;

revoke all on function public.submit_app_feedback(uuid, uuid, text, smallint, text) from public, anon, authenticated;
revoke all on function public.list_app_feedback(uuid) from public, anon, authenticated;
grant execute on function public.submit_app_feedback(uuid, uuid, text, smallint, text) to service_role;
grant execute on function public.list_app_feedback(uuid) to service_role;
