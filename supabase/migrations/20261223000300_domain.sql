-- Nucleul de domeniu: program, preț, disponibilitate, compatibilitate, căutare.
create function private.fail(p_code text, p_detail text default '') returns void language plpgsql immutable as $$
begin raise exception using errcode = 'P0001', message = p_code, detail = p_detail; end $$;

create function private.fold(p text) returns text language sql immutable parallel safe set search_path = '' as $$
  select btrim(regexp_replace(lower(extensions.unaccent('extensions.unaccent'::regdictionary, translate(coalesce(p,''),'şţŞŢ','stST'))), '[^a-z0-9]+', ' ', 'g')) $$;

create function private.is_moderator() returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from private.user_roles r join public.profiles p on p.id = r.user_id and p.status = 'active' where r.user_id = auth.uid()) $$;
create function private.is_admin() returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from private.user_roles r join public.profiles p on p.id = r.user_id and p.status = 'active' where r.user_id = auth.uid() and r.role = 'admin') $$;

create function private.require_active() returns uuid language plpgsql stable security definer set search_path = '' as $$
declare v uuid := auth.uid(); s text;
begin
  if v is null then perform private.fail('neautentificat'); end if;
  select status into s from public.profiles where id = v;
  if s is null then perform private.fail('profil_lipsa'); elsif s <> 'active' then perform private.fail('cont_suspendat'); end if;
  return v;
end $$;

create function private.rate_limit(p_action text, p_max int, p_window interval) returns void language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from private.rate_events where user_id = auth.uid() and action = p_action and created_at > now() - p_window) >= p_max then
    perform private.fail('prea_multe_actiuni'); end if;
  insert into private.rate_events(user_id, action) values (auth.uid(), p_action);
end $$;

create function private.blocked_between(a uuid, b uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.blocks where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a)) $$;

create function private.distance_km(la1 float8, lo1 float8, la2 float8, lo2 float8) returns float8 language sql immutable parallel safe as $$
  select 12742 * asin(least(1, sqrt(power(sin(radians(la2-la1)/2),2) + cos(radians(la1))*cos(radians(la2))*power(sin(radians(lo2-lo1)/2),2)))) $$;

create function private.dog_size(p_kg numeric) returns text language sql immutable as $$
  select case when p_kg is null then null when p_kg < 10 then 'mic' when p_kg < 25 then 'mediu' when p_kg < 45 then 'mare' else 'foarte_mare' end $$;

