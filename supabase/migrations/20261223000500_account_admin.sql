-- Cont, raportare, moderare, statistici, notificări, întreținere.
create function private.on_auth_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles(id, first_name) values (new.id, coalesce(nullif(left(btrim(new.raw_user_meta_data->>'first_name'),40),''), 'Membru')) on conflict do nothing;
  insert into public.profile_private(user_id, adult_declared_at, terms_version) values (new.id, case when new.raw_user_meta_data->>'adult' = 'da' then now() end, left(new.raw_user_meta_data->>'terms',20)) on conflict do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function private.on_auth_user();

create function public.declare_adult() returns void language sql security definer set search_path = '' as $$
  update public.profile_private set adult_declared_at = coalesce(adult_declared_at, now()) where user_id = auth.uid() $$;

create function public.me() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id',p.id,'first_name',p.first_name,'photo',p.photo_path,'bio',p.bio,'status',p.status,'demo',p.is_demo,'approved',p.approved_at is not null,'home_place_id',p.home_place_id,
    'home_place',(select label from public.places where id=p.home_place_id),'last_name',v.last_name,'phone',v.phone,'adult',v.adult_declared_at is not null,'email_notifications',v.email_notifications,
    'role',(select role from private.user_roles where user_id=p.id),'has_listing',exists(select 1 from public.listings where owner_id=p.id and status<>'archived'),
    'unread',(select count(*) from public.notifications where user_id=p.id and read_at is null))
  from public.profiles p join public.profile_private v on v.user_id=p.id where p.id = auth.uid() $$;

-- Anunțuri: trimitere la moderare, pauză, reactivare, arhivare.
create function public.set_listing_status(p_id uuid, p_action text) returns text language plpgsql security definer set search_path = '' as $$
declare me uuid := private.require_active(); l public.listings; v text; k text;
begin
  select * into l from public.listings where id = p_id and owner_id = me for update; if l.id is null then perform private.fail('anunt_indisponibil'); end if;
  if p_action = 'submit' then
    if l.status not in ('draft','rejected') then perform private.fail('stare_nepermisa'); end if;
    if not exists(select 1 from public.profile_private where user_id = me and adult_declared_at is not null) then perform private.fail('declara_varsta'); end if;
    if l.title = '' or l.description = '' or l.place_id is null or l.pricing_mode is null or cardinality(l.species) = 0 or (l.pricing_mode='CU_TARIF' and l.base_price_bani is null)
      or (l.service in ('drop_in','walking') and l.duration_min is null) or ('caine' = any(l.species) and cardinality(l.dog_sizes) = 0) then perform private.fail('anunt_incomplet'); end if;
    if (select kind from public.places where id = l.place_id) = 'judet' then perform private.fail('zona_necesara'); end if;
    if not exists(select 1 from public.listing_photos where listing_id = l.id) then perform private.fail('foto_necesara'); end if;
    if not exists(select 1 from public.sitter_settings where user_id = me) or not exists(select 1 from public.sitter_weekly where user_id = me) then perform private.fail('calendar_necesar'); end if;
    v := 'pending';
  elsif p_action = 'pause' and l.status = 'approved' then v := 'paused';
  elsif p_action = 'resume' and l.status = 'paused' then v := 'approved';
  elsif p_action = 'archive' and l.status <> 'archived' then v := 'archived';
  elsif p_action = 'restore' and l.status = 'archived' then v := 'draft';
  else perform private.fail('stare_nepermisa'); end if;
  update public.listings set status = v, updated_at = now() where id = l.id;
  perform private.audit('listing_'||p_action, 'listing', l.id::text);
  return v;
end $$;
create function private.on_listing_update() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.updated_at := now();
  if new.pricing_mode = 'GRATUIT' and old.pricing_mode is distinct from 'GRATUIT' then new.base_price_bani := null; new.extra_pet_bani := 0; new.late_pickup_bani := 0; new.long_price_bani := null; delete from public.listing_special_prices where listing_id = new.id; end if;
  if old.status in ('approved','paused') and (new.title, new.description, new.rules) is distinct from (old.title, old.description, old.rules) then new.needs_review := true; end if;
  return new;
end $$;
create trigger listing_touch before update on public.listings for each row execute function private.on_listing_update();
create function private.on_photo_change() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.listing_photos where listing_id = new.listing_id) > 12 then perform private.fail('prea_multe_poze'); end if;
  update public.listings set needs_review = true where id = new.listing_id and status in ('approved','paused'); return null; end $$;
create trigger photo_review after insert on public.listing_photos for each row execute function private.on_photo_change();
create function private.on_special_price() returns trigger language plpgsql security definer set search_path = '' as $$
begin if (select pricing_mode from public.listings where id = new.listing_id) is distinct from 'CU_TARIF' then perform private.fail('gratuit_fara_suplimente'); end if; return new; end $$;
create trigger special_paid_only before insert or update on public.listing_special_prices for each row execute function private.on_special_price();
create function private.on_profile_update() returns trigger language plpgsql security definer set search_path = '' as $$
begin if (new.first_name, new.bio, new.photo_path) is distinct from (old.first_name, old.bio, old.photo_path) and new.status = 'active' then new.approved_at := null; end if; return new; end $$;
create trigger profile_reapprove before update of first_name, bio, photo_path on public.profiles for each row execute function private.on_profile_update();

create function public.open_sitter_calendar() returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := private.require_active();
begin
  insert into public.sitter_settings(user_id) values (me) on conflict do nothing;
  if found then insert into public.sitter_weekly select me, d, 480, 1200 from generate_series(1,7) d on conflict do nothing; end if;
