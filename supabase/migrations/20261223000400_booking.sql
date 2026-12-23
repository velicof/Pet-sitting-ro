-- Rezervări: o singură mașină de stări pentru cererea directă și pentru ofertele la o cerere publică.
create function private.emit(p_topic text, p_event text, p_payload jsonb default '{}') returns void language plpgsql security definer set search_path = '' as $$
begin perform realtime.send(p_payload, p_event, p_topic, true); exception when others then null; end $$;

create function private.notify(p_user uuid, p_kind text, p_title text, p_body text, p_href text, p_key text, p_email boolean default true) returns void
language plpgsql security definer set search_path = '' as $$
declare v bigint;
begin
  insert into public.notifications(user_id,kind,title,body,href,dedupe_key) values (p_user,p_kind,p_title,p_body,p_href,p_key)
    on conflict (user_id, dedupe_key) do nothing returning id into v;
  if v is null then return; end if;
  if p_email and exists(select 1 from public.profile_private where user_id = p_user and email_notifications) then
    insert into private.email_outbox(notification_id) values (v) on conflict do nothing; end if;
  perform private.emit('user:'||p_user, 'notification', jsonb_build_object('id', v));
end $$;

create function private.audit(p_action text, p_entity text, p_id text, p_reason text default '', p_data jsonb default '{}') returns void language sql security definer set search_path = '' as $$
  insert into public.audit_events(actor_id, action, entity, entity_id, reason, data) values (auth.uid(), p_action, p_entity, p_id, p_reason, p_data) $$;

create function private.sysmsg(p_booking uuid, p_text text) returns void language sql security definer set search_path = '' as $$
  insert into public.messages(booking_id, sender_id, client_key, kind, body) values (p_booking, null, gen_random_uuid(), 'system', p_text) $$;

create function private.is_party(p_booking uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.bookings where id = p_booking and auth.uid() in (owner_id, sitter_id)) $$;

-- Detaliile private sunt deschise de la confirmare până la 48 h după finalizare. Anularea închide accesul imediat.
create function private.private_open(b public.bookings) returns boolean language sql stable set search_path = '' as $$
  select b.status in ('confirmed','in_progress') or (b.status = 'completed' and b.completed_at > now() - interval '48 hours') $$;
create function private.can_open_private(p_booking uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.bookings b where b.id = p_booking and auth.uid() in (b.owner_id, b.sitter_id) and private.private_open(b)) $$;
-- Jurnalul și fotografiile din jurnal: proprietarul le păstrează, îngrijitorul 30 de zile după finalizare.
create function private.can_see_journal(p_booking uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.bookings b where b.id = p_booking and b.status in ('confirmed','in_progress','completed')
    and (b.owner_id = auth.uid() or (b.sitter_id = auth.uid() and (b.completed_at is null or b.completed_at > now() - interval '30 days')))) $$;
create function private.can_see_pet(p_pet uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.pets where id = p_pet and owner_id = auth.uid())
    or exists(select 1 from public.bookings b where b.sitter_id = auth.uid() and b.pet_ids @> array[p_pet] and (b.status = 'requested' or private.private_open(b))) $$;
create function private.can_see_pet_private(p_pet uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.pets where id = p_pet and owner_id = auth.uid())
    or exists(select 1 from public.bookings b where b.sitter_id = auth.uid() and b.pet_ids @> array[p_pet] and private.private_open(b)) $$;

create function private.lock_booking(p_id uuid, out b public.bookings) language plpgsql security definer set search_path = '' as $$
declare v_req uuid; me uuid := auth.uid();
begin
  if me is null then perform private.fail('neautentificat'); end if;
  select request_id into v_req from public.bookings where id = p_id and me in (owner_id, sitter_id);
  if not found then perform private.fail('rezervare_inexistenta'); end if;
  if v_req is not null then perform 1 from public.care_requests where id = v_req for update; end if;
  select x.* into b from public.bookings x where id = p_id for update;
  if b.status = 'requested' and b.expires_at <= now() then perform private.fail('cerere_expirata'); end if;
end $$;

create function private.check_pets(p_owner uuid, p_ids uuid[]) returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if p_ids is null or cardinality(p_ids) not between 1 and 6 then perform private.fail('animal_lipsa'); end if;
  if (select count(distinct id) from public.pets where id = any(p_ids) and owner_id = p_owner and archived_at is null) <> cardinality(p_ids) then perform private.fail('animal_invalid'); end if;
end $$;

-- Tarifele aplicabile: cele curente din anunț la negociere, cele convenite la modificarea unei rezervări confirmate.
create function private.booking_rates(b public.bookings, p_change boolean, out l public.listings, out v_special jsonb) language plpgsql stable security definer set search_path = '' as $$
declare t jsonb;
begin
  select * into l from public.listings where id = b.listing_id;
  if p_change then
    -- Modificările se calculează cu tarifele convenite, nu cu cele actuale din profil.
    select rules_snapshot->'tariff' into t from public.proposals where booking_id = b.id and version = b.version;
    l.pricing_mode := t->>'mode'; l.base_price_bani := (t->>'base')::int; l.extra_pet_bani := (t->>'extra')::int; l.late_pickup_after := (t->>'late_after')::time; l.late_pickup_bani := (t->>'late')::int;
    l.duration_min := (t->>'dur')::int; l.long_duration_min := (t->>'long_dur')::int; l.long_price_bani := (t->>'long')::int; v_special := t->'specials';
  else
    select coalesce(jsonb_agg(jsonb_build_object('start_date',start_date,'end_date',end_date,'price_bani',price_bani,'label',label)),'[]') into v_special from public.listing_special_prices where listing_id = l.id;
  end if;
end $$;

create function private.add_proposal(b public.bookings, p_kind text, p_author uuid, p_schedule jsonb, p_pets uuid[], p_override jsonb, p_note text, p_key uuid, p_author_accepts boolean) returns public.proposals
language plpgsql security definer set search_path = '' as $$
declare l public.listings; q jsonb; v public.proposals; rq public.care_requests; i text; t jsonb; v_special jsonb; rr record;
begin
  select * into rr from private.booking_rates(b, p_kind = 'change'); l := rr.l; v_special := rr.v_special;
  t := jsonb_build_object('mode',l.pricing_mode,'base',l.base_price_bani,'extra',l.extra_pet_bani,'late_after',l.late_pickup_after,'late',l.late_pickup_bani,'dur',l.duration_min,'long_dur',l.long_duration_min,'long',l.long_price_bani,'specials',v_special);
  perform private.check_pets(b.owner_id, p_pets);
  i := private.fit_issue(l, private.pets_brief(p_pets)); if i is not null then perform private.fail(i); end if;
  -- Un anunț gratuit rămâne gratuit pentru cererile directe.
  if b.request_id is null and l.pricing_mode = 'GRATUIT' and p_override->>'mode' = 'CU_TARIF' then perform private.fail('anunt_gratuit'); end if;
  q := private.compute_quote(l, p_schedule, cardinality(p_pets), p_override, v_special);
  if (q->>'starts_at')::timestamptz < now() - interval '1 hour' and p_kind <> 'change' then perform private.fail('data_trecuta'); end if;
  if b.request_id is not null then
    select * into rq from public.care_requests where id = b.request_id;
    if rq.budget_mode = 'DOAR_GRATUIT' and q->>'mode' <> 'GRATUIT' then perform private.fail('doar_gratuit'); end if;
    if rq.budget_mode = 'BUGET' and (q->>'total_bani')::int > rq.budget_bani and p_kind <> 'change' then perform private.fail('peste_buget'); end if;
  end if;
  update public.proposals set status = 'superseded' where booking_id = b.id and status = 'active';
  insert into public.proposals(booking_id, version, kind, author_id, client_key, schedule, pet_ids, pets_snapshot, quote, override, rules_snapshot, pricing_mode, total_bani, note, owner_accepted_at, sitter_accepted_at)
  values (b.id, coalesce((select max(version) from public.proposals where booking_id = b.id),0)+1, p_kind, p_author, p_key, p_schedule, p_pets,
    (select jsonb_agg(jsonb_build_object('id',id,'name',name,'species',species) order by name) from public.pets where id = any(p_pets)), q, coalesce(p_override,'{}'),
    jsonb_build_object('title',l.title,'rules',l.rules,'cancel_policy',l.cancel_policy,'tariff',t), q->>'mode', (q->>'total_bani')::int, coalesce(p_note,''),
    case when p_author_accepts and p_author = b.owner_id then now() end, case when p_author_accepts and p_author = b.sitter_id then now() end)
  returning * into v;
  return v;