-- Unitățile rezervate. Nopțile se numără după data locală, sesiunile după oră. Interval [început, sfârșit).
create function private.schedule_units(p_service text, s jsonb)
returns table(local_date date, starts_at timestamptz, ends_at timestamptz, duration_min int)
language plpgsql stable set search_path = '' as $$
declare d1 date; d2 date; t1 time; t2 time; dur int; tz constant text := 'Europe/Bucharest';
begin
  begin
    if p_service in ('boarding','house_sitting') then
      d1 := (s->>'start_date')::date; d2 := (s->>'end_date')::date;
      t1 := coalesce(s->>'start_time','12:00')::time; t2 := coalesce(s->>'end_time','12:00')::time;
      if d1 is null or d2 is null or d2 <= d1 or d2 - d1 > 90 then perform private.fail('program_invalid'); end if;
      return query select g::date, (g::date + case when g::date = d1 then t1 else time '12:00' end) at time zone tz,
          (g::date + 1 + case when g::date + 1 = d2 then t2 else time '12:00' end) at time zone tz, null::int
        from generate_series(d1::timestamp, (d2-1)::timestamp, interval '1 day') g;
    elsif p_service in ('drop_in','walking') then
      d1 := (s->>'from')::date; d2 := (s->>'to')::date; dur := (s->>'duration')::int;
      if d1 is null or d2 is null or d2 < d1 or d2 - d1 > 90 or dur is null or dur not between 15 and 180
        or coalesce(jsonb_array_length(s->'times'),0) not between 1 and 6 then perform private.fail('program_invalid'); end if;
      return query select g::date, (g::date + t.v::time) at time zone tz, (g::date + t.v::time) at time zone tz + make_interval(mins => dur), dur
        from generate_series(d1::timestamp, d2::timestamp, interval '1 day') g
        cross join (select distinct jsonb_array_elements_text(s->'times') v) t
        where (s->'weekdays' is null or jsonb_typeof(s->'weekdays') <> 'array' or s->'weekdays' @> to_jsonb(extract(isodow from g)::int))
          and not coalesce(s->'except','[]'::jsonb) ? (to_char(g,'YYYY-MM-DD')||'T'||to_char(t.v::time,'HH24:MI'))
        order by 2;
    elsif p_service = 'day_care' then
      d1 := (s->>'from')::date; d2 := (s->>'to')::date; t1 := (s->>'start_time')::time; t2 := (s->>'end_time')::time;
      if d1 is null or d2 is null or d2 < d1 or d2 - d1 > 90 or t1 is null or t2 is null or t2 <= t1 then perform private.fail('program_invalid'); end if;
      return query select g::date, (g::date + t1) at time zone tz, (g::date + t2) at time zone tz, null::int
        from generate_series(d1::timestamp, d2::timestamp, interval '1 day') g
        where (s->'weekdays' is null or jsonb_typeof(s->'weekdays') <> 'array' or s->'weekdays' @> to_jsonb(extract(isodow from g)::int))
          and not coalesce(s->'except','[]'::jsonb) ? to_char(g,'YYYY-MM-DD')
        order by 2;
    else perform private.fail('program_invalid'); end if;
  exception when datatype_mismatch or invalid_text_representation or invalid_datetime_format or datetime_field_overflow or invalid_parameter_value then
    perform private.fail('program_invalid');
  end;
end $$;

-- Intervalele care ocupă calendarul: șederea este un interval unic, sesiunile sunt separate.
create function private.schedule_ranges(p_service text, s jsonb) returns table(during tstzrange) language plpgsql stable set search_path = '' as $$
begin
  if p_service in ('boarding','house_sitting') then
    return query select tstzrange(min(u.starts_at), max(u.ends_at), '[)') from private.schedule_units(p_service, s) u;
  else return query select tstzrange(u.starts_at, u.ends_at, '[)') from private.schedule_units(p_service, s) u; end if;
end $$;

-- Singurul loc în care se calculează prețul. Sume în bani întregi.
-- p_specials: tarifele speciale înghețate la acord; null înseamnă cele din anunț.
create function private.compute_quote(l public.listings, s jsonb, p_pets int, o jsonb default '{}', p_specials jsonb default null) returns jsonb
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
  if v_dur is not null and v_dur is distinct from l.duration_min and v_dur is distinct from l.long_duration_min then perform private.fail('durata_indisponibila'); end if;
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

create function private.slot_group(p_service text) returns text language sql immutable as $$
  select case when p_service in ('boarding','day_care') then 'home' when p_service = 'house_sitting' then 'away' else 'session' end $$;

-- Ziua și intervalul orar în care îngrijitorul lucrează (excepția are prioritate față de program).
create function private.day_window(p_sitter uuid, p_day date, out open boolean, out from_min int, out to_min int) language plpgsql stable security definer set search_path = '' as $$
begin
  select e.available, e.start_min, e.end_min into open, from_min, to_min from public.sitter_exceptions e where e.user_id = p_sitter and e.day = p_day;
  if found then return; end if;
  select true, w.start_min, w.end_min into open, from_min, to_min from public.sitter_weekly w where w.user_id = p_sitter and w.weekday = extract(isodow from p_day)::int;
  if not found then open := false; end if;
end $$;