end $$;
create function public.sitter_calendar(p_from date, p_to date) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('day',to_char(d,'YYYY-MM-DD'),'open',coalesce((private.day_window(auth.uid(),d::date)).open,false),'from',(private.day_window(auth.uid(),d::date)).from_min,'to',(private.day_window(auth.uid(),d::date)).to_min,
    'exception',exists(select 1 from public.sitter_exceptions where user_id=auth.uid() and day=d::date),
    'bookings',(select coalesce(jsonb_agg(distinct jsonb_build_object('id',b.id,'service',b.service,'status',b.status,'name',o.first_name,'pets',cardinality(b.pet_ids))),'[]') from public.booking_slots x join public.bookings b on b.id=x.booking_id join public.profiles o on o.id=b.owner_id
      where x.sitter_id=auth.uid() and x.during && tstzrange(d::date::timestamp at time zone 'Europe/Bucharest',(d::date+1)::timestamp at time zone 'Europe/Bucharest'))) order by d),'[]')
  from generate_series(p_from::timestamp, least(p_to, p_from+62)::timestamp, interval '1 day') d where auth.uid() is not null $$;

-- Raportare, blocare, contestare
create function public.open_case(p jsonb) returns uuid language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); v uuid; b public.bookings; k text := p->>'kind'; t text := p->>'target_type'; tid uuid := (p->>'target_id')::uuid; ok boolean;
begin
  if me is null then perform private.fail('neautentificat'); end if;
  perform private.rate_limit('case', 15, interval '1 day');
  if k = 'incident' then
    select * into b from public.bookings where id = (p->>'booking_id')::uuid and me in (owner_id, sitter_id);
    if b.id is null or b.status not in ('confirmed','in_progress','completed','no_show','cancelled') then perform private.fail('rezervare_inexistenta'); end if; t := 'booking'; tid := b.id;
  elsif k = 'appeal' then t := 'decision'; tid := null;
  elsif k = 'report' then
    ok := case t when 'listing' then exists(select 1 from public.listings where id=tid) when 'profile' then exists(select 1 from public.profiles where id=tid) when 'request' then exists(select 1 from public.care_requests where id=tid)
      when 'review' then exists(select 1 from public.reviews where id=tid) when 'booking' then exists(select 1 from public.bookings where id=tid and me in (owner_id,sitter_id)) else false end;
    if not coalesce(ok,false) then perform private.fail('tinta_invalida'); end if;
    if t = 'booking' then select * into b from public.bookings where id = tid; end if;
  else perform private.fail('tinta_invalida'); end if;
  if btrim(coalesce(p->>'reason','')) = '' then perform private.fail('motiv_necesar'); end if;
  insert into public.cases(kind, reporter_id, target_type, target_id, booking_id, reason, details, severity, place_id, is_demo)
    values (k, me, t, tid, b.id, left(p->>'reason',80), left(coalesce(p->>'details',''),3000), case when p->>'severity'='urgent' then 'urgent' else 'normal' end,
      case t when 'listing' then (select place_id from public.listings where id=tid) when 'request' then (select place_id from public.care_requests where id=tid) when 'booking' then (select place_id from public.listings where id=b.listing_id) end,
      (select is_demo from public.profiles where id=me)) returning id into v;
  if k = 'incident' then
    perform private.sysmsg(b.id, 'A fost înregistrat un incident. Un moderator îl poate analiza.');
    perform private.notify(case when me=b.owner_id then b.sitter_id else b.owner_id end, 'incident', 'A fost înregistrat un incident', 'Deschide rezervarea pentru detalii.', '/rezervari/'||b.id, 'incident:'||v);
    perform private.emit('booking:'||b.id,'changed');
  end if;
  return v;
end $$;

-- Moderare. Fiecare decizie cere motiv și intră în istoric.
create function private.require_mod(p_reason text) returns void language plpgsql stable security definer set search_path = '' as $$
begin if not private.is_moderator() then perform private.fail('acces_interzis'); end if;
  if char_length(btrim(coalesce(p_reason,''))) < 3 then perform private.fail('motiv_necesar'); end if; end $$;

create function public.mod_listing(p_id uuid, p_decision text, p_reason text) returns void language plpgsql security definer set search_path = '' as $$
declare l public.listings; s record;
begin
  perform private.require_mod(p_reason);
  select * into l from public.listings where id = p_id for update; if l.id is null then perform private.fail('anunt_indisponibil'); end if;
  if l.owner_id = auth.uid() then perform private.fail('propriul_anunt'); end if;
  if p_decision = 'approve' then
    if l.status not in ('pending','approved','paused') then perform private.fail('stare_nepermisa'); end if;
    update public.listings set status = case when status='pending' then 'approved' else status end, needs_review = false, approved_at = coalesce(approved_at, now()) where id = l.id;
    if l.status = 'pending' then
      for s in select distinct q.user_id, q.id from public.saved_searches q join public.places a on a.id=q.place_id join public.places b on b.id=l.place_id join public.profiles u on u.id=q.user_id and u.is_demo=(select is_demo from public.profiles where id=l.owner_id)
        where q.service=l.service and q.user_id<>l.owner_id and private.distance_km(a.lat,a.lon,b.lat,b.lon) <= greatest(q.radius_km,l.radius_km) limit 100 loop
        perform private.notify(s.user_id,'saved_search','Anunț nou pentru căutarea ta','Un îngrijitor nou se potrivește căutării salvate.','/anunt/'||l.slug,'saved:'||s.id||':'||l.id); end loop;
    end if;
  elsif p_decision = 'reject' then
    if l.status not in ('pending','approved','paused') then perform private.fail('stare_nepermisa'); end if;
    update public.listings set status = 'rejected', needs_review = false where id = l.id;
  else perform private.fail('stare_nepermisa'); end if;
  insert into public.listing_moderation(listing_id, note) values (l.id, case when p_decision='reject' then btrim(p_reason) else '' end) on conflict (listing_id) do update set note = excluded.note, decided_at = now();
  perform private.audit('listing_'||p_decision, 'listing', l.id::text, p_reason, jsonb_build_object('from', l.status));
  perform private.notify(l.owner_id,'moderation',case when p_decision='approve' then 'Anunțul tău este publicat' else 'Anunțul are nevoie de modificări' end, case when p_decision='approve' then 'Verifică și calendarul, ca să primești cereri potrivite.' else 'Vezi motivul și trimite-l din nou.' end,'/anunturi/'||l.id,'mod:'||l.id||':'||extract(epoch from now())::bigint);
