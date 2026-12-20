-- Refund one chatbot message reservation when the upstream model request fails.
-- The per-business advisory lock serializes the decrement with chatbot_consume.
create or replace function public.chatbot_release(p_business uuid, p_channel text)
returns void
language plpgsql
security definer
set search_path to 'pg_catalog'
as $function$
declare
  v_period date := pg_catalog.date_trunc('month', pg_catalog.now() at time zone 'America/Santo_Domingo')::date;
begin
  if p_business is null or p_channel is null or p_channel not in ('web', 'whatsapp') then
    return;
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_business::text, 0));

  update public.chatbot_usage
  set messages = messages - 1,
      updated_at = pg_catalog.now()
  where business_id = p_business
    and period = v_period
    and channel = p_channel
    and messages > 0;

  delete from public.chatbot_usage
  where business_id = p_business
    and period = v_period
    and channel = p_channel
    and messages <= 0;
end
$function$;

revoke all on function public.chatbot_release(uuid, text) from public, anon, authenticated;
grant execute on function public.chatbot_release(uuid, text) to service_role;