create function private.availability_issue(p_sitter uuid, p_service text, s jsonb, p_pets int, p_exclude uuid default null) returns text
language plpgsql stable security definer set search_path = '' as $$
declare u record; w record; g text := private.slot_group(p_service); v_cap int; r tstzrange; v_peak int; a int; b int;
begin
  select home_capacity into v_cap from public.sitter_settings where user_id = p_sitter;
  if v_cap is null then return 'indisponibil'; end if;
  if g = 'home' and p_pets > v_cap then return 'capacitate_depasita'; end if;
  for u in select * from private.schedule_units(p_service, s) loop
    select * into w from private.day_window(p_sitter, u.local_date);
    if not coalesce(w.open,false) then return 'indisponibil'; end if;
    if p_service in ('drop_in','walking','day_care') then
      a := extract(epoch from (u.starts_at at time zone 'Europe/Bucharest') - u.local_date::timestamp)::int/60;
      b := extract(epoch from (u.ends_at at time zone 'Europe/Bucharest') - u.local_date::timestamp)::int/60;
      if a < w.from_min or b > w.to_min then return 'in_afara_programului'; end if;
    end if;
  end loop;
  for r in select during from private.schedule_ranges(p_service, s) loop
    if exists(select 1 from public.booking_slots x where x.sitter_id = p_sitter and x.during && r and x.booking_id is distinct from p_exclude
      and ((g = 'session' and x.grp = 'session') or (g = 'away' and x.grp in ('home','away')) or (g = 'home' and x.grp = 'away'))) then return 'loc_ocupat'; end if;
    if g = 'home' then
      -- Vârful de ocupare se atinge la începutul intervalului sau la începutul unei rezervări suprapuse.
      select coalesce(max(t.n),0) into v_peak from (
        select (select coalesce(sum(y.pets),0) from public.booking_slots y where y.sitter_id = p_sitter and y.grp = 'home' and y.booking_id is distinct from p_exclude and y.during @> p.at) n
        from (select lower(r) at union select lower(x.during) from public.booking_slots x where x.sitter_id = p_sitter and x.grp = 'home' and x.booking_id is distinct from p_exclude
          and x.during && r and lower(x.during) > lower(r)) p) t;
      if v_peak + p_pets > v_cap then return 'loc_ocupat'; end if;
    end if;
  end loop;
  return null;
end $$;

-- p_pets: [{species, size}]
create function private.fit_issue(l public.listings, p_pets jsonb) returns text language plpgsql immutable set search_path = '' as $$
declare x jsonb;
begin
  if jsonb_array_length(coalesce(p_pets,'[]')) > l.max_pets then return 'prea_multe_animale'; end if;
  for x in select * from jsonb_array_elements(coalesce(p_pets,'[]')) loop
    if not (x->>'species' = any(l.species)) then return 'specie_neacceptata'; end if;
    if x->>'species' = 'caine' and x->>'size' is not null and not (x->>'size' = any(l.dog_sizes)) then return 'talie_neacceptata'; end if;
  end loop;
  return null;
end $$;

create function private.pets_brief(p_ids uuid[]) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('species',species,'size',private.dog_size(case when species='caine' then weight_kg end)) order by id),'[]') from public.pets where id = any(p_ids) $$;

create function private.listing_quote_result(l public.listings, s jsonb, p_pets jsonb, p_count int) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare q jsonb; i text;
begin
  q := private.compute_quote(l, s, p_count, '{}');
  i := private.fit_issue(l, p_pets);
  if i is null and (q->>'starts_at')::timestamptz < now() - interval '1 hour' then i := 'data_trecuta'; end if;
  if i is null and l.min_notice_hours > 0 and (q->>'starts_at')::timestamptz < now() + make_interval(hours => l.min_notice_hours) then i := 'preaviz_insuficient'; end if;
  if i is null then i := private.availability_issue(l.owner_id, l.service, s, p_count); end if;
  return jsonb_build_object('quote', q, 'issue', i);
end $$;

create function public.quote_listing(p_listing uuid, p_schedule jsonb, p_pets jsonb) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare l public.listings;
begin
  select x.* into l from public.listings x join public.profiles p on p.id = x.owner_id and p.status = 'active' where x.id = p_listing and x.status = 'approved';
  if l.id is null then perform private.fail('anunt_indisponibil'); end if;
  if jsonb_array_length(coalesce(p_pets,'[]')) not between 1 and 10 then perform private.fail('animal_lipsa'); end if;
  return private.listing_quote_result(l, p_schedule, p_pets, jsonb_array_length(p_pets));