end $$;

create function public.mod_user(p_id uuid, p_action text, p_reason text) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_mod(p_reason);
  if p_id = auth.uid() then perform private.fail('stare_nepermisa'); end if;
  if exists(select 1 from private.user_roles where user_id = p_id) and not private.is_admin() then perform private.fail('acces_interzis'); end if;
  if p_action = 'approve_profile' then update public.profiles set approved_at = now() where id = p_id and status = 'active';
  elsif p_action = 'suspend' then update public.profiles set status = 'suspended' where id = p_id and status = 'active';
  elsif p_action = 'restore' then update public.profiles set status = 'active' where id = p_id and status = 'suspended';
  else perform private.fail('stare_nepermisa'); end if;
  if not found then perform private.fail('stare_nepermisa'); end if;
  perform private.audit('user_'||p_action, 'profile', p_id::text, p_reason);
  if p_action <> 'approve_profile' then
    perform private.notify(p_id,'account',case when p_action='suspend' then 'Contul tău a fost suspendat' else 'Contul tău este din nou activ' end, case when p_action='suspend' then 'Rezervările active pot fi încheiate. Poți contesta decizia.' else 'Poți folosi din nou toate funcțiile.' end, case when p_action='suspend' then '/contestatie' else '/panou' end,'acc:'||p_id||':'||extract(epoch from now())::bigint); end if;
end $$;
create function public.mod_content(p_type text, p_id uuid, p_hide boolean, p_reason text) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_mod(p_reason);
  if p_type = 'review' then update public.reviews set hidden_at = case when p_hide then now() end where id = p_id;
  elsif p_type = 'request' then update public.care_requests set status = case when p_hide then 'hidden' else 'open' end where id = p_id and status in ('open','hidden');
  else perform private.fail('tinta_invalida'); end if;
  if not found then perform private.fail('tinta_invalida'); end if;
  perform private.audit(p_type||case when p_hide then '_hide' else '_restore' end, p_type, p_id::text, p_reason);
end $$;
create function public.mod_case(p_id uuid, p_status text, p_resolution text) returns void language plpgsql security definer set search_path = '' as $$
declare c public.cases;
begin
  perform private.require_mod(p_resolution);
  if p_status not in ('in_review','resolved') then perform private.fail('stare_nepermisa'); end if;
  update public.cases set status = p_status, resolution = case when p_status='resolved' then left(btrim(p_resolution),2000) else resolution end, resolved_at = case when p_status='resolved' then now() end where id = p_id returning * into c;
  if c.id is null then perform private.fail('tinta_invalida'); end if;
  perform private.audit('case_'||p_status,'case',p_id::text,p_resolution);
  if p_status='resolved' then perform private.notify(c.reporter_id,'case','Sesizarea ta a primit un răspuns','Citește decizia moderatorului.','/sesizari','case:'||c.id||':'||extract(epoch from now())::bigint); end if;
