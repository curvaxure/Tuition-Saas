-- Removes the demo centre (code demo, "Demo Tuition (demo data)") added by
-- supabase/demo-centre.sql: every row of the centre, its sign-ins and the
-- centre itself. Touches no other centre and no platform staff. Run it in
-- the Supabase SQL editor (or ask Claude to run it).
do $remove$
declare
  v_centre constant uuid := '00000000-0000-4000-8000-0000000ce001';
begin
  if not exists (select 1 from public.centres where id = v_centre and code = 'demo') then
    raise notice 'No demo centre to remove.';
    return;
  end if;
  -- purge_centre removes a closed centre's rows and sign-ins.
  update public.centres
  set status = 'closed', delete_after = now() - interval '1 minute', purged_at = null
  where id = v_centre;
  perform public.purge_centre(v_centre);
  -- What purge_centre keeps for a real centre's records.
  delete from public.coupon_redemptions where centre_id = v_centre;
  delete from public.centre_notes where centre_id = v_centre;
  delete from public.centre_events where centre_id = v_centre;
  delete from public.invoices where centre_id = v_centre;
  delete from internal.purge_files where centre_id = v_centre;
  delete from internal.billing_events where centre_id = v_centre;
  delete from public.centres where id = v_centre;
  raise notice 'Demo centre removed.';
end
$remove$;