end $$;

create function public.search_places(p_q text, p_limit int default 8) returns table(id int, kind text, label text, county_code text, lat float8, lon float8)
language sql stable security definer set search_path = '' as $$
  with q as materialized (select private.fold(left(p_q,80)) t, p_q like '%,%' c)
  select p.id, p.kind, p.label, p.county_code, p.lat, p.lon from public.places p, q
  where length(q.t) >= 2 and (p.name_search like q.t || '%' or p.name_search like '% ' || q.t || '%' or (q.c and private.fold(p.label) like q.t || '%')
     or (length(q.t) >= 4 and p.name_search operator(extensions.%) q.t))
  order by (p.name_search = q.t) desc, (p.name_search like q.t || '%') desc,
    -- la un început comun, locurile mari și cartierele apar înaintea satelor cu nume asemănător
    case when p.name_search like q.t || '%' then case p.kind when 'judet' then -1 when 'cartier' then greatest(p.population, 60000) else p.population end end desc nulls last,
    extensions.similarity(p.name_search, q.t) desc, p.population desc, p.label limit least(greatest(p_limit,1),20) $$;

create function private.sitter_stats(p_sitter uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'rating', (select round(avg(rating),1) from public.reviews where target_id = p_sitter and direction = 'owner_to_sitter' and published_at is not null and hidden_at is null),
    'reviews', (select count(*) from public.reviews where target_id = p_sitter and direction = 'owner_to_sitter' and published_at is not null and hidden_at is null),
    'completed', (select count(*) from public.bookings where sitter_id = p_sitter and status = 'completed'),
    'reply_minutes', (select case when count(*) >= 3 then round(extract(epoch from percentile_cont(0.5) within group (order by first_sitter_reply_at - created_at))/60) end
       from public.bookings where sitter_id = p_sitter and request_id is null and first_sitter_reply_at is not null)) $$;

-- Coordonatele publice sunt ale localității sau cartierului, deplasate determinist cu până la ~500 m.
create function private.fuzzy(p_id uuid, p_lat float8, p_lon float8, out lat float8, out lon float8) language sql immutable as $$
  select p_lat + ((('x'||substr(md5(p_id::text),1,6))::bit(24)::int % 1000)/1000.0 - 0.5) * 0.009,
         p_lon + ((('x'||substr(md5(p_id::text),7,6))::bit(24)::int % 1000)/1000.0 - 0.5) * 0.013 $$;

create function public.search_listings(p jsonb) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare pl public.places; v_service text := p->>'service'; s jsonb := nullif(p->'schedule','null'::jsonb); v_pets jsonb := coalesce(nullif(p->'pets','null'::jsonb),'[]'); v_radius float8 := least(coalesce((p->>'radius_km')::float8,5),100);
  v_count int; res jsonb; v_total int; v_limit int := least(greatest(coalesce((p->>'limit')::int,20),1),50); v_offset int := greatest(coalesce((p->>'offset')::int,0),0);
  v_mode text := coalesce(p->>'mode','all'); v_sort text := coalesce(p->>'sort','recomandat'); v_max int := (p->>'max_total_bani')::int; v_me uuid := auth.uid(); v_key uuid; v_demo boolean;
