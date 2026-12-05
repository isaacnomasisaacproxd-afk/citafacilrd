-- Pin search_path on pure helpers and a timestamp trigger to avoid mutable lookup.
begin;
alter function public._days_in_month(date) set search_path = pg_catalog;
alter function public.compute_deposit(numeric, public.deposit_mode, numeric) set search_path = pg_catalog;
alter function public.set_updated_at() set search_path = pg_catalog;
commit;