end $$;

create function private.reserve(b public.bookings, p public.proposals) returns void language plpgsql security definer set search_path = '' as $$
declare i text; g text := private.slot_group(b.service); x uuid; cn text;
begin
  perform pg_advisory_xact_lock(hashtextextended(b.sitter_id::text, 7));
  i := private.availability_issue(b.sitter_id, b.service, p.schedule, cardinality(p.pet_ids), b.id);
  if i is not null then perform private.fail(i); end if;
  delete from public.booking_slots where booking_id = b.id; delete from public.pet_slots where booking_id = b.id;
  insert into public.booking_slots(booking_id, sitter_id, grp, during, pets) select b.id, b.sitter_id, g, r.during, cardinality(p.pet_ids) from private.schedule_ranges(b.service, p.schedule) r;
  for x in select unnest(p.pet_ids) order by 1 loop
    insert into public.pet_slots(booking_id, pet_id, during) select b.id, x, r.during from private.schedule_ranges(b.service, p.schedule) r; end loop;
exception when exclusion_violation then get stacked diagnostics cn = constraint_name;
  perform private.fail(case when cn = 'pet_exclusive' then 'animal_ocupat' else 'loc_ocupat' end);
end $$;

create function private.lei(p int) returns text language sql immutable as $$
  select case when p = 0 then '0 lei' when p % 100 = 0 then (p/100)::text || ' lei' else replace(to_char(p/100.0,'FM999999990.00'),'.',',') || ' lei' end $$;

create function private.finalize(b public.bookings, p public.proposals) returns void language plpgsql security definer set search_path = '' as $$
declare o record; v_first boolean := b.status = 'requested'; href text := '/rezervari/'||b.id;
begin
  if v_first and b.request_id is not null and (select status from public.care_requests where id = b.request_id) <> 'open' then perform private.fail('cerere_inchisa'); end if;
  perform private.reserve(b, p);
  update public.proposals set status = 'accepted' where id = p.id;
  update public.bookings set status = case when v_first then 'confirmed' else status end, version = p.version, pet_ids = p.pet_ids, starts_at = (p.quote->>'starts_at')::timestamptz,
    ends_at = (p.quote->>'ends_at')::timestamptz, total_bani = p.total_bani, confirmed_at = coalesce(confirmed_at, now()), updated_at = now() where id = b.id;
  if v_first then
    insert into public.booking_handover(booking_id, owner_phone, sitter_phone) values (b.id, '', '') on conflict do nothing;
    if b.request_id is not null then
      update public.care_requests set status = 'matched' where id = b.request_id;
      for o in update public.bookings set status = 'closed', closed_at = now(), closed_reason = 'Proprietarul a ales altă ofertă.', updated_at = now()
        where request_id = b.request_id and id <> b.id and status = 'requested' returning id, sitter_id loop
        perform private.notify(o.sitter_id, 'offer_closed', 'O cerere s-a închis', 'Proprietarul a ales altă ofertă. Mulțumim că ai răspuns.', '/rezervari/'||o.id, 'closed:'||o.id);
        perform private.emit('booking:'||o.id, 'changed');
      end loop;
    end if;
    perform private.sysmsg(b.id, 'Rezervare confirmată de ambele părți. '||case when p.total_bani = 0 then 'Ajutor gratuit, total 0 lei.' else 'Total de plătit direct îngrijitorului: '||private.lei(p.total_bani)||'.' end);
    perform private.notify(b.owner_id, 'confirmed', 'Rezervare confirmată', 'Completează detaliile de predare și planul de urgență.', href, 'confirmed:'||b.id||':'||p.version);
    perform private.notify(b.sitter_id, 'confirmed', 'Rezervare confirmată', 'Vezi programul și detaliile de predare.', href, 'confirmed:'||b.id||':'||p.version);
  else
    perform private.sysmsg(b.id, 'Modificarea a fost aprobată de ambele părți. Total: '||private.lei(p.total_bani)||'.');
    perform private.notify(b.owner_id, 'changed', 'Rezervare modificată', 'Noua versiune este valabilă.', href, 'changed:'||b.id||':'||p.version);
    perform private.notify(b.sitter_id, 'changed', 'Rezervare modificată', 'Noua versiune este valabilă.', href, 'changed:'||b.id||':'||p.version);
  end if;
end $$;

create function private.new_booking(p_key uuid, p_listing public.listings, p_owner uuid, p_sitter uuid, p_request uuid, p_schedule jsonb, p_pets uuid[], p_override jsonb, p_message text, p_rebook uuid, p_accept boolean) returns uuid
language plpgsql security definer set search_path = '' as $$
declare b public.bookings; p public.proposals; me uuid := auth.uid(); v_start timestamptz; v_end timestamptz; other uuid;
begin
  select min(starts_at), max(ends_at) into v_start, v_end from private.schedule_units(p_listing.service, p_schedule);
  if v_start is null then perform private.fail('program_gol'); end if;
  insert into public.bookings(client_key, created_by, owner_id, sitter_id, listing_id, service, request_id, rebook_of, pet_ids, starts_at, ends_at, expires_at, is_demo)
  values (p_key, me, p_owner, p_sitter, p_listing.id, p_listing.service, p_request, p_rebook, p_pets, v_start, v_end, greatest(least(now() + interval '7 days', v_start), now() + interval '2 hours'),
    (select bool_or(is_demo) from public.profiles where id in (p_owner, p_sitter))) returning * into b;
  p := private.add_proposal(b, case when p_accept then 'offer' else 'initial' end, me, p_schedule, p_pets, p_override, '', p_key, p_accept);
  update public.bookings set version = p.version, total_bani = p.total_bani where id = b.id;
  other := case when me = p_owner then p_sitter else p_owner end;
  if btrim(coalesce(p_message,'')) <> '' then insert into public.messages(booking_id, sender_id, client_key, body) values (b.id, me, p_key, btrim(p_message)); end if;
  if p_request is null then perform private.notify(other, 'request', 'Ai o cerere nouă', 'Vezi datele și răspunde proprietarului.', '/rezervari/'||b.id, 'request:'||b.id);
  else perform private.notify(other, 'offer', 'Ai primit o ofertă', 'Compară ofertele primite pentru cererea ta.', '/cereri/'||p_request, 'offer:'||b.id); end if;
  return b.id;
end $$;