begin
  if v_service is null or v_service not in ('boarding','house_sitting','drop_in','walking','day_care') then perform private.fail('serviciu_invalid'); end if;
  select * into pl from public.places where id = (p->>'place_id')::int;
  v_count := greatest(jsonb_array_length(v_pets),1);
  if s is not null then perform private.schedule_units(v_service, s); end if;
  with cand as materialized (
    select l.*, pp.label as place_label, pp.name as place_name, pp.lat as plat, pp.lon as plon, pr.first_name, pr.photo_path as owner_photo, pr.approved_at as profile_approved, pr.is_demo as demo,
      st.experience_years, st.calendar_confirmed_at,
      case when pl.id is null or pl.kind = 'judet' then null else private.distance_km(pl.lat, pl.lon, pp.lat, pp.lon) end as km
    from public.listings l join public.places pp on pp.id = l.place_id
    join public.profiles pr on pr.id = l.owner_id and pr.status = 'active' join public.sitter_settings st on st.user_id = l.owner_id
    where l.status = 'approved' and l.service = v_service
      and (coalesce((p->>'demo')::boolean,false) or not pr.is_demo) -- conturile demo apar doar în mediul de test
      and (pl.id is null or (pl.kind = 'judet' and pp.county_code = pl.county_code) or (pl.id = 179132 and pp.county_code = 'B')
        or (pl.kind <> 'judet' and (pp.id = pl.id or pp.parent_id = pl.id
          or private.distance_km(pl.lat, pl.lon, pp.lat, pp.lon) <= case when v_service in ('drop_in','walking','house_sitting') then greatest(v_radius, l.radius_km) else v_radius end)))
      and (v_mode = 'all' or (v_mode = 'free' and l.pricing_mode = 'GRATUIT') or (v_mode = 'paid' and l.pricing_mode = 'CU_TARIF'))
      and (p->>'home_type' is null or l.home_type = p->>'home_type')
      and (coalesce((p->>'fenced')::boolean,false) = false or l.fenced_yard)
      and (coalesce((p->>'no_other_pets')::boolean,false) = false or not l.has_own_pets)
      and (coalesce((p->>'no_children')::boolean,false) = false or not l.has_children)
      and (coalesce((p->>'smoke_free')::boolean,false) = false or l.smoke_free)
      and (p->>'min_experience' is null or st.experience_years >= (p->>'min_experience')::int)
      and private.fit_issue(l, v_pets) is null
      and (v_me is null or not private.blocked_between(v_me, l.owner_id))
  ), free as materialized ( -- disponibilitatea elimină cei mai mulți candidați, prețul se calculează doar pentru restul
    select c.*, case when s is not null then private.quote_blocker(c.id, s, v_count) end as issue from cand c
  ), priced as materialized (
    select f.*, case when s is not null then private.quote_or_null(f.id, s, v_count) end as q from free f where f.issue is null
  ), ok as (
    select x.*, rv.rating, coalesce(rv.n,0) as reviews, (x.q->>'total_bani')::bigint as total,
      40/(1+coalesce(x.km,3)/3) + 25*((coalesce(rv.rating,4.2)*coalesce(rv.n,0)+4.2*3)/(coalesce(rv.n,0)+3))/5
        + case when coalesce(rv.n,0) = 0 and x.approved_at > now() - interval '60 days' then 12 else 0 end
        + case when x.calendar_confirmed_at > now() - interval '14 days' then 8 else 0 end
        + case when x.pricing_mode = 'GRATUIT' and v_mode = 'free' then 0 else 0 end as score
    from priced x left join lateral (select round(avg(r.rating),1) rating, count(*) n from public.reviews r where r.target_id = x.owner_id and r.direction='owner_to_sitter' and r.published_at is not null and r.hidden_at is null) rv on true
    where (s is null or x.q is not null) and (v_max is null or s is null or (x.q->>'total_bani')::bigint <= v_max)
  ), page as (
    select o.*, count(*) over () as cnt, row_number() over (order by
      case when v_sort = 'pret' then coalesce(o.total, coalesce(o.base_price_bani,0)) end asc nulls last,
      case when v_sort = 'distanta' then o.km end asc nulls last,
      case when v_sort = 'recenzii' then coalesce(o.rating,0) end desc, case when v_sort = 'recenzii' then o.reviews end desc,
      case when v_sort = 'disponibilitate' then o.calendar_confirmed_at end desc nulls last,
      o.score desc, o.id) rn from ok o
  )
  select coalesce(max(cnt),(select count(*) from ok))::int, coalesce(jsonb_agg(jsonb_build_object('id',id,'slug',slug,'service',service,'title',title,'first_name',first_name,'owner_photo',owner_photo,'profile_approved',profile_approved is not null,
     'place',place_label,'km',round(km::numeric,1),'mode',pricing_mode,'base_price_bani',base_price_bani,'duration_min',duration_min,'quote',q,'rating',rating,'reviews',reviews,
     'home_type',home_type,'fenced_yard',fenced_yard,'has_own_pets',has_own_pets,'species',species,'experience_years',experience_years,'calendar_confirmed_at',calendar_confirmed_at,'demo',demo,
     'photo',(select ph.path from public.listing_photos ph where ph.listing_id = page.id order by position, created_at limit 1),
     'lat',(private.fuzzy(id,plat,plon)).lat,'lon',(private.fuzzy(id,plat,plon)).lon,
     'favorite', v_me is not null and exists(select 1 from public.favorites f where f.user_id = v_me and f.listing_id = page.id)) order by rn),'[]')
  into v_total, res from page where rn > v_offset and rn <= v_offset + v_limit;
  begin v_key := (p->>'search_key')::uuid; exception when others then v_key := null; end;
  if v_key is not null and v_offset = 0 then
    select coalesce((select is_demo from public.profiles where id = v_me), coalesce((p->>'demo')::boolean,false)) into v_demo;
    insert into private.search_events(search_key, service, place_id, county_code, results, free_only, is_demo)
      values (v_key, v_service, pl.id, pl.county_code, v_total, v_mode = 'free', v_demo) on conflict (search_key) do nothing;
  end if;
  return jsonb_build_object('total', v_total, 'items', res, 'place', case when pl.id is not null then jsonb_build_object('id',pl.id,'label',pl.label,'kind',pl.kind,'lat',pl.lat,'lon',pl.lon,'county',pl.county_code) end);
