-- Durata din ofertă și căi de căutare fixe.
-- Reversibilă: funcția se reface din 20261223000300_domain.sql, iar setările cu „alter function … reset search_path”.
begin;

-- 1. O cerere publică are o singură durată. Un îngrijitor cu altă durată în anunț nu putea trimite nicio ofertă, nici gratuită.
create or replace function private.compute_quote(l public.listings, s jsonb, p_pets int, o jsonb default '{}', p_specials jsonb default null) returns jsonb
language plpgsql stable set search_path = '' as $$
declare v_mode text; v_units int; v_unit int; v_extra int; v_late int; v_lines jsonb := '[]'; v_total bigint := 0; r record; v_min timestamptz; v_max timestamptz;
  v_dur int; v_custom boolean := false; v_diff int := 0;
begin
  if p_pets < 1 then perform private.fail('animal_lipsa'); end if;
  o := coalesce(o, '{}'); v_mode := coalesce(o->>'mode', l.pricing_mode);
  if v_mode not in ('GRATUIT','CU_TARIF') or v_mode is null then perform private.fail('pret_invalid'); end if;
  select count(*), min(u.starts_at), max(u.ends_at), max(u.duration_min) into v_units, v_min, v_max, v_dur from private.schedule_units(l.service, s) u;
  if v_units = 0 then perform private.fail('program_gol'); end if;
  if v_units > 180 then perform private.fail('program_invalid'); end if;
  -- Un preț scris anume pentru cererea asta sau ajutorul gratuit acoperă și altă durată; tariful din anunț, nu.
  if not (o ? 'unit_bani') and o->>'mode' is distinct from 'GRATUIT' and v_dur is not null and v_dur is distinct from l.duration_min and v_dur is distinct from l.long_duration_min then perform private.fail('durata_indisponibila'); end if;
  if v_mode = 'GRATUIT' then
    if coalesce((o->>'unit_bani')::int,0) <> 0 or coalesce((o->>'extra_pet_bani')::int,0) <> 0 or coalesce((o->>'late_pickup_bani')::int,0) <> 0 then
      perform private.fail('gratuit_fara_suplimente'); end if;
    return jsonb_build_object('mode','GRATUIT','currency','RON','service',l.service,'units',v_units,'pets',p_pets,'lines','[]'::jsonb,
      'platform_fee_bani',0,'total_bani',0,'starts_at',v_min,'ends_at',v_max);
  end if;
  v_custom := o ? 'unit_bani';
  v_unit := coalesce((o->>'unit_bani')::int, l.base_price_bani);
  v_extra := coalesce((o->>'extra_pet_bani')::int, l.extra_pet_bani, 0); v_late := coalesce((o->>'late_pickup_bani')::int, l.late_pickup_bani, 0);
  if v_unit is null or v_unit < 100 or v_unit > 1000000 or v_extra < 0 or v_extra > 1000000 or v_late < 0 or v_late > 1000000 then perform private.fail('pret_invalid'); end if;
  if not v_custom and v_dur is not null and v_dur is not distinct from l.long_duration_min and l.long_price_bani is not null then
    v_diff := l.long_price_bani - l.base_price_bani; end if;
  for r in
    select coalesce(sp.price_bani + v_diff, v_unit + v_diff) as price, sp.id is not null as special, coalesce(sp.label,'') as label, count(*)::int as qty, min(u.local_date) as d
    from private.schedule_units(l.service, s) u
    left join (select x.id::text as id, x.start_date, x.end_date, x.price_bani, x.label from public.listing_special_prices x where p_specials is null and x.listing_id = l.id
      union all select 'snap', (j->>'start_date')::date, (j->>'end_date')::date, (j->>'price_bani')::int, j->>'label' from jsonb_array_elements(coalesce(p_specials,'[]')) j) sp on not v_custom and u.local_date >= sp.start_date and u.local_date < sp.end_date
    group by 1,2,3 order by 2, 5
  loop
    v_lines := v_lines || jsonb_build_object('code', case when r.special then 'special' else 'base' end, 'label', r.label, 'date', r.d, 'qty', r.qty, 'unit_bani', r.price, 'total_bani', r.qty*r.price);
    v_total := v_total + r.qty*r.price;
  end loop;
  if p_pets > 1 and v_extra > 0 then
    v_lines := v_lines || jsonb_build_object('code','extra_pet','label','','qty',v_units*(p_pets-1),'unit_bani',v_extra,'total_bani',v_units*(p_pets-1)*v_extra);
    v_total := v_total + v_units*(p_pets-1)*v_extra;
  end if;
  if l.service in ('boarding','day_care') and v_late > 0 and l.late_pickup_after is not null and coalesce(s->>'end_time','12:00')::time > l.late_pickup_after then
    r := null;
    v_lines := v_lines || jsonb_build_object('code','late_pickup','label',to_char(l.late_pickup_after,'HH24:MI'),'qty',case when l.service='day_care' then v_units else 1 end,
      'unit_bani',v_late,'total_bani',v_late * case when l.service='day_care' then v_units else 1 end);
    v_total := v_total + v_late * case when l.service='day_care' then v_units else 1 end;
  end if;
  if v_total > 100000000 then perform private.fail('pret_invalid'); end if;
  return jsonb_build_object('mode','CU_TARIF','currency','RON','service',l.service,'units',v_units,'pets',p_pets,'lines',v_lines,
    'platform_fee_bani',0,'total_bani',v_total,'starts_at',v_min,'ends_at',v_max);
end $$;

-- 2. Security Advisor, „Function Search Path Mutable”. Funcțiile folosesc numai operatori și funcții din pg_catalog.
alter function private.fail(text, text) set search_path = '';
alter function private.distance_km(double precision, double precision, double precision, double precision) set search_path = '';
alter function private.dog_size(numeric) set search_path = '';
alter function private.slot_group(text) set search_path = '';
alter function private.fuzzy(uuid, double precision, double precision) set search_path = '';
alter function private.lei(int) set search_path = '';
alter function private.uid_or_null(text) set search_path = '';

-- 3. Întreținerea este chemată numai de /api/cron, fără sesiune și cu jeton. Conturile obișnuite nu au nevoie de ea.
revoke execute on function public.worker_maintenance(text), public.worker_claim_emails(text, int), public.worker_email_result(text, bigint, boolean, text) from authenticated;

commit;