create function public.send_booking_request(p_key uuid, p_listing uuid, p_schedule jsonb, p_pets uuid[], p_message text default '', p_rebook uuid default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.require_active(); l public.listings; v uuid; i text;
begin
  select id into v from public.bookings where created_by = me and client_key = p_key; if v is not null then return v; end if;
  perform private.rate_limit('request', 15, interval '1 hour');
  if not exists(select 1 from public.profile_private where user_id = me and adult_declared_at is not null) then perform private.fail('declara_varsta'); end if;
  select x.* into l from public.listings x join public.profiles p on p.id = x.owner_id and p.status = 'active' where x.id = p_listing and x.status = 'approved';
  if l.id is null then perform private.fail('anunt_indisponibil'); end if;
  if l.owner_id = me then perform private.fail('propriul_anunt'); end if;
  if private.blocked_between(me, l.owner_id) then perform private.fail('contact_blocat'); end if;
  perform private.check_pets(me, p_pets);
  i := private.listing_quote_result(l, p_schedule, private.pets_brief(p_pets), cardinality(p_pets))->>'issue'; if i is not null then perform private.fail(i); end if;
  if p_rebook is not null and not exists(select 1 from public.bookings where id = p_rebook and owner_id = me and sitter_id = l.owner_id) then p_rebook := null; end if;
  return private.new_booking(p_key, l, me, l.owner_id, null, p_schedule, p_pets, '{}', p_message, p_rebook, false);
exception when unique_violation then
  select id into v from public.bookings where created_by = me and client_key = p_key; if v is null then raise; end if; return v;
end $$;

create function public.send_offer(p_key uuid, p_request uuid, p_listing uuid, p_override jsonb, p_message text default '') returns uuid language plpgsql security definer set search_path = '' as $$
declare me uuid := private.require_active(); r public.care_requests; l public.listings; v uuid; i text;
begin
  select id into v from public.bookings where created_by = me and client_key = p_key; if v is not null then return v; end if;
  perform private.rate_limit('offer', 30, interval '1 hour');
  if not exists(select 1 from public.profile_private where user_id = me and adult_declared_at is not null) then perform private.fail('declara_varsta'); end if;
  select * into r from public.care_requests where id = p_request for update;
  if r.id is null or r.status <> 'open' then perform private.fail('cerere_inchisa'); end if;
  if r.expires_at <= now() then perform private.fail('cerere_expirata'); end if;
  if r.owner_id = me then perform private.fail('propria_cerere'); end if;
  if private.blocked_between(me, r.owner_id) then perform private.fail('contact_blocat'); end if;
  if (select status from public.profiles where id = r.owner_id) <> 'active' then perform private.fail('cerere_inchisa'); end if;
  select * into l from public.listings where id = p_listing and owner_id = me and status = 'approved' and service = r.service;
  if l.id is null then perform private.fail('anunt_necesar'); end if;
  if exists(select 1 from public.bookings where request_id = r.id and sitter_id = me and status = 'requested') then perform private.fail('oferta_existenta'); end if;
  if p_override->>'mode' is null then perform private.fail('pret_invalid'); end if;
  i := private.availability_issue(me, r.service, r.schedule, cardinality(r.pet_ids)); if i is not null then perform private.fail(i); end if;
  return private.new_booking(p_key, l, r.owner_id, me, r.id, r.schedule, r.pet_ids, p_override, p_message, null, true);
end $$;

-- Previzualizare fără salvare: aceleași tarife și reguli ca la trimiterea propunerii.
create function public.preview_proposal(p_booking uuid, p_schedule jsonb, p_pets uuid[], p_override jsonb default '{}') returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare b public.bookings; r record; o jsonb := coalesce(p_override,'{}'); q jsonb; i text;
begin
  select * into b from public.bookings where id = p_booking and auth.uid() in (owner_id, sitter_id); if b.id is null then perform private.fail('rezervare_inexistenta'); end if;
  perform private.check_pets(b.owner_id, p_pets);
  if b.status <> 'requested' and o = '{}'::jsonb then select override into o from public.proposals where booking_id = b.id and version = b.version; end if;
  select * into r from private.booking_rates(b, b.status <> 'requested');
  q := private.compute_quote(r.l, p_schedule, cardinality(p_pets), o, r.v_special);
  i := coalesce(private.fit_issue(r.l, private.pets_brief(p_pets)), private.availability_issue(b.sitter_id, b.service, p_schedule, cardinality(p_pets), b.id));
  return jsonb_build_object('quote', q, 'issue', i);
end $$;
create function public.preview_offer(p_request uuid, p_listing uuid, p_override jsonb) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare r public.care_requests; l public.listings;
begin
  select * into r from public.care_requests where id = p_request and status = 'open'; select * into l from public.listings where id = p_listing and owner_id = auth.uid() and status = 'approved' and service = r.service;
  if r.id is null or l.id is null then perform private.fail('anunt_necesar'); end if;
  return jsonb_build_object('quote', private.compute_quote(l, r.schedule, cardinality(r.pet_ids), p_override));
end $$;

create function public.propose(p_booking uuid, p_base int, p_schedule jsonb, p_pets uuid[], p_override jsonb, p_note text, p_key uuid) returns int language plpgsql security definer set search_path = '' as $$
declare me uuid := private.require_active(); b public.bookings; p public.proposals; other uuid; v_kind text; v_last int; cur public.proposals; o jsonb := coalesce(p_override,'{}');
begin
  b := private.lock_booking(p_booking);
  select version into v_last from public.proposals where booking_id = b.id and client_key = p_key; if v_last is not null then return v_last; end if;
  if b.status not in ('requested','confirmed','in_progress') then perform private.fail('stare_nepermisa'); end if;
  select max(version) into v_last from public.proposals where booking_id = b.id; if v_last <> p_base then perform private.fail('versiune_schimbata'); end if;
  perform private.rate_limit('propose', 40, interval '1 hour');
  other := case when me = b.owner_id then b.sitter_id else b.owner_id end;
  if b.status = 'requested' and private.blocked_between(b.owner_id, b.sitter_id) then perform private.fail('contact_blocat'); end if;
  v_kind := case when b.status = 'requested' then 'offer' else 'change' end;
  select * into cur from public.proposals where booking_id = b.id and version = b.version;
  if v_kind = 'change' and o = '{}'::jsonb then
    o := cur.override; -- tariful negociat rămâne valabil
  end if;
  p := private.add_proposal(b, v_kind, me, p_schedule, p_pets, o, p_note, p_key, true);
  if v_kind = 'offer' then
    update public.bookings set version = p.version, pet_ids = p.pet_ids, total_bani = p.total_bani, starts_at = (p.quote->>'starts_at')::timestamptz, ends_at = (p.quote->>'ends_at')::timestamptz,
      expires_at = greatest(least(now()+interval '7 days',(p.quote->>'starts_at')::timestamptz), now()+interval '2 hours'), first_sitter_reply_at = case when me = b.sitter_id then coalesce(first_sitter_reply_at, now()) else first_sitter_reply_at end, updated_at = now() where id = b.id;
  end if;
  perform private.sysmsg(b.id, case when v_kind='offer' then 'Ofertă nouă' else 'Propunere de modificare' end||' (versiunea '||p.version||'): '||case when p.total_bani = 0 then 'ajutor gratuit, 0 lei' else private.lei(p.total_bani) end||'. Este nevoie de acordul celeilalte părți.');
  perform private.notify(other, 'proposal', case when v_kind='offer' then 'Ofertă actualizată' else 'Propunere de modificare' end, 'Verifică noua versiune înainte să accepți.', '/rezervari/'||b.id, 'proposal:'||b.id||':'||p.version);
  perform private.emit('booking:'||b.id, 'changed');
  return p.version;
end $$;

create function public.accept_proposal(p_booking uuid, p_version int) returns text language plpgsql security definer set search_path = '' as $$
declare me uuid := private.require_active(); b public.bookings; p public.proposals; other uuid;
begin
  b := private.lock_booking(p_booking); other := case when me = b.owner_id then b.sitter_id else b.owner_id end;
  select * into p from public.proposals where booking_id = b.id and version = p_version;
  if p.id is null then perform private.fail('versiune_schimbata'); end if;
  if p.status = 'accepted' and b.version = p.version and b.status in ('confirmed','in_progress') then return b.status; end if;
  if b.status not in ('requested','confirmed','in_progress') then perform private.fail('stare_nepermisa'); end if;
  if p.status <> 'active' then perform private.fail('versiune_schimbata'); end if;
  if (b.status = 'requested') <> (p.kind <> 'change') then perform private.fail('stare_nepermisa'); end if;
  if (select status from public.profiles where id = other) <> 'active' then perform private.fail('cont_suspendat_partener'); end if;
  if b.status = 'requested' and private.blocked_between(b.owner_id, b.sitter_id) then perform private.fail('contact_blocat'); end if;
  if b.status = 'requested' and (p.quote->>'starts_at')::timestamptz < now() - interval '1 hour' then perform private.fail('data_trecuta'); end if;
  if not exists(select 1 from public.profile_private where user_id = me and adult_declared_at is not null) then perform private.fail('declara_varsta'); end if;
  update public.proposals set owner_accepted_at = case when me = b.owner_id then coalesce(owner_accepted_at, now()) else owner_accepted_at end,
    sitter_accepted_at = case when me = b.sitter_id then coalesce(sitter_accepted_at, now()) else sitter_accepted_at end where id = p.id returning * into p;
  if me = b.sitter_id then update public.bookings set first_sitter_reply_at = coalesce(first_sitter_reply_at, now()) where id = b.id; end if;
  if p.owner_accepted_at is not null and p.sitter_accepted_at is not null then
    perform private.finalize(b, p);
  else
    perform private.notify(other, 'awaiting', 'Se așteaptă confirmarea ta', 'Cealaltă parte a acceptat versiunea curentă.', '/rezervari/'||b.id, 'awaiting:'||b.id||':'||p.version);
    perform private.sysmsg(b.id, case when me = b.owner_id then 'Proprietarul' else 'Îngrijitorul' end||' a acceptat versiunea '||p.version||'. Mai este nevoie de un acord.');
  end if;
  perform private.emit('booking:'||b.id, 'changed');
  return (select status from public.bookings where id = b.id);
end $$;

create function public.reject_change(p_booking uuid, p_version int) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); b public.bookings; p public.proposals;
begin
  b := private.lock_booking(p_booking);
  select * into p from public.proposals where booking_id = b.id and version = p_version;
  if p.kind is distinct from 'change' or p.status <> 'active' then perform private.fail('versiune_schimbata'); end if;
  update public.proposals set status = 'rejected' where id = p.id;
  perform private.sysmsg(b.id, 'Modificarea nu a fost acceptată. Rezervarea rămâne neschimbată.');
  if me <> p.author_id then perform private.notify(p.author_id, 'change_rejected', 'Modificarea nu a fost acceptată', 'Rezervarea rămâne valabilă în forma inițială.', '/rezervari/'||b.id, 'chrej:'||p.id); end if;
  perform private.emit('booking:'||b.id, 'changed');