end $$;

create function private.quote_or_null(p_listing uuid, s jsonb, n int) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare l public.listings; begin select * into l from public.listings where id = p_listing; return private.compute_quote(l, s, n, '{}');
exception when raise_exception then return null; end $$;
create function private.quote_blocker(p_listing uuid, s jsonb, n int) returns text language plpgsql stable security definer set search_path = '' as $$
declare l public.listings; v timestamptz; begin select * into l from public.listings where id = p_listing;
  select min(u.starts_at) into v from private.schedule_units(l.service, s) u;
  if v < now() - interval '1 hour' then return 'data_trecuta'; end if;
  if v < now() + make_interval(hours => l.min_notice_hours) and l.min_notice_hours > 0 then return 'preaviz_insuficient'; end if;
  return private.availability_issue(l.owner_id, l.service, s, n); end $$;

create function private.listing_json(l public.listings) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id',l.id,'slug',l.slug,'owner_id',l.owner_id,'service',l.service,'status',l.status,'title',l.title,'description',l.description,'rules',l.rules,'mode',l.pricing_mode,
    'base_price_bani',l.base_price_bani,'extra_pet_bani',l.extra_pet_bani,'late_pickup_after',to_char(l.late_pickup_after,'HH24:MI'),'late_pickup_bani',l.late_pickup_bani,'duration_min',l.duration_min,
    'long_duration_min',l.long_duration_min,'long_price_bani',l.long_price_bani,'radius_km',l.radius_km,'species',l.species,'dog_sizes',l.dog_sizes,'max_pets',l.max_pets,'home_type',l.home_type,
    'fenced_yard',l.fenced_yard,'has_own_pets',l.has_own_pets,'has_children',l.has_children,'smoke_free',l.smoke_free,'min_notice_hours',l.min_notice_hours,'cancel_policy',l.cancel_policy,
    'checkin_from',to_char(l.checkin_from,'HH24:MI'),'checkout_until',to_char(l.checkout_until,'HH24:MI'),'updated_at',l.updated_at,
    'place',(select jsonb_build_object('id',p.id,'label',p.label,'name',p.name,'county',p.county_code,'lat',(private.fuzzy(l.id,p.lat,p.lon)).lat,'lon',(private.fuzzy(l.id,p.lat,p.lon)).lon) from public.places p where p.id = l.place_id),
    'photos',(select coalesce(jsonb_agg(jsonb_build_object('path',ph.path,'alt',ph.alt) order by ph.position, ph.created_at),'[]') from public.listing_photos ph where ph.listing_id = l.id),
    'specials',(select coalesce(jsonb_agg(jsonb_build_object('start_date',sp.start_date,'end_date',sp.end_date,'price_bani',sp.price_bani,'label',sp.label) order by sp.start_date),'[]') from public.listing_special_prices sp where sp.listing_id = l.id and sp.end_date >= current_date)) $$;

