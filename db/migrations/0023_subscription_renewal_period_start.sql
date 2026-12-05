-- CitaFácil RD 0023: keep subscription period start in sync on renewals.
-- Safe function replacement; no existing payment or subscription rows are rewritten.
create or replace function public._apply_subscription_payment(p_id uuid) returns void
language plpgsql security definer set search_path=public,pg_temp as $$
declare
  p public.subscription_payments;
  s public.subscriptions;
  v_start timestamptz;
  v_end timestamptz;
  v_found boolean;
begin
  select * into p from public.subscription_payments where id=p_id for update;
  if not found or p.status<>'verified' then return; end if;

  select * into s from public.subscriptions
   where business_id=p.business_id and status in('active','past_due')
   order by created_at desc limit 1 for update;
  v_found:=found;

  if v_found and s.plan_id=p.plan_id then
    v_start:=greatest(now(),coalesce(s.current_period_end,now()));
    v_end:=public.billing_period_end(v_start,p.months);
    update public.subscriptions
       set current_period_start=v_start,current_period_end=v_end,status='active'
     where id=s.id;
  else
    if v_found then
      update public.subscriptions set status='cancelled' where id=s.id;
    end if;
    v_start:=now();
    v_end:=public.billing_period_end(v_start,p.months);
    insert into public.subscriptions(business_id,plan_id,status,current_period_start,current_period_end)
    values(p.business_id,p.plan_id,'active',v_start,v_end);
  end if;

  update public.subscription_payments
     set period_start=v_start,period_end=v_end,updated_at=now()
   where id=p_id;

  perform public._enqueue_inapp(p.business_id,null,'subscription_updated','inapp_sub:'||p.id,
    jsonb_build_object('months',p.months,'period_start',v_start,'period_end',v_end));
end $$;
revoke all on function public._apply_subscription_payment(uuid) from public,anon,authenticated;
grant execute on function public._apply_subscription_payment(uuid) to service_role;