end $$;

create function public.cancel_booking(p_booking uuid, p_reason text) returns text language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); b public.bookings; other uuid; st text; who text;
begin
  b := private.lock_booking(p_booking); other := case when me = b.owner_id then b.sitter_id else b.owner_id end;
  if b.status in ('cancelled','declined','withdrawn') then return b.status; end if;
  if b.status not in ('requested','confirmed') then perform private.fail('stare_nepermisa'); end if;
  if b.status = 'confirmed' and char_length(btrim(coalesce(p_reason,''))) < 3 then perform private.fail('motiv_necesar'); end if;
  st := case when b.status = 'confirmed' then 'cancelled' when (me = b.sitter_id) = (b.request_id is null) then 'declined' else 'withdrawn' end;
  update public.bookings set status = st, closed_by = me, closed_reason = left(btrim(coalesce(p_reason,'')),600), closed_at = now(), updated_at = now(),
    first_sitter_reply_at = case when me = sitter_id then coalesce(first_sitter_reply_at, now()) else first_sitter_reply_at end where id = b.id;
  delete from public.booking_slots where booking_id = b.id; delete from public.pet_slots where booking_id = b.id;
  update public.booking_handover set address = '', owner_phone = '', sitter_phone = '', emergency_plan = '', notes = '' where booking_id = b.id;
  update public.proposals set status = 'superseded' where booking_id = b.id and status = 'active';
  who := case when me = b.owner_id then 'proprietar' else 'îngrijitor' end;
  perform private.sysmsg(b.id, case st when 'cancelled' then 'Rezervarea a fost anulată de '||who||'. Detaliile private nu mai sunt accesibile.' when 'declined' then 'Cererea a fost refuzată.' else 'Cererea a fost retrasă.' end);
  perform private.notify(other, st, case st when 'cancelled' then 'Rezervare anulată' when 'declined' then 'Cerere refuzată' else 'Cerere retrasă' end,
    case when st='cancelled' and me = b.sitter_id then 'Poți relua căutarea sau republica cererea.' else 'Vezi detaliile în aplicație.' end, '/rezervari/'||b.id, st||':'||b.id);
  perform private.emit('booking:'||b.id, 'changed');
  return st;
end $$;

create function public.start_care(p_booking uuid) returns text language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); b public.bookings;
begin
  b := private.lock_booking(p_booking);
  if me = b.owner_id then
    if b.status not in ('confirmed','in_progress') then perform private.fail('stare_nepermisa'); end if;
    if now() < b.starts_at - interval '24 hours' then perform private.fail('prea_devreme'); end if;
    update public.bookings set received_by_owner_at = coalesce(received_by_owner_at, now()), updated_at = now() where id = b.id;
    if b.received_by_owner_at is null then perform private.sysmsg(b.id, 'Proprietarul a confirmat predarea.'); end if;
  else
    if b.status = 'in_progress' then return b.status; end if;
    if b.status <> 'confirmed' then perform private.fail('stare_nepermisa'); end if;
    if now() < b.starts_at - interval '24 hours' then perform private.fail('prea_devreme'); end if;
    if now() > b.ends_at + interval '3 days' then perform private.fail('data_trecuta'); end if;
    update public.bookings set status = 'in_progress', started_at = now(), updated_at = now() where id = b.id;
    insert into public.care_entries(booking_id, author_id, client_key, kind) values (b.id, me, gen_random_uuid(), 'start');
    perform private.sysmsg(b.id, 'Îngrijitorul a confirmat primirea. Îngrijirea a început.');
    perform private.notify(b.owner_id, 'started', 'Îngrijirea a început', 'Urmărește jurnalul în aplicație.', '/rezervari/'||b.id, 'started:'||b.id);
  end if;
  perform private.emit('booking:'||b.id, 'changed');
  return (select status from public.bookings where id = b.id);
end $$;