create function public.get_listing(p_slug text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare l public.listings; pr public.profiles; st public.sitter_settings; v_today date := (now() at time zone 'Europe/Bucharest')::date;
begin
  select * into l from public.listings where slug = p_slug;
  if l.id is null then return null; end if;
  select * into pr from public.profiles where id = l.owner_id;
  if not (l.status = 'approved' and pr.status = 'active') and l.owner_id is distinct from auth.uid() and not private.is_moderator() then return null; end if;
  select * into st from public.sitter_settings where user_id = l.owner_id;
  return private.listing_json(l) || jsonb_build_object(
    'sitter', jsonb_build_object('id',pr.id,'first_name',pr.first_name,'bio',pr.bio,'photo',pr.photo_path,'approved',pr.approved_at is not null,'since',pr.created_at,'demo',pr.is_demo,
       'provider_type',st.provider_type,'experience_years',st.experience_years,'experience_text',st.experience_text,'calendar_confirmed_at',st.calendar_confirmed_at) || private.sitter_stats(pr.id),
    'is_mine', l.owner_id is not distinct from auth.uid(),
    'favorite', exists(select 1 from public.favorites f where f.user_id = auth.uid() and f.listing_id = l.id),
    'reviews', (select coalesce(jsonb_agg(x order by x->>'at' desc),'[]') from (select jsonb_build_object('id',r.id,'rating',r.rating,'body',r.body,'at',r.published_at,'author',a.first_name,'service',(select service from public.listings where id = r.listing_id)) x
       from public.reviews r join public.profiles a on a.id = r.author_id where r.target_id = l.owner_id and r.direction = 'owner_to_sitter' and r.published_at is not null and r.hidden_at is null order by r.published_at desc limit 20) z),
    'others', (select coalesce(jsonb_agg(jsonb_build_object('slug',o.slug,'service',o.service,'title',o.title,'mode',o.pricing_mode,'base_price_bani',o.base_price_bani,'duration_min',o.duration_min)),'[]') from public.listings o where o.owner_id = l.owner_id and o.id <> l.id and o.status = 'approved'),
    'closed_days', (select coalesce(jsonb_agg(to_char(d,'YYYY-MM-DD')),'[]') from generate_series(v_today::timestamp, (v_today+89)::timestamp, interval '1 day') d
       where not coalesce((private.day_window(l.owner_id, d::date)).open,false)
         or (l.service in ('boarding','day_care','house_sitting') and private.day_full(l.owner_id, l.service, d::date))));
end $$;

create function private.day_full(p_sitter uuid, p_service text, d date) returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.booking_slots x where x.sitter_id = p_sitter and x.during @> ((d + time '23:30') at time zone 'Europe/Bucharest')
      and (x.grp = 'away' or (p_service = 'house_sitting' and x.grp = 'home')))
    or (p_service <> 'house_sitting' and coalesce((select sum(pets) from public.booking_slots x where x.sitter_id = p_sitter and x.grp = 'home'
      and x.during && tstzrange((d + time '12:00') at time zone 'Europe/Bucharest', (d + time '20:00') at time zone 'Europe/Bucharest')),0) >= (select home_capacity from public.sitter_settings where user_id = p_sitter)) $$;