end $$;
-- Conversația se deschide doar dintr-un caz legat de rezervare, cu justificare înregistrată.
create function public.mod_open_conversation(p_case uuid, p_reason text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare c public.cases;
begin
  perform private.require_mod(p_reason); if char_length(btrim(p_reason)) < 15 then perform private.fail('justificare_scurta'); end if;
  select * into c from public.cases where id = p_case; if c.booking_id is null then perform private.fail('tinta_invalida'); end if;
  if c.status = 'resolved' then perform private.fail('stare_nepermisa'); end if;
  perform private.audit('conversation_open','booking',c.booking_id::text,p_reason,jsonb_build_object('case',c.id));
  return (select jsonb_build_object('booking',(select jsonb_build_object('status',status,'service',service,'starts_at',starts_at,'ends_at',ends_at,'total_bani',total_bani) from public.bookings where id=c.booking_id),
    'messages',(select coalesce(jsonb_agg(jsonb_build_object('at',m.created_at,'kind',m.kind,'body',m.body,'has_image',m.image_path is not null,'from',case when m.sender_id is null then 'sistem' when m.sender_id=b.owner_id then 'proprietar' else 'îngrijitor' end) order by m.id),'[]') from public.messages m join public.bookings b on b.id=m.booking_id where m.booking_id=c.booking_id)));
end $$;

create function public.mod_queue(p_tab text, p_county text default null) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_moderator() then perform private.fail('acces_interzis'); end if;
  return case p_tab
    when 'anunturi' then (select coalesce(jsonb_agg(x.j order by x.o),'[]') from (select l.updated_at o, private.listing_json(l)||jsonb_build_object('needs_review',l.needs_review,'owner',p.first_name,'owner_status',p.status) j from public.listings l join public.profiles p on p.id=l.owner_id left join public.places g on g.id=l.place_id
        where (l.status='pending' or (l.needs_review and l.status in ('approved','paused'))) and (p_county is null or g.county_code=p_county) order by l.updated_at limit 50) x)
    when 'profiluri' then (select coalesce(jsonb_agg(x.j),'[]') from (select jsonb_build_object('id',p.id,'first_name',p.first_name,'bio',p.bio,'photo',p.photo_path,'status',p.status,'approved',p.approved_at is not null,'since',p.created_at,'demo',p.is_demo) j from public.profiles p left join public.places g on g.id=p.home_place_id
        where p.status<>'deleted' and (p.status='suspended' or (p.approved_at is null and exists(select 1 from public.listings l where l.owner_id=p.id and l.status in ('pending','approved','paused')))) and (p_county is null or exists(select 1 from public.listings l join public.places lp on lp.id=l.place_id where l.owner_id=p.id and lp.county_code=p_county)) order by p.status desc, p.created_at limit 50) x)
    when 'cereri' then (select coalesce(jsonb_agg(x.j),'[]') from (select jsonb_build_object('id',r.id,'service',r.service,'status',r.status,'place',g.label,'description',r.description,'budget_mode',r.budget_mode,'budget_bani',r.budget_bani,'created_at',r.created_at,'owner_id',r.owner_id) j from public.care_requests r join public.places g on g.id=r.place_id where r.status in ('open','hidden') and (p_county is null or g.county_code=p_county) order by r.created_at desc limit 50) x)
    when 'recenzii' then (select coalesce(jsonb_agg(x.j),'[]') from (select jsonb_build_object('id',r.id,'rating',r.rating,'body',r.body,'direction',r.direction,'hidden',r.hidden_at is not null,'published_at',r.published_at) j from public.reviews r join public.listings l on l.id=r.listing_id join public.places g on g.id=l.place_id where r.published_at is not null and (p_county is null or g.county_code=p_county) order by r.published_at desc limit 50) x)
    when 'cazuri' then (select coalesce(jsonb_agg(x.j),'[]') from (select to_jsonb(c)||jsonb_build_object('reporter',(select first_name from public.profiles where id=c.reporter_id),'place',g.label) j from public.cases c left join public.places g on g.id=c.place_id where (p_county is null or g.county_code=p_county) order by (c.status='resolved'), (c.severity='urgent') desc, c.created_at limit 80) x)
    when 'istoric' then (select coalesce(jsonb_agg(x.j),'[]') from (select to_jsonb(a)||jsonb_build_object('actor',(select first_name from public.profiles where id=a.actor_id)) j from public.audit_events a order by a.id desc limit 100) x)
    when 'erori' then (select jsonb_build_object('email_pending',count(*) filter (where sent_at is null and attempts < 8),'email_failed',count(*) filter (where sent_at is null and attempts >= 8),'email_sent',count(*) filter (where sent_at is not null),'last_errors',(select coalesce(jsonb_agg(e),'[]') from (select id, attempts, last_error, next_attempt_at from private.email_outbox where sent_at is null and last_error is not null order by id desc limit 20) e)) from private.email_outbox)
  end;
end $$;

-- Statistici. Nu există „încasări”: valoarea este suma ofertelor acceptate din rezervările finalizate.
create function public.admin_metrics(p_from date, p_to date, p_county text default null, p_service text default null, p_demo boolean default false) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare a timestamptz := p_from::timestamp at time zone 'Europe/Bucharest'; z timestamptz := (p_to+1)::timestamp at time zone 'Europe/Bucharest';
begin
  if not private.is_moderator() then perform private.fail('acces_interzis'); end if;
  return (with bk as (select b.*, g.county_code, g.county_name, g.label place, p.pricing_mode from public.bookings b join public.listings l on l.id=b.listing_id left join public.care_requests cr on cr.id=b.request_id join public.places g on g.id=coalesce(cr.place_id,l.place_id)
       join public.proposals p on p.booking_id=b.id and p.version=b.version where b.is_demo=p_demo and b.created_at>=a and b.created_at<z and (p_county is null or g.county_code=p_county) and (p_service is null or b.service=p_service)),
    rq as (select r.*, g.county_code, g.label place, (select min(b.created_at) from public.bookings b where b.request_id=r.id) first_reply from public.care_requests r join public.places g on g.id=r.place_id where r.is_demo=p_demo and r.created_at>=a and r.created_at<z and (p_county is null or g.county_code=p_county) and (p_service is null or r.service=p_service)),
    -- O nevoie = o cerere publicată (indiferent de numărul de oferte) sau un contact direct.
    needs as (select 'cerere' src, r.id, r.created_at, r.first_reply, r.service, r.place, exists(select 1 from public.bookings b where b.request_id=r.id and b.confirmed_at is not null) confirmed, exists(select 1 from public.bookings b where b.request_id=r.id and b.status='completed') completed from rq r
      union all select 'direct', b.id, b.created_at, b.first_sitter_reply_at, b.service, b.place, b.confirmed_at is not null, b.status='completed' from bk b where b.request_id is null),
    se as (select * from private.search_events s where s.is_demo=p_demo and s.created_at>=a and s.created_at<z and (p_county is null or s.county_code=p_county) and (p_service is null or s.service=p_service)),
    firsts as (select owner_id, min(completed_at) f from public.bookings where status='completed' and is_demo=p_demo group by 1),
    sitters as (select distinct l.owner_id from public.listings l join public.profiles p on p.id=l.owner_id and p.status='active' and p.is_demo=p_demo join public.places g on g.id=l.place_id where l.status='approved' and (p_county is null or g.county_code=p_county) and (p_service is null or l.service=p_service))
  select jsonb_build_object(
    'sitters_active',(select count(*) from sitters),
    'sitters_available_14d',(select count(*) from sitters s where exists(select 1 from generate_series(0,13) i where coalesce((private.day_window(s.owner_id,(now() at time zone 'Europe/Bucharest')::date+i)).open,false) and not private.day_full(s.owner_id,'boarding',(now() at time zone 'Europe/Bucharest')::date+i))),
    'searches',(select count(*) from se),'searches_empty',(select count(*) from se where results=0),
    'needs',(select count(*) from needs),'needs_requests',(select count(*) from needs where src='cerere'),'needs_direct',(select count(*) from needs where src='direct'),
    'reply_24h',jsonb_build_object('num',(select count(*) from needs where created_at < now()-interval '24 hours' and first_reply<=created_at+interval '24 hours'),'den',(select count(*) from needs where created_at < now()-interval '24 hours'),'incomplete',(select count(*) from needs where created_at >= now()-interval '24 hours')),
    'median_reply_minutes',(select round(extract(epoch from percentile_cont(0.5) within group (order by first_reply-created_at))/60) from needs where first_reply is not null),
    'needs_confirmed',(select count(*) from needs where confirmed),'needs_completed',(select count(*) from needs where completed),
    'confirmed',(select count(*) from bk where confirmed_at is not null),'cancelled',(select count(*) from bk where status='cancelled'),'no_show',(select count(*) from bk where status='no_show'),
    'completed',(select count(*) from bk where status='completed'),'completed_free',(select count(*) from bk where status='completed' and pricing_mode='GRATUIT'),'completed_paid',(select count(*) from bk where status='completed' and pricing_mode='CU_TARIF'),
    'agreed_value_bani',(select coalesce(sum(total_bani),0) from bk where status='completed'),'platform_revenue_bani',0,
    'return_60d',jsonb_build_object('num',(select count(*) from firsts f where f.f < now()-interval '60 days' and exists(select 1 from public.bookings b where b.owner_id=f.owner_id and b.status in ('confirmed','in_progress','completed') and b.confirmed_at>f.f and b.confirmed_at<=f.f+interval '60 days')),'den',(select count(*) from firsts where f < now()-interval '60 days'),'incomplete',(select count(*) from firsts where f >= now()-interval '60 days')),
    'by_service',(select coalesce(jsonb_agg(x),'[]') from (select service, count(*) needs, count(*) filter (where confirmed) confirmed, count(*) filter (where completed) completed from needs group by 1 order by 2 desc) x),
    'by_place',(select coalesce(jsonb_agg(x),'[]') from (select place, count(*) needs, count(*) filter (where confirmed) confirmed, count(*) filter (where completed) completed from needs group by 1 order by 2 desc limit 15) x)));
end $$;

-- E-mail: coadă cu reîncercări, citită doar cu jetonul procesului de lucru. Fără date sensibile în text.
create function private.check_worker(p_token text) returns void language plpgsql stable security definer set search_path = '' as $$
begin if not exists(select 1 from private.worker_tokens where name='worker' and token_hash = encode(extensions.digest(coalesce(p_token,''),'sha256'),'hex')) then perform private.fail('acces_interzis'); end if; end $$;
create function public.worker_claim_emails(p_token text, p_max int default 20) returns table(id bigint, email text, first_name text, title text, body text, href text) language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_worker(p_token);
  return query with c as (select o.id from private.email_outbox o where o.sent_at is null and o.attempts < 8 and o.next_attempt_at <= now() and (o.locked_until is null or o.locked_until < now()) order by o.id limit least(p_max,50) for update skip locked),
    u as (update private.email_outbox o set locked_until = now()+interval '2 minutes', attempts = o.attempts+1 from c where o.id=c.id returning o.id, o.notification_id)
    select u.id, a.email::text, p.first_name, n.title, n.body, n.href from u join public.notifications n on n.id=u.notification_id join auth.users a on a.id=n.user_id join public.profiles p on p.id=n.user_id;
end $$;
create function public.worker_email_result(p_token text, p_id bigint, p_ok boolean, p_error text default null) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_worker(p_token);
  update private.email_outbox set sent_at = case when p_ok then now() end, locked_until = null, last_error = case when p_ok then null else left(p_error,200) end,
    next_attempt_at = case when p_ok then next_attempt_at else now() + make_interval(mins => least(power(2,attempts)::int, 360)) end where id = p_id;
end $$;

create function private.maintenance() returns jsonb language plpgsql security definer set search_path = '' as $$
declare r record; n1 int := 0; n2 int := 0; n3 int := 0;
begin
  for r in update public.care_requests set status='expired' where status='open' and expires_at <= now() returning id, owner_id loop n1 := n1+1;
    perform private.notify(r.owner_id,'expired','Cererea ta a expirat','O poți redeschide sau publica din nou cu alte date.','/cereri/'||r.id,'reqexp:'||r.id||':'||now()::date); end loop;
  for r in update public.bookings set status='expired', closed_at=now(), closed_reason='Nu a fost confirmată la timp.', updated_at=now() where status='requested' and expires_at <= now() returning id, owner_id, sitter_id loop n2 := n2+1;
    perform private.notify(r.owner_id,'expired','O cerere a expirat','Poți trimite o cerere nouă.','/rezervari/'||r.id,'bexp:'||r.id); end loop;
  for r in select distinct v.booking_id from public.reviews v join public.bookings b on b.id=v.booking_id where v.published_at is null and b.completed_at < now()-interval '14 days' loop n3 := n3+1; perform private.publish_reviews(r.booking_id); end loop;
  for r in select id, owner_id, sitter_id, starts_at from public.bookings where status='confirmed' and starts_at between now() and now()+interval '24 hours' loop
    perform private.notify(r.owner_id,'reminder','Mâine începe îngrijirea','Verifică detaliile de predare.','/rezervari/'||r.id,'rem:'||r.id||':'||r.starts_at); perform private.notify(r.sitter_id,'reminder','Mâine începe îngrijirea','Verifică programul și detaliile de predare.','/rezervari/'||r.id,'rem:'||r.id||':'||r.starts_at); end loop;
  update public.booking_handover h set address='', owner_phone='', sitter_phone='', emergency_plan='', notes='' from public.bookings b where b.id=h.booking_id and b.status in ('completed','no_show') and coalesce(b.completed_at,b.closed_at) < now()-interval '30 days' and (h.address<>'' or h.owner_phone<>'' or h.sitter_phone<>'' or h.emergency_plan<>'');
  delete from private.rate_events where created_at < now()-interval '2 days';
  delete from public.notifications where created_at < now()-interval '180 days';
  return jsonb_build_object('requests',n1,'bookings',n2,'reviews',n3);
end $$;
create function public.worker_maintenance(p_token text) returns jsonb language plpgsql security definer set search_path = '' as $$
begin perform private.check_worker(p_token); return private.maintenance(); end $$;

create function public.export_my_data() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('exportat_la',now(),'profil',(select to_jsonb(p) from public.profiles p where id=auth.uid()),'profil_privat',(select to_jsonb(p) from public.profile_private p where user_id=auth.uid()),
    'email',(select email from auth.users where id=auth.uid()),
    'animale',(select coalesce(jsonb_agg(to_jsonb(p)||coalesce((select to_jsonb(x) from public.pet_private x where x.pet_id=p.id),'{}')),'[]') from public.pets p where owner_id=auth.uid()),
    'anunturi',(select coalesce(jsonb_agg(private.listing_json(l)),'[]') from public.listings l where owner_id=auth.uid()),
    'calendar',jsonb_build_object('setari',(select to_jsonb(s) from public.sitter_settings s where user_id=auth.uid()),'saptamanal',(select jsonb_agg(to_jsonb(s)) from public.sitter_weekly s where user_id=auth.uid()),'exceptii',(select jsonb_agg(to_jsonb(s)) from public.sitter_exceptions s where user_id=auth.uid())),
    'cereri',(select coalesce(jsonb_agg(to_jsonb(r)),'[]') from public.care_requests r where owner_id=auth.uid()),
    'rezervari',(select coalesce(jsonb_agg(to_jsonb(b)||jsonb_build_object('versiuni',(select jsonb_agg(to_jsonb(p)) from public.proposals p where p.booking_id=b.id))),'[]') from public.bookings b where auth.uid() in (owner_id,sitter_id)),
    'mesaje_trimise',(select coalesce(jsonb_agg(jsonb_build_object('rezervare',booking_id,'text',body,'la',created_at)),'[]') from public.messages where sender_id=auth.uid()),
    'jurnal',(select coalesce(jsonb_agg(to_jsonb(c)),'[]') from public.care_entries c where author_id=auth.uid()),
    'recenzii',(select coalesce(jsonb_agg(to_jsonb(r)),'[]') from public.reviews r where author_id=auth.uid() or (target_id=auth.uid() and published_at is not null)),
    'sesizari',(select coalesce(jsonb_agg(to_jsonb(c)),'[]') from public.cases c where reporter_id=auth.uid()),
    'favorite',(select coalesce(jsonb_agg(listing_id),'[]') from public.favorites where user_id=auth.uid()),'cautari',(select coalesce(jsonb_agg(to_jsonb(s)),'[]') from public.saved_searches s where user_id=auth.uid()))
  where auth.uid() is not null $$;

create function public.delete_my_account(p_confirm text) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then perform private.fail('neautentificat'); end if; if p_confirm is distinct from 'STERGE' then perform private.fail('confirmare_necesara'); end if;
  if exists(select 1 from public.bookings where me in (owner_id,sitter_id) and status in ('confirmed','in_progress')) then perform private.fail('rezervari_active'); end if;
  update public.bookings set status='closed', closed_at=now(), closed_reason='Contul a fost închis.' where me in (owner_id,sitter_id) and status='requested';
  update public.care_requests set status='closed', description='' where owner_id=me and status in ('open','matched','expired','closed','hidden');
  update public.booking_handover h set address='',owner_phone='',sitter_phone='',emergency_plan='',notes='' from public.bookings b where b.id=h.booking_id and me in (b.owner_id,b.sitter_id);
  update public.messages set body='[mesaj șters]', image_path=null where sender_id=me;
  update public.care_entries set note='', photo_path=null where author_id=me;
  update public.reviews set body='' where author_id=me;
  delete from public.pet_private where pet_id in (select id from public.pets where owner_id=me);
  update public.pets set name='Animal șters', breed='', photo_path=null, temperament='', routine='', known_risks='', archived_at=now() where owner_id=me;
  update public.proposals set pets_snapshot='[{"name":"Animal șters","species":"caine"}]', note=case when author_id=me then '' else note end where booking_id in (select id from public.bookings where owner_id=me);
  delete from public.listing_photos where listing_id in (select id from public.listings where owner_id=me);
  update public.listings set status='archived', title='Anunț șters', description='-', rules='' where owner_id=me;
  delete from public.favorites where user_id=me; delete from public.saved_searches where user_id=me; delete from public.notifications where user_id=me; delete from public.sitter_exceptions where user_id=me; delete from public.sitter_settings where user_id=me;
  delete from public.blocks where blocker_id=me; delete from private.user_roles where user_id=me; delete from public.profile_private where user_id=me; delete from private.rate_events where user_id=me;
  update public.profiles set first_name='Cont șters', bio='', photo_path=null, home_place_id=null, status='deleted', approved_at=null where id=me;
  insert into public.audit_events(actor_id, action, entity, entity_id) values (null,'account_deleted','profile',me::text);
  delete from auth.users where id=me;
end $$;

-- Pentru sitemap: numai anunțuri aprobate ale membrilor reali.
create function public.public_listing_urls() returns table(slug text, updated_at timestamptz) language sql stable security definer set search_path = '' as $$
  select l.slug, l.updated_at from public.listings l join public.profiles p on p.id = l.owner_id where l.status = 'approved' and p.status = 'active' and not p.is_demo order by l.updated_at desc limit 40000 $$;

-- RLS
create policy places_read on public.places for select to anon, authenticated using (true);
create function private.can_see_profile(p uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select p = auth.uid() or private.is_moderator() or exists(select 1 from public.listings l join public.profiles x on x.id=l.owner_id and x.status='active' where l.owner_id=p and l.status='approved')
    or exists(select 1 from public.bookings where (owner_id=p and sitter_id=auth.uid()) or (sitter_id=p and owner_id=auth.uid())) $$;
create policy profiles_read on public.profiles for select to anon, authenticated using (private.can_see_profile(id));
create policy profiles_update on public.profiles for update to authenticated using (id = auth.uid() and status = 'active') with check (id = auth.uid());
create policy pp_read on public.profile_private for select to authenticated using (user_id = auth.uid());
create policy pp_update on public.profile_private for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy pets_read on public.pets for select to authenticated using (private.can_see_pet(id) and (owner_id = auth.uid() or archived_at is null));
create policy pets_insert on public.pets for insert to authenticated with check (owner_id = auth.uid());
create policy pets_update on public.pets for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy petp_read on public.pet_private for select to authenticated using (private.can_see_pet_private(pet_id));
create policy petp_insert on public.pet_private for insert to authenticated with check (exists(select 1 from public.pets p where p.id = pet_id and p.owner_id = auth.uid()));
create policy petp_update on public.pet_private for update to authenticated using (exists(select 1 from public.pets p where p.id = pet_id and p.owner_id = auth.uid())) with check (exists(select 1 from public.pets p where p.id = pet_id and p.owner_id = auth.uid()));
create policy ss_own on public.sitter_settings for select to authenticated using (user_id = auth.uid());
create policy ss_upd on public.sitter_settings for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy sw_own on public.sitter_weekly for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy se_own on public.sitter_exceptions for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy listings_read on public.listings for select to anon, authenticated using (owner_id = auth.uid() or (status = 'approved' and exists(select 1 from public.profiles p where p.id = owner_id and p.status = 'active')) or private.is_moderator());
create policy listings_insert on public.listings for insert to authenticated with check (owner_id = auth.uid() and status = 'draft');
create policy listings_update on public.listings for update to authenticated using (owner_id = auth.uid() and status <> 'archived') with check (owner_id = auth.uid());
create policy lp_read on public.listing_photos for select to anon, authenticated using (exists(select 1 from public.listings l where l.id = listing_id));
create policy lp_write on public.listing_photos for insert to authenticated with check (exists(select 1 from public.listings l where l.id = listing_id and l.owner_id = auth.uid()) and path like 'listing/'||auth.uid()||'/%');
create policy lp_upd on public.listing_photos for update to authenticated using (exists(select 1 from public.listings l where l.id = listing_id and l.owner_id = auth.uid())) with check (exists(select 1 from public.listings l where l.id = listing_id and l.owner_id = auth.uid()));
create policy lp_del on public.listing_photos for delete to authenticated using (exists(select 1 from public.listings l where l.id = listing_id and l.owner_id = auth.uid()));
create policy sp_read on public.listing_special_prices for select to anon, authenticated using (exists(select 1 from public.listings l where l.id = listing_id));
create policy sp_write on public.listing_special_prices for insert to authenticated with check (exists(select 1 from public.listings l where l.id = listing_id and l.owner_id = auth.uid()));
create policy sp_del on public.listing_special_prices for delete to authenticated using (exists(select 1 from public.listings l where l.id = listing_id and l.owner_id = auth.uid()));
create policy lm_read on public.listing_moderation for select to authenticated using (private.is_moderator() or exists(select 1 from public.listings l where l.id = listing_id and l.owner_id = auth.uid()));
create policy fav_own on public.favorites for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy saved_own on public.saved_searches for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy req_own on public.care_requests for select to authenticated using (owner_id = auth.uid());
create policy book_party on public.bookings for select to authenticated using (auth.uid() in (owner_id, sitter_id));
create policy prop_party on public.proposals for select to authenticated using (private.is_party(booking_id));
create policy msg_party on public.messages for select to authenticated using (private.is_party(booking_id));
create policy reads_own on public.message_reads for select to authenticated using (private.is_party(booking_id));
create policy meet_party on public.meetings for select to authenticated using (private.is_party(booking_id));
create policy checks_party on public.meeting_checks for select to authenticated using (private.is_party(booking_id));
create policy hand_party on public.booking_handover for select to authenticated using (private.can_open_private(booking_id));
create policy care_party on public.care_entries for select to authenticated using (private.can_see_journal(booking_id));
create policy reviews_public on public.reviews for select to anon, authenticated using (published_at is not null and hidden_at is null and direction = 'owner_to_sitter');
create policy reviews_party on public.reviews for select to authenticated using (author_id = auth.uid() or (target_id = auth.uid() and published_at is not null and hidden_at is null));
create policy cases_own on public.cases for select to authenticated using (reporter_id = auth.uid() or private.is_moderator());
create policy blocks_read on public.blocks for select to authenticated using (blocker_id = auth.uid());
create policy blocks_ins on public.blocks for insert to authenticated with check (blocker_id = auth.uid());
create policy blocks_del on public.blocks for delete to authenticated using (blocker_id = auth.uid());
create policy audit_mod on public.audit_events for select to authenticated using (private.is_moderator());
create policy notif_own on public.notifications for select to authenticated using (user_id = auth.uid());
create policy notif_upd on public.notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

grant select on public.places, public.listings, public.listing_photos, public.listing_special_prices to anon, authenticated;
grant select (id, first_name, bio, photo_path, status, approved_at, created_at) on public.profiles to anon, authenticated;
grant select (id, listing_id, target_id, direction, rating, body, published_at) on public.reviews to anon, authenticated;
grant update (first_name, bio, photo_path, home_place_id) on public.profiles to authenticated;
grant select on public.profile_private to authenticated; grant update (last_name, phone, email_notifications) on public.profile_private to authenticated;
grant select on public.pets, public.pet_private to authenticated;
grant insert (id, name, species, breed, birth_year, weight_kg, sex, neutered, photo_path, temperament, ok_dogs, ok_cats, ok_kids, routine, known_risks) on public.pets to authenticated;
grant update (name, species, breed, birth_year, weight_kg, sex, neutered, photo_path, temperament, ok_dogs, ok_cats, ok_kids, routine, known_risks, archived_at) on public.pets to authenticated;
grant insert, update on public.pet_private to authenticated;
grant select on public.sitter_settings to authenticated; grant update (provider_type, home_capacity, experience_years, experience_text, calendar_confirmed_at) on public.sitter_settings to authenticated;
grant select, insert, update, delete on public.sitter_weekly, public.sitter_exceptions, public.favorites, public.saved_searches to authenticated;
grant insert (id, service) on public.listings to authenticated;
grant update (title, description, rules, pricing_mode, base_price_bani, extra_pet_bani, late_pickup_after, late_pickup_bani, duration_min, long_duration_min, long_price_bani, place_id, radius_km, species, dog_sizes, max_pets, home_type, fenced_yard, has_own_pets, has_children, smoke_free, min_notice_hours, cancel_policy, checkin_from, checkout_until) on public.listings to authenticated;
grant insert (listing_id, path, position, alt), update (position, alt), delete on public.listing_photos to authenticated;
grant insert (listing_id, start_date, end_date, price_bani, label), delete on public.listing_special_prices to authenticated;
grant select on public.listing_moderation, public.care_requests, public.bookings, public.proposals, public.messages, public.message_reads, public.meetings, public.meeting_checks, public.booking_handover, public.care_entries, public.cases, public.audit_events, public.blocks to authenticated;
grant insert (blocked_id), delete on public.blocks to authenticated;
grant select on public.notifications to authenticated; grant update (read_at) on public.notifications to authenticated;

-- Funcțiile din API
do $$ declare f record; begin
  for f in select p.oid::regprocedure sig, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname in ('public','private') and p.prokind = 'f' loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    if f.proname in ('quote_listing','search_places','search_listings','get_listing','public_listing_urls','worker_claim_emails','worker_email_result','worker_maintenance') then execute format('grant execute on function %s to anon, authenticated', f.sig); end if;
  end loop;
  for f in select p.oid::regprocedure sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.prokind = 'f' and p.proname not like 'worker%' loop
    execute format('grant execute on function %s to authenticated', f.sig); end loop;
  -- doar funcțiile folosite direct în politici
  for f in select p.oid::regprocedure sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'private' and p.proname in ('is_moderator','is_party','can_open_private','can_see_journal','can_see_pet','can_see_pet_private','can_see_profile') loop
    execute format('grant execute on function %s to anon, authenticated', f.sig); end loop;
end $$;

-- Fișiere
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types) values
  ('public-media','public-media',true,3145728,array['image/webp']), ('private-media','private-media',false,3145728,array['image/webp']) on conflict (id) do nothing;
create function private.uid_or_null(p text) returns uuid language plpgsql immutable as $$ begin return p::uuid; exception when others then return null; end $$;
create function private.storage_read(p_name text) returns boolean language sql stable security definer set search_path = '' as $$
  select case split_part(p_name,'/',1) when 'pet' then private.can_see_pet(private.uid_or_null(split_part(p_name,'/',2)))
    when 'chat' then private.is_party(private.uid_or_null(split_part(p_name,'/',2))) when 'journal' then private.can_see_journal(private.uid_or_null(split_part(p_name,'/',2))) else false end $$;
create function private.storage_write(p_name text) returns boolean language sql stable security definer set search_path = '' as $$
  select case split_part(p_name,'/',1) when 'pet' then exists(select 1 from public.pets where id = private.uid_or_null(split_part(p_name,'/',2)) and owner_id = auth.uid())
    when 'chat' then exists(select 1 from public.bookings where id = private.uid_or_null(split_part(p_name,'/',2)) and auth.uid() in (owner_id,sitter_id) and status in ('requested','confirmed','in_progress','completed'))
    when 'journal' then exists(select 1 from public.bookings where id = private.uid_or_null(split_part(p_name,'/',2)) and sitter_id = auth.uid() and status = 'in_progress') else false end $$;
create function private.own_public(p_name text) returns boolean language sql stable security definer set search_path = '' as $$
  select split_part(p_name,'/',1) in ('listing','profile') and split_part(p_name,'/',2) = auth.uid()::text and exists(select 1 from public.profiles where id=auth.uid() and status='active') $$;
revoke all on function private.uid_or_null(text), private.storage_read(text), private.storage_write(text), private.own_public(text) from public;
grant execute on function private.storage_read(text), private.storage_write(text), private.own_public(text) to authenticated;
create policy media_private_read on storage.objects for select to authenticated using (bucket_id = 'private-media' and private.storage_read(name));
create policy media_private_write on storage.objects for insert to authenticated with check (bucket_id = 'private-media' and private.storage_write(name));
create policy media_private_delete on storage.objects for delete to authenticated using (bucket_id = 'private-media' and owner_id = auth.uid()::text);
create policy media_public_own on storage.objects for select to authenticated using (bucket_id = 'public-media' and private.own_public(name));
create policy media_public_write on storage.objects for insert to authenticated with check (bucket_id = 'public-media' and private.own_public(name));
create policy media_public_delete on storage.objects for delete to authenticated using (bucket_id = 'public-media' and private.own_public(name));

-- Canale private
create policy rt_read on realtime.messages for select to authenticated using (
  (split_part(realtime.topic(),':',1) = 'user' and split_part(realtime.topic(),':',2) = auth.uid()::text)
  or (split_part(realtime.topic(),':',1) = 'booking' and private.is_party(nullif(split_part(realtime.topic(),':',2),'')::uuid)));

-- Program de întreținere (dacă pg_cron există; altfel îl apelează /api/cron).
do $$ begin
  create extension if not exists pg_cron;
  perform cron.schedule('intretinere', '*/10 * * * *', 'select private.maintenance()');
exception when others then raise notice 'pg_cron indisponibil: %', sqlerrm; end $$;