create function public.finish_care(p_booking uuid, p_unilateral boolean default false) returns text language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); b public.bookings; other uuid; both_ok boolean;
begin
  b := private.lock_booking(p_booking); other := case when me = b.owner_id then b.sitter_id else b.owner_id end;
  if b.status = 'completed' then return b.status; end if;
  if b.status <> 'in_progress' then perform private.fail('stare_nepermisa'); end if;
  if me = b.sitter_id and b.sitter_finished_at is null then
    insert into public.care_entries(booking_id, author_id, client_key, kind) values (b.id, me, gen_random_uuid(), 'final');
    perform private.sysmsg(b.id, 'Îngrijitorul a marcat îngrijirea ca încheiată.');
  elsif me = b.owner_id and b.owner_finished_at is null then perform private.sysmsg(b.id, 'Proprietarul a confirmat încheierea îngrijirii.'); end if;
  update public.bookings set sitter_finished_at = case when me = sitter_id then coalesce(sitter_finished_at, now()) else sitter_finished_at end,
    owner_finished_at = case when me = owner_id then coalesce(owner_finished_at, now()) else owner_finished_at end, updated_at = now() where id = b.id returning * into b;
  both_ok := b.sitter_finished_at is not null and b.owner_finished_at is not null;
  if not both_ok and p_unilateral then
    if now() < greatest(b.ends_at, coalesce(b.sitter_finished_at, b.owner_finished_at)) + interval '48 hours' then perform private.fail('asteapta_48h'); end if;
    if exists(select 1 from public.cases where booking_id = b.id and kind = 'incident' and status <> 'resolved') then perform private.fail('incident_deschis'); end if;
  end if;
  if both_ok or p_unilateral then
    update public.bookings set status = 'completed', completed_at = now(), completion_mode = case when both_ok then 'bilateral' else 'unilateral' end where id = b.id;
    delete from public.booking_slots where booking_id = b.id; delete from public.pet_slots where booking_id = b.id;
    update public.proposals set status = 'rejected' where booking_id = b.id and status = 'active';
    perform private.sysmsg(b.id, 'Îngrijire finalizată. Aveți 14 zile pentru recenzii.');
    perform private.notify(b.owner_id, 'completed', 'Îngrijire finalizată', 'Lasă o recenzie sau rezervă din nou.', '/rezervari/'||b.id, 'completed:'||b.id);
    perform private.notify(b.sitter_id, 'completed', 'Îngrijire finalizată', 'Lasă feedback proprietarului.', '/rezervari/'||b.id, 'completed:'||b.id);
  else perform private.notify(other, 'finish_wait', 'Confirmă încheierea îngrijirii', 'Cealaltă parte a marcat îngrijirea ca încheiată.', '/rezervari/'||b.id, 'finish:'||b.id); end if;
  perform private.emit('booking:'||b.id, 'changed');
  return (select status from public.bookings where id = b.id);
end $$;

create function public.report_no_show(p_booking uuid, p_details text) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); b public.bookings; other uuid;
begin
  b := private.lock_booking(p_booking); other := case when me = b.owner_id then b.sitter_id else b.owner_id end;
  if b.status <> 'confirmed' then perform private.fail('stare_nepermisa'); end if;
  if now() < b.starts_at + interval '1 hour' then perform private.fail('prea_devreme'); end if;
  update public.bookings set status = 'no_show', closed_by = me, closed_at = now(), closed_reason = left(coalesce(p_details,''),600), updated_at = now() where id = b.id;
  delete from public.booking_slots where booking_id = b.id; delete from public.pet_slots where booking_id = b.id;
  insert into public.cases(kind, reporter_id, target_type, target_id, booking_id, reason, details, is_demo, place_id) values ('incident', me, 'booking', b.id, b.id, 'neprezentare', left(coalesce(p_details,''),3000), b.is_demo, (select place_id from public.listings where id = b.listing_id));
  perform private.sysmsg(b.id, 'A fost semnalată o neprezentare. Un moderator va analiza situația.');
  perform private.notify(other, 'no_show', 'A fost semnalată o neprezentare', 'Dacă nu este corect, trimite versiunea ta din pagina rezervării.', '/rezervari/'||b.id, 'noshow:'||b.id);
  perform private.emit('booking:'||b.id, 'changed');
end $$;

create function public.send_message(p_booking uuid, p_key uuid, p_body text, p_image text default null) returns bigint language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); b public.bookings; v bigint; other uuid;
begin
  if me is null then perform private.fail('neautentificat'); end if;
  select * into b from public.bookings where id = p_booking and me in (owner_id, sitter_id); if b.id is null then perform private.fail('rezervare_inexistenta'); end if;
  select id into v from public.messages where booking_id = b.id and client_key = p_key; if v is not null then return v; end if;
  other := case when me = b.owner_id then b.sitter_id else b.owner_id end;
  if b.status not in ('confirmed','in_progress') then
    perform private.require_active();
    if private.blocked_between(b.owner_id, b.sitter_id) then perform private.fail('contact_blocat'); end if;
    if not (b.status = 'requested' or (b.status in ('completed','no_show') and coalesce(b.completed_at,b.closed_at) > now() - interval '14 days')) then perform private.fail('conversatie_inchisa'); end if;
  end if;
  perform private.rate_limit('message', 40, interval '1 minute');
  if p_image is not null and p_image not like 'chat/'||b.id||'/%' then perform private.fail('fisier_invalid'); end if;
  insert into public.messages(booking_id, sender_id, client_key, body, image_path) values (b.id, me, p_key, btrim(coalesce(p_body,'')), p_image) on conflict (booking_id, client_key) do nothing returning id into v;
  if v is null then select id into v from public.messages where booking_id = b.id and client_key = p_key; return v; end if;
  if me = b.sitter_id then update public.bookings set first_sitter_reply_at = coalesce(first_sitter_reply_at, now()) where id = b.id; end if;
  insert into public.message_reads values (b.id, me, v) on conflict (booking_id, user_id) do update set last_read_id = greatest(public.message_reads.last_read_id, v);
  -- Cel mult o notificare la 10 minute pentru aceeași conversație.
  perform private.notify(other, 'message', 'Mesaj nou', 'Ai un mesaj necitit într-o conversație.', '/rezervari/'||b.id, 'msg:'||b.id||':'||floor(extract(epoch from now())/600));
  return v;
end $$;

create function private.on_message() returns trigger language plpgsql security definer set search_path = '' as $$
begin perform private.emit('booking:'||new.booking_id, 'message', jsonb_build_object('id', new.id)); return null; end $$;
create trigger messages_emit after insert on public.messages for each row execute function private.on_message();

create function public.mark_read(p_booking uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_party(p_booking) then perform private.fail('rezervare_inexistenta'); end if;
  insert into public.message_reads select p_booking, auth.uid(), coalesce(max(id),0) from public.messages where booking_id = p_booking
    on conflict (booking_id, user_id) do update set last_read_id = greatest(public.message_reads.last_read_id, excluded.last_read_id);
  update public.notifications set read_at = now() where user_id = auth.uid() and read_at is null and href = '/rezervari/'||p_booking;
end $$;

create function public.propose_meeting(p_booking uuid, p_date date, p_time time, p_mode text, p_place text) returns uuid language plpgsql security definer set search_path = '' as $$
declare me uuid := private.require_active(); b public.bookings; v uuid; w timestamptz := (p_date + p_time) at time zone 'Europe/Bucharest';
begin
  b := private.lock_booking(p_booking);
  if b.status not in ('requested','confirmed') then perform private.fail('stare_nepermisa'); end if;
  if b.status = 'requested' and private.blocked_between(b.owner_id, b.sitter_id) then perform private.fail('contact_blocat'); end if;
  if w < now() or w > b.starts_at then perform private.fail('data_intalnire'); end if;
  if p_mode = 'in_persoana' and char_length(btrim(coalesce(p_place,''))) < 3 then perform private.fail('loc_necesar'); end if;
  perform private.rate_limit('meeting', 15, interval '1 hour');
  update public.meetings set status = 'superseded' where booking_id = b.id and status in ('proposed','accepted');
  insert into public.meetings(booking_id, proposed_by, starts_at, mode, place_text) values (b.id, me, w, p_mode, btrim(coalesce(p_place,''))) returning id into v;
  if me = b.sitter_id then update public.bookings set first_sitter_reply_at = coalesce(first_sitter_reply_at, now()) where id = b.id; end if;
  perform private.sysmsg(b.id, 'Propunere de întâlnire de cunoaștere: '||to_char(w at time zone 'Europe/Bucharest','DD.MM.YYYY, HH24:MI')||'. Întâlnirea nu confirmă rezervarea.');
  perform private.notify(case when me = b.owner_id then b.sitter_id else b.owner_id end, 'meeting', 'Propunere de întâlnire', 'Acceptă sau propune altă oră.', '/rezervari/'||b.id, 'meeting:'||v);
  perform private.emit('booking:'||b.id, 'changed'); return v;
end $$;
create function public.answer_meeting(p_meeting uuid, p_accept boolean) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := private.require_active(); m public.meetings; b public.bookings;
begin
  select * into m from public.meetings where id = p_meeting; if m.id is null then perform private.fail('rezervare_inexistenta'); end if;
  b := private.lock_booking(m.booking_id);
  select * into m from public.meetings where id = p_meeting;
  if m.status <> 'proposed' and not (m.status = 'accepted' and not p_accept) then perform private.fail('stare_nepermisa'); end if;
  if p_accept and m.proposed_by = me then perform private.fail('stare_nepermisa'); end if;
  update public.meetings set status = case when p_accept then 'accepted' else 'declined' end where id = m.id;
  if me = b.sitter_id then update public.bookings set first_sitter_reply_at = coalesce(first_sitter_reply_at, now()) where id = b.id; end if;
  perform private.sysmsg(b.id, case when p_accept then 'Întâlnirea a fost acceptată.' else 'Întâlnirea nu mai are loc.' end);
  perform private.notify(case when me = b.owner_id then b.sitter_id else b.owner_id end, 'meeting', case when p_accept then 'Întâlnire acceptată' else 'Întâlnire anulată' end, 'Vezi detaliile în conversație.', '/rezervari/'||b.id, 'meetans:'||m.id||':'||p_accept);
  perform private.emit('booking:'||b.id, 'changed');
end $$;
create function public.toggle_meeting_check(p_booking uuid, p_item text, p_on boolean) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_party(p_booking) then perform private.fail('rezervare_inexistenta'); end if;
  if p_on then insert into public.meeting_checks(booking_id,item,checked_by) values (p_booking,p_item,auth.uid()) on conflict do nothing;
  else delete from public.meeting_checks where booking_id = p_booking and item = p_item; end if;
  perform private.emit('booking:'||p_booking, 'changed');
end $$;

create function public.save_handover(p_booking uuid, p jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); b public.bookings; t text := private.fold(concat_ws(' ', p->>'address', p->>'notes', p->>'emergency_plan'));
begin
  b := private.lock_booking(p_booking);
  if b.status not in ('confirmed','in_progress') then perform private.fail('stare_nepermisa'); end if;
  if t ~ '\y(cod|codul|pin|pinul|parola)\y.{0,25}\y(interfon\w*|alarm\w*|acces\w*|usa|usii|poarta|yala|seif)\y' or t ~ '\y(interfon\w*|alarm\w*)\y.{0,12}[0-9]{3,}' then perform private.fail('cod_acces'); end if;
  insert into public.booking_handover(booking_id) values (b.id) on conflict do nothing;
  if me = b.owner_id then update public.booking_handover set address = left(coalesce(p->>'address',address),300), owner_phone = left(coalesce(p->>'phone',owner_phone),30),
      emergency_plan = left(coalesce(p->>'emergency_plan',emergency_plan),1500), notes = left(coalesce(p->>'notes',notes),1500), updated_at = now() where booking_id = b.id;
  else update public.booking_handover set sitter_phone = left(coalesce(p->>'phone',sitter_phone),30), address = case when b.service in ('boarding','day_care') then left(coalesce(p->>'address',address),300) else address end, updated_at = now() where booking_id = b.id; end if;
  perform private.emit('booking:'||b.id, 'changed');
end $$;

create function public.add_care_entry(p_booking uuid, p_key uuid, p_kind text, p_note text, p_photo text default null) returns bigint language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); b public.bookings; v bigint;
begin
  select * into b from public.bookings where id = p_booking and sitter_id = me; if b.id is null then perform private.fail('rezervare_inexistenta'); end if;
  select id into v from public.care_entries where booking_id = b.id and client_key = p_key; if v is not null then return v; end if;
  if b.status <> 'in_progress' then perform private.fail('stare_nepermisa'); end if;
  if p_kind not in ('hrana','apa','plimbare','litiera','joaca','medicatie','observatie','problema') then perform private.fail('stare_nepermisa'); end if;
  if p_photo is not null and p_photo not like 'journal/'||b.id||'/%' then perform private.fail('fisier_invalid'); end if;
  perform private.rate_limit('journal', 60, interval '1 hour');
  insert into public.care_entries(booking_id, author_id, client_key, kind, note, photo_path) values (b.id, me, p_key, p_kind, btrim(coalesce(p_note,'')), p_photo)
    on conflict (booking_id, client_key) do nothing returning id into v;
  if v is null then select id into v from public.care_entries where booking_id = b.id and client_key = p_key; return v; end if;
  perform private.notify(b.owner_id, 'journal', case when p_kind = 'problema' then 'Îngrijitorul a semnalat o problemă' else 'Noutăți în jurnal' end, 'Deschide jurnalul de îngrijire.', '/rezervari/'||b.id,
    case when p_kind = 'problema' then 'problem:'||v else 'journal:'||b.id||':'||floor(extract(epoch from now())/3600) end);
  perform private.emit('booking:'||b.id, 'changed'); return v;
end $$;

create function private.publish_reviews(p_booking uuid) returns void language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  for r in update public.reviews set published_at = now() where booking_id = p_booking and published_at is null returning * loop
    perform private.notify(r.target_id, 'review', 'Ai o recenzie nouă', 'Recenzia a fost publicată.', '/rezervari/'||r.booking_id, 'review:'||r.id); end loop;
end $$;
create function public.submit_review(p_booking uuid, p_rating int, p_body text) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := private.require_active(); b public.bookings;
begin
  b := private.lock_booking(p_booking);
  if b.status <> 'completed' then perform private.fail('recenzie_nepermisa'); end if;
  if b.completed_at < now() - interval '14 days' then perform private.fail('recenzie_tarzie'); end if;
  if exists(select 1 from public.reviews where booking_id = b.id and author_id = me) then perform private.fail('recenzie_existenta'); end if;
  if p_rating is null or p_rating not between 1 and 5 then perform private.fail('nota_invalida'); end if;
  insert into public.reviews(booking_id, author_id, target_id, listing_id, direction, rating, body, is_demo)
    values (b.id, me, case when me = b.owner_id then b.sitter_id else b.owner_id end, b.listing_id, case when me = b.owner_id then 'owner_to_sitter' else 'sitter_to_owner' end, p_rating, btrim(coalesce(p_body,'')), b.is_demo);
  if (select count(*) from public.reviews where booking_id = b.id) = 2 then perform private.publish_reviews(b.id);
  else perform private.notify(case when me = b.owner_id then b.sitter_id else b.owner_id end, 'review_wait', 'Ai primit o recenzie', 'O vezi după ce lași și tu feedback sau după 14 zile.', '/rezervari/'||b.id, 'reviewwait:'||b.id); end if;
  perform private.emit('booking:'||b.id, 'changed');
end $$;

-- Cereri publice ale proprietarilor
create function public.create_care_request(p_key uuid, p jsonb) returns uuid language plpgsql security definer set search_path = '' as $$
declare me uuid := private.require_active(); v uuid; v_pets uuid[]; s jsonb := p->'schedule'; a timestamptz; z timestamptz; n int; sv text := p->>'service'; r record; pl public.places;
begin
  select id into v from public.care_requests where owner_id = me and client_key = p_key; if v is not null then return v; end if;
  perform private.rate_limit('care_request', 10, interval '1 day');
  if not exists(select 1 from public.profile_private where user_id = me and adult_declared_at is not null) then perform private.fail('declara_varsta'); end if;
  select array_agg(x::uuid) into v_pets from jsonb_array_elements_text(p->'pet_ids') x;
  perform private.check_pets(me, v_pets);
  if sv = 'walking' and exists(select 1 from public.pets where id = any(v_pets) and species <> 'caine') then perform private.fail('specie_neacceptata'); end if;
  select * into pl from public.places where id = (p->>'place_id')::int; if pl.id is null or pl.kind = 'judet' then perform private.fail('zona_necesara'); end if;
  select min(starts_at), max(ends_at), count(*) into a, z, n from private.schedule_units(sv, s);
  if a is null then perform private.fail('program_gol'); end if; if a < now() - interval '1 hour' then perform private.fail('data_trecuta'); end if;
  if p->>'budget_mode' is null or p->>'budget_mode' not in ('DOAR_GRATUIT','BUGET','BUGET_DESCHIS') then perform private.fail('buget_necesar'); end if;
  if p->>'budget_mode' = 'BUGET' and coalesce((p->>'budget_bani')::int,0) < 100 then perform private.fail('buget_necesar'); end if;
  insert into public.care_requests(client_key, owner_id, service, place_id, radius_km, schedule, starts_at, ends_at, unit_count, pet_ids, budget_mode, budget_bani, description, is_demo, expires_at)
  values (p_key, me, sv, pl.id, coalesce((p->>'radius_km')::int,5), s, a, z, n, v_pets, p->>'budget_mode', case when p->>'budget_mode'='BUGET' then (p->>'budget_bani')::int end,
    btrim(coalesce(p->>'description','')), (select is_demo from public.profiles where id = me), greatest(least(a, now()+interval '14 days'), now()+interval '1 hour')) returning id into v;
  for r in select distinct l.owner_id from public.listings l join public.places lp on lp.id = l.place_id join public.profiles pr on pr.id = l.owner_id and pr.status='active'
    where l.status = 'approved' and l.service = sv and l.owner_id <> me and private.fit_issue(l, private.pets_brief(v_pets)) is null and not private.blocked_between(me, l.owner_id)
      and pr.is_demo = (select is_demo from public.profiles where id = me) and private.distance_km(pl.lat,pl.lon,lp.lat,lp.lon) <= greatest(l.radius_km, 5) limit 50
  loop perform private.notify(r.owner_id, 'new_request', 'Cerere nouă în zona ta', 'O cerere se potrivește cu serviciile tale.', '/cereri/'||v, 'newreq:'||v); end loop;
  return v;
end $$;

create function public.set_request_status(p_id uuid, p_action text) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := private.require_active(); r public.care_requests; o record;
begin
  select * into r from public.care_requests where id = p_id and owner_id = me for update; if r.id is null then perform private.fail('cerere_inexistenta'); end if;
  if p_action = 'close' then
    if r.status not in ('open','expired') then perform private.fail('stare_nepermisa'); end if;
    update public.care_requests set status = 'closed' where id = r.id;
    for o in update public.bookings set status = 'closed', closed_at = now(), closed_reason = 'Cererea a fost retrasă.', updated_at = now() where request_id = r.id and status = 'requested' returning id, sitter_id loop
      perform private.notify(o.sitter_id, 'offer_closed', 'O cerere s-a închis', 'Proprietarul a retras cererea.', '/rezervari/'||o.id, 'closed:'||o.id); end loop;
  elsif p_action = 'reopen' then
    if r.status not in ('matched','closed','expired') or r.starts_at <= now() then perform private.fail('stare_nepermisa'); end if;
    if exists(select 1 from public.bookings where request_id = r.id and status in ('confirmed','in_progress','completed')) then perform private.fail('stare_nepermisa'); end if;
    update public.care_requests set status = 'open', expires_at = greatest(least(starts_at, now()+interval '14 days'), now()+interval '1 hour') where id = r.id;
  else perform private.fail('stare_nepermisa'); end if;
end $$;

create function private.request_brief(r public.care_requests, p_exact boolean) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id',r.id,'service',r.service,'status',case when r.status='open' and r.expires_at <= now() then 'expired' else r.status end,'place',(select label from public.places where id = r.place_id),'units',r.unit_count,'budget_mode',r.budget_mode,'budget_bani',r.budget_bani,
    'description',r.description,'created_at',r.created_at,'expires_at',r.expires_at,'month',to_char(r.starts_at at time zone 'Europe/Bucharest','YYYY-MM'),
    'schedule',case when p_exact then r.schedule end,'starts_at',case when p_exact then r.starts_at end,'ends_at',case when p_exact then r.ends_at end,
    'pets',(select jsonb_agg(jsonb_build_object('species',p.species,'size',private.dog_size(case when p.species='caine' then p.weight_kg end),'age',case when p.birth_year is not null then extract(year from now())::int - p.birth_year end,
       'temperament',case when p_exact then p.temperament end,'ok_dogs',p.ok_dogs,'ok_cats',p.ok_cats,'ok_kids',p.ok_kids,'known_risks',case when p_exact then p.known_risks end) order by p.species) from public.pets p where p.id = any(r.pet_ids))) $$;

create function public.list_care_requests(p_service text default null, p_offset int default 0) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := auth.uid(); v jsonb; v_services text[]; n int;
begin
  if me is null then return jsonb_build_object('eligible',false,'items','[]'::jsonb,'total',0); end if;
  select array_agg(distinct service) into v_services from public.listings where owner_id = me and status = 'approved';
  if v_services is null or (select status from public.profiles where id = me) is distinct from 'active' then return jsonb_build_object('eligible',false,'items','[]'::jsonb,'total',0); end if;
  with m as (select r.*, (select min(private.distance_km(rp.lat,rp.lon,lp.lat,lp.lon)) from public.listings l join public.places lp on lp.id = l.place_id where l.owner_id = me and l.status='approved' and l.service = r.service) km
      from public.care_requests r join public.places rp on rp.id = r.place_id join public.profiles pr on pr.id = r.owner_id and pr.status='active'
      where r.status = 'open' and r.expires_at > now() and r.owner_id <> me and r.service = any(v_services) and (p_service is null or r.service = p_service) and not private.blocked_between(me, r.owner_id)
      and exists(select 1 from public.listings l where l.owner_id = me and l.status='approved' and l.service=r.service and private.fit_issue(l, private.pets_brief(r.pet_ids)) is null))
  select (select count(*) from m)::int, coalesce(jsonb_agg(private.request_brief(row(x.id,x.client_key,x.owner_id,x.service,x.place_id,x.radius_km,x.schedule,x.starts_at,x.ends_at,x.unit_count,x.pet_ids,x.budget_mode,x.budget_bani,x.description,x.status,x.is_demo,x.expires_at,x.created_at)::public.care_requests, x.service not in ('drop_in','house_sitting','walking'))
      || jsonb_build_object('km',round(x.km::numeric,1),'free_calendar',private.availability_issue(me, x.service, x.schedule, cardinality(x.pet_ids)) is null,'offered',exists(select 1 from public.bookings b where b.request_id = x.id and b.sitter_id = me)) order by x.km, x.created_at desc),'[]')
    into n, v from (select * from m order by km, created_at desc limit 20 offset greatest(p_offset,0)) x;
  return jsonb_build_object('eligible',true,'items',v,'total',n);
end $$;

create function public.get_care_request(p_id uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := auth.uid(); r public.care_requests;
begin
  select * into r from public.care_requests where id = p_id; if r.id is null or me is null then return null; end if;
  if r.owner_id = me then
    return private.request_brief(r,true) || jsonb_build_object('role','owner','pet_ids',r.pet_ids,'place_id',r.place_id,'pet_names',(select jsonb_agg(name) from public.pets where id = any(r.pet_ids)),
      'offers',(select coalesce(jsonb_agg(jsonb_build_object('booking_id',b.id,'status',b.status,'version',b.version,'total_bani',b.total_bani,'mode',p.pricing_mode,'quote',p.quote,'sitter_accepted',p.sitter_accepted_at is not null,'created_at',b.created_at,
        'sitter',jsonb_build_object('first_name',pr.first_name,'photo',pr.photo_path,'approved',pr.approved_at is not null)||private.sitter_stats(pr.id),'listing_slug',l.slug,'listing_title',l.title,'place',(select label from public.places where id=l.place_id),
        'message',(select body from public.messages m where m.booking_id=b.id and m.sender_id=b.sitter_id order by id limit 1)) order by b.created_at),'[]')
        from public.bookings b join public.proposals p on p.booking_id=b.id and p.version=b.version join public.profiles pr on pr.id=b.sitter_id join public.listings l on l.id=b.listing_id where b.request_id=r.id));
  end if;
  if private.blocked_between(me, r.owner_id) or r.status = 'hidden' then return null; end if;
  if not exists(select 1 from public.listings l where l.owner_id = me and l.status='approved' and l.service = r.service) then return null; end if;
  if (select status from public.profiles where id = me) <> 'active' then return null; end if;
  if (r.status <> 'open' or r.expires_at <= now()) and not exists(select 1 from public.bookings where request_id=r.id and sitter_id=me) then return jsonb_build_object('role','sitter','closed',true); end if;
  return private.request_brief(r,true) || jsonb_build_object('role','sitter','my_booking',(select id from public.bookings where request_id=r.id and sitter_id=me order by created_at desc limit 1),
    'my_listings',(select jsonb_agg(private.listing_json(l)) from public.listings l where l.owner_id=me and l.status='approved' and l.service=r.service),
    'issue',private.availability_issue(me, r.service, r.schedule, cardinality(r.pet_ids)),
    'owner_feedback',(select jsonb_build_object('rating',round(avg(rating),1),'n',count(*)) from public.reviews where target_id=r.owner_id and direction='sitter_to_owner' and published_at is not null and hidden_at is null));
end $$;

-- Vedere completă a rezervării, filtrată după rol și fereastra de acces.
create function public.get_booking(p_id uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := auth.uid(); b public.bookings; open boolean;
begin
  select * into b from public.bookings where id = p_id and me in (owner_id, sitter_id); if b.id is null then return null; end if;
  open := private.private_open(b);
  return (to_jsonb(b) - 'client_key' - 'is_demo' - 'created_by') || jsonb_build_object(
    'status', case when b.status='requested' and b.expires_at <= now() then 'expired' else b.status end,
    'role', case when me = b.owner_id then 'owner' else 'sitter' end, 'private_open', open,
    'owner', (select jsonb_build_object('id',id,'first_name',first_name,'photo',photo_path,'status',status,'since',created_at) from public.profiles where id=b.owner_id),
    'sitter', (select jsonb_build_object('id',id,'first_name',first_name,'photo',photo_path,'approved',approved_at is not null,'status',status) from public.profiles where id=b.sitter_id),
    'listing', (select jsonb_build_object('slug',slug,'title',title,'service',service,'status',status,'place',(select label from public.places where id=place_id),'place_id',place_id,'duration_min',duration_min,'long_duration_min',long_duration_min,'mode',pricing_mode,'base_price_bani',base_price_bani,'extra_pet_bani',extra_pet_bani) from public.listings where id=b.listing_id),
    'budget_mode', (select budget_mode from public.care_requests where id=b.request_id),
    'proposals', (select jsonb_agg((to_jsonb(p) - 'client_key' - 'booking_id') order by p.version desc) from public.proposals p where p.booking_id=b.id),
    'meeting', (select to_jsonb(m) from public.meetings m where m.booking_id=b.id and m.status in ('proposed','accepted')),
    'checks', (select coalesce(jsonb_agg(item),'[]') from public.meeting_checks where booking_id=b.id),
    'handover', case when open then (select to_jsonb(h) - 'booking_id' from public.booking_handover h where h.booking_id=b.id) end,
    'pets', case when me = b.owner_id or b.status='requested' or open then (select coalesce(jsonb_agg((to_jsonb(p) - 'owner_id' - 'archived_at') || jsonb_build_object('size',private.dog_size(case when p.species='caine' then p.weight_kg end),
        'private', case when me = b.owner_id or open then (select to_jsonb(x) - 'pet_id' from public.pet_private x where x.pet_id=p.id) end) order by p.name),'[]') from public.pets p where p.id = any(b.pet_ids)) end,
    'journal', case when private.can_see_journal(b.id) then (select coalesce(jsonb_agg(to_jsonb(c) - 'client_key' order by c.id),'[]') from public.care_entries c where c.booking_id=b.id) end,
    'reviews', (select coalesce(jsonb_agg(jsonb_build_object('author',r.author_id,'rating',r.rating,'body',r.body,'published',r.published_at is not null)),'[]') from public.reviews r where r.booking_id=b.id and (r.author_id=me or (r.published_at is not null and r.hidden_at is null))),
    'partner_feedback', case when me = b.sitter_id then (select jsonb_build_object('rating',round(avg(rating),1),'n',count(*)) from public.reviews where target_id=b.owner_id and direction='sitter_to_owner' and published_at is not null and hidden_at is null) end,
    'incidents', (select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'reason',c.reason,'status',c.status,'resolution',c.resolution,'created_at',c.created_at,'mine',c.reporter_id=me)),'[]') from public.cases c where c.booking_id=b.id and c.kind='incident'),
    'blocked', private.blocked_between(b.owner_id,b.sitter_id));
end $$;

create function public.my_bookings(p_role text, p_scope text default 'active', p_offset int default 0) returns jsonb language sql stable security definer set search_path = '' as $$
  with m as (select b.*, case when b.status='requested' and b.expires_at <= now() then 'expired' else b.status end as st from public.bookings b
    where ((p_role='owner' and b.owner_id=auth.uid()) or (p_role='sitter' and b.sitter_id=auth.uid()))),
  f as (select * from m where (p_scope='active') = (st in ('requested','confirmed','in_progress')) )
  select jsonb_build_object('total',(select count(*) from f),'items',(select coalesce(jsonb_agg(x.j order by x.o1, x.o2),'[]') from (select
     case when p_scope='active' then case st when 'in_progress' then 0 when 'confirmed' then 1 else 2 end else 0 end o1, case when p_scope='active' then extract(epoch from starts_at) else -extract(epoch from coalesce(closed_at,completed_at,updated_at)) end o2,
     jsonb_build_object('id',f.id,'status',f.st,'service',f.service,'starts_at',f.starts_at,'ends_at',f.ends_at,'total_bani',f.total_bani,'request_id',f.request_id,'version',f.version,
      'partner',(select jsonb_build_object('first_name',first_name,'photo',photo_path) from public.profiles where id = case when p_role='owner' then f.sitter_id else f.owner_id end),
      'pets',(select pets_snapshot from public.proposals p where p.booking_id=f.id and p.version=f.version),'mode',(select pricing_mode from public.proposals p where p.booking_id=f.id and p.version=f.version),
      'listing_slug',(select slug from public.listings where id=f.listing_id),
      'needs_me',(select case when p_role='owner' then p.owner_accepted_at is null else p.sitter_accepted_at is null end from public.proposals p where p.booking_id=f.id and p.status='active' order by version desc limit 1),
      'unread',(select count(*) from public.messages g where g.booking_id=f.id and g.sender_id is distinct from auth.uid() and g.id > coalesce((select last_read_id from public.message_reads where booking_id=f.id and user_id=auth.uid()),0))) j
     from f order by 1,2 limit 20 offset greatest(p_offset,0)) x)) $$;
