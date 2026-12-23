-- Schema de bază. Datele private stau în tabele separate; scrierile sensibile trec doar prin funcții.
create extension if not exists btree_gist with schema extensions;
create extension if not exists unaccent with schema extensions;
create extension if not exists pg_trgm with schema extensions;
create extension if not exists pgcrypto with schema extensions;

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated;

-- Nimic nu este expus implicit prin API.
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
alter default privileges revoke execute on functions from public;

create table public.places (
  id int primary key,
  kind text not null check (kind in ('judet','uat','sector','localitate','cartier')),
  name text not null, name_search text not null, parent_id int,
  county_code text not null, county_name text not null,
  lat double precision not null, lon double precision not null,
  population int not null default 0, label text not null
);
create index places_search_trgm on public.places using gin (name_search extensions.gin_trgm_ops);
create index places_parent on public.places(parent_id);

create table public.profiles (
  id uuid primary key,
  first_name text not null check (char_length(first_name) between 1 and 40),
  bio text not null default '' check (char_length(bio) <= 1000),
  photo_path text check (char_length(photo_path) <= 200),
  home_place_id int references public.places(id),
  status text not null default 'active' check (status in ('active','suspended','deleted')),
  approved_at timestamptz,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);
create table public.profile_private (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  last_name text not null default '' check (char_length(last_name) <= 60),
  phone text not null default '' check (char_length(phone) <= 30),
  adult_declared_at timestamptz,
  terms_version text,
  email_notifications boolean not null default true,
  updated_at timestamptz not null default now()
);
create table private.user_roles (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  role text not null check (role in ('moderator','admin')),
  granted_at timestamptz not null default now(), granted_by text not null default 'bootstrap'
);

create table public.pets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  species text not null check (species in ('caine','pisica','iepure','rozatoare','pasare','testoasa')),
  breed text not null default '' check (char_length(breed) <= 60),
  birth_year int check (birth_year between 1980 and 2100),
  weight_kg numeric(5,1) check (weight_kg > 0 and weight_kg < 200),
  sex text not null default 'necunoscut' check (sex in ('mascul','femela','necunoscut')),
  neutered text not null default 'necunoscut' check (neutered in ('da','nu','necunoscut')),
  photo_path text check (char_length(photo_path) <= 200),
  temperament text not null default '' check (char_length(temperament) <= 600),
  ok_dogs text not null default 'necunoscut' check (ok_dogs in ('da','nu','necunoscut')),
  ok_cats text not null default 'necunoscut' check (ok_cats in ('da','nu','necunoscut')),
  ok_kids text not null default 'necunoscut' check (ok_kids in ('da','nu','necunoscut')),
  routine text not null default '' check (char_length(routine) <= 1000),
  known_risks text not null default '' check (char_length(known_risks) <= 600),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  constraint dog_needs_weight check (species <> 'caine' or weight_kg is not null)
);
create index pets_owner on public.pets(owner_id);
create table public.pet_private (
  pet_id uuid primary key references public.pets(id) on delete cascade,
  care_instructions text not null default '' check (char_length(care_instructions) <= 2000),
  restrictions text not null default '' check (char_length(restrictions) <= 1000),
  allergies text not null default '' check (char_length(allergies) <= 600),
  vet_name text not null default '' check (char_length(vet_name) <= 120),
  vet_phone text not null default '' check (char_length(vet_phone) <= 30),
  emergency_name text not null default '' check (char_length(emergency_name) <= 80),
  emergency_phone text not null default '' check (char_length(emergency_phone) <= 30)
);

create table public.sitter_settings (
  user_id uuid primary key default auth.uid() references public.profiles(id) on delete cascade,
  provider_type text not null default 'particular' check (provider_type in ('particular','profesionist')),
  home_capacity int not null default 1 check (home_capacity between 1 and 10),
  experience_years int not null default 0 check (experience_years between 0 and 70),
  experience_text text not null default '' check (char_length(experience_text) <= 1000),
  calendar_confirmed_at timestamptz not null default now()
);
create table public.sitter_weekly (
  user_id uuid not null default auth.uid() references public.sitter_settings(user_id) on delete cascade,
  weekday int not null check (weekday between 1 and 7),
  start_min int not null check (start_min between 0 and 1439),
  end_min int not null check (end_min between 1 and 1440),
  primary key (user_id, weekday), check (end_min > start_min)
);
create table public.sitter_exceptions (
  user_id uuid not null default auth.uid() references public.sitter_settings(user_id) on delete cascade,
  day date not null, available boolean not null,
  start_min int not null default 0 check (start_min between 0 and 1439),
  end_min int not null default 1440 check (end_min between 1 and 1440),
  primary key (user_id, day), check (end_min > start_min)
);

create table public.listings (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique default substr(replace(gen_random_uuid()::text,'-',''),1,10),
  owner_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  service text not null check (service in ('boarding','house_sitting','drop_in','walking','day_care')),
  status text not null default 'draft' check (status in ('draft','pending','approved','rejected','paused','archived')),
  needs_review boolean not null default false,
  title text not null default '' check (char_length(title) <= 90),
  description text not null default '' check (char_length(description) <= 3000),
  rules text not null default '' check (char_length(rules) <= 1500),
  pricing_mode text check (pricing_mode in ('GRATUIT','CU_TARIF')),
  base_price_bani int check (base_price_bani between 100 and 1000000),
  extra_pet_bani int not null default 0 check (extra_pet_bani between 0 and 1000000),
  late_pickup_after time,
  late_pickup_bani int not null default 0 check (late_pickup_bani between 0 and 1000000),
  duration_min int check (duration_min in (15,20,30,45,60,90,120)),
  long_duration_min int check (long_duration_min in (30,45,60,90,120,180)),
  long_price_bani int check (long_price_bani between 100 and 1000000),
  place_id int references public.places(id),
  radius_km int not null default 3 check (radius_km between 1 and 50),
  species text[] not null default '{}' check (species <@ array['caine','pisica','iepure','rozatoare','pasare','testoasa']),
  dog_sizes text[] not null default '{}' check (dog_sizes <@ array['mic','mediu','mare','foarte_mare']),
  max_pets int not null default 1 check (max_pets between 1 and 10),
  home_type text check (home_type in ('apartament','casa')),
  fenced_yard boolean not null default false,
  has_own_pets boolean not null default false,
  has_children boolean not null default false,
  smoke_free boolean not null default true,
  min_notice_hours int not null default 24 check (min_notice_hours between 0 and 720),
  cancel_policy text not null default 'flexibila' check (cancel_policy in ('flexibila','moderata','stricta')),
  checkin_from time not null default '09:00', checkout_until time not null default '20:00',
  approved_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  constraint free_has_no_prices check (pricing_mode is distinct from 'GRATUIT' or
    (base_price_bani is null and extra_pet_bani = 0 and late_pickup_bani = 0 and long_price_bani is null)),
  constraint walking_only_dogs check (service <> 'walking' or species <@ array['caine']),
  constraint long_pair check ((long_duration_min is null) or (long_duration_min > duration_min)),
  constraint live_is_complete check (status not in ('pending','approved','paused') or (
    title <> '' and description <> '' and pricing_mode is not null and place_id is not null and cardinality(species) > 0
    and (pricing_mode = 'GRATUIT' or base_price_bani is not null)
    and (service not in ('drop_in','walking') or duration_min is not null)
    and (not ('caine' = any(species)) or cardinality(dog_sizes) > 0)))
);
create index listings_live on public.listings(service, place_id) where status = 'approved';
create index listings_owner on public.listings(owner_id);
create table public.listing_photos (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings(id) on delete cascade,
  path text not null check (char_length(path) <= 200), position int not null default 0,
  alt text not null default '' check (char_length(alt) <= 120), created_at timestamptz not null default now()
);
create index listing_photos_listing on public.listing_photos(listing_id, position);
create table public.listing_special_prices (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings(id) on delete cascade,
  start_date date not null, end_date date not null check (end_date > start_date),
  price_bani int not null check (price_bani between 100 and 1000000),
  label text not null default '' check (char_length(label) <= 60),
  constraint special_no_overlap exclude using gist (listing_id extensions.gist_uuid_ops with =, daterange(start_date,end_date) with &&)
);
create table public.listing_moderation (
  listing_id uuid primary key references public.listings(id) on delete cascade,
  note text not null default '', decided_at timestamptz not null default now()
);

create table public.favorites (
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  listing_id uuid not null references public.listings(id) on delete cascade,
  created_at timestamptz not null default now(), primary key (user_id, listing_id)
);
create table public.saved_searches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  label text not null check (char_length(label) between 1 and 160),
  query text not null check (char_length(query) <= 1500),
  service text not null, place_id int references public.places(id), radius_km int not null default 5,
  created_at timestamptz not null default now(), unique (user_id, query)
);

create table public.care_requests (
  id uuid primary key default gen_random_uuid(), client_key uuid not null,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  service text not null check (service in ('boarding','house_sitting','drop_in','walking','day_care')),
  place_id int not null references public.places(id), radius_km int not null default 5 check (radius_km between 1 and 50),
  schedule jsonb not null, starts_at timestamptz not null, ends_at timestamptz not null, unit_count int not null,
  pet_ids uuid[] not null check (cardinality(pet_ids) between 1 and 6),
  budget_mode text not null check (budget_mode in ('DOAR_GRATUIT','BUGET','BUGET_DESCHIS')),
  budget_bani int check (budget_bani between 100 and 10000000),
  description text not null default '' check (char_length(description) <= 1500),
  status text not null default 'open' check (status in ('open','matched','closed','expired','hidden')),
  is_demo boolean not null default false,
  expires_at timestamptz not null, created_at timestamptz not null default now(),
  check ((budget_mode = 'BUGET') = (budget_bani is not null)), unique (owner_id, client_key)
);
create index care_requests_open on public.care_requests(service, starts_at) where status = 'open';

create table public.bookings (
  id uuid primary key default gen_random_uuid(), client_key uuid not null, created_by uuid not null references public.profiles(id),
  owner_id uuid not null references public.profiles(id), sitter_id uuid not null references public.profiles(id),
  listing_id uuid not null references public.listings(id), service text not null,
  request_id uuid references public.care_requests(id),
  rebook_of uuid references public.bookings(id),
  status text not null default 'requested' check (status in
    ('requested','confirmed','in_progress','completed','declined','withdrawn','expired','closed','cancelled','no_show')),
  version int not null default 0, pet_ids uuid[] not null,
  starts_at timestamptz not null, ends_at timestamptz not null,
  total_bani int not null default 0 check (total_bani >= 0),
  expires_at timestamptz not null, first_sitter_reply_at timestamptz,
  confirmed_at timestamptz, started_at timestamptz, received_by_owner_at timestamptz,
  sitter_finished_at timestamptz, owner_finished_at timestamptz, completed_at timestamptz,
  completion_mode text check (completion_mode in ('bilateral','unilateral')),
  closed_by uuid, closed_reason text check (char_length(closed_reason) <= 600), closed_at timestamptz,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check (owner_id <> sitter_id), unique (created_by, client_key)
);
create unique index one_winner_per_request on public.bookings(request_id)
  where request_id is not null and status in ('confirmed','in_progress','completed','no_show');
create unique index one_offer_per_sitter on public.bookings(request_id, sitter_id) where request_id is not null and status = 'requested';
create index bookings_owner on public.bookings(owner_id, created_at desc);
create index bookings_sitter on public.bookings(sitter_id, created_at desc);
create index bookings_request on public.bookings(request_id);
create index bookings_listing on public.bookings(listing_id);
create index bookings_pets on public.bookings using gin (pet_ids);

-- Fiecare versiune a ofertei este imuabilă ca preț; se schimbă doar acceptările și starea.
create table public.proposals (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  version int not null, kind text not null check (kind in ('initial','offer','change')),
  author_id uuid not null references public.profiles(id), client_key uuid not null,
  status text not null default 'active' check (status in ('active','superseded','accepted','rejected')),
  schedule jsonb not null, pet_ids uuid[] not null, pets_snapshot jsonb not null,
  quote jsonb not null, override jsonb not null default '{}', rules_snapshot jsonb not null default '{}',
  pricing_mode text not null check (pricing_mode in ('GRATUIT','CU_TARIF')),
  currency text not null default 'RON' check (currency = 'RON'),
  total_bani int not null check (total_bani >= 0),
  note text not null default '' check (char_length(note) <= 1000),
  owner_accepted_at timestamptz, sitter_accepted_at timestamptz, created_at timestamptz not null default now(),
  check ((pricing_mode = 'GRATUIT') = (total_bani = 0)),
  unique (booking_id, version), unique (booking_id, client_key)
);

create table public.booking_slots (
  id bigint generated always as identity primary key,
  booking_id uuid not null references public.bookings(id) on delete cascade,
  sitter_id uuid not null, grp text not null check (grp in ('home','away','session')),
  during tstzrange not null check (not isempty(during)), pets int not null check (pets > 0),
  constraint away_exclusive exclude using gist (sitter_id extensions.gist_uuid_ops with =, during with &&) where (grp = 'away'),
  constraint session_exclusive exclude using gist (sitter_id extensions.gist_uuid_ops with =, during with &&) where (grp = 'session')
);
create index booking_slots_booking on public.booking_slots(booking_id);
create index booking_slots_sitter on public.booking_slots using gist (sitter_id extensions.gist_uuid_ops, during);
create table public.pet_slots (
  id bigint generated always as identity primary key,
  booking_id uuid not null references public.bookings(id) on delete cascade,
  pet_id uuid not null, during tstzrange not null check (not isempty(during)),
  constraint pet_exclusive exclude using gist (pet_id extensions.gist_uuid_ops with =, during with &&)
);
create index pet_slots_booking on public.pet_slots(booking_id);

create table public.messages (
  id bigint generated always as identity primary key,
  booking_id uuid not null references public.bookings(id) on delete cascade,
  sender_id uuid references public.profiles(id), client_key uuid not null,
  kind text not null default 'text' check (kind in ('text','system')),
  body text not null default '' check (char_length(body) <= 3000), image_path text check (char_length(image_path) <= 200),
  created_at timestamptz not null default now(), unique (booking_id, client_key), check (body <> '' or image_path is not null)
);
create index messages_booking on public.messages(booking_id, id);
create table public.message_reads (
  booking_id uuid not null references public.bookings(id) on delete cascade, user_id uuid not null references public.profiles(id) on delete cascade,
  last_read_id bigint not null default 0, primary key (booking_id, user_id)
);
create table public.meetings (
  id uuid primary key default gen_random_uuid(), booking_id uuid not null references public.bookings(id) on delete cascade,
  proposed_by uuid not null references public.profiles(id), starts_at timestamptz not null,
  mode text not null check (mode in ('in_persoana','video')), place_text text not null default '' check (char_length(place_text) <= 200),
  status text not null default 'proposed' check (status in ('proposed','accepted','declined','superseded')),
  created_at timestamptz not null default now()
);
create unique index one_live_meeting on public.meetings(booking_id) where status in ('proposed','accepted');
create table public.meeting_checks (
  booking_id uuid not null references public.bookings(id) on delete cascade, item text not null check (item in
    ('comportament','rutina','compatibilitate','hrana','singur','urgente','predare','comunicare')),
  checked_by uuid not null, checked_at timestamptz not null default now(), primary key (booking_id, item)
);
create table public.booking_handover (
  booking_id uuid primary key references public.bookings(id) on delete cascade,
  address text not null default '' check (char_length(address) <= 300),
  owner_phone text not null default '' check (char_length(owner_phone) <= 30), sitter_phone text not null default '' check (char_length(sitter_phone) <= 30),
  emergency_plan text not null default '' check (char_length(emergency_plan) <= 1500),
  notes text not null default '' check (char_length(notes) <= 1500), updated_at timestamptz not null default now()
);
create table public.care_entries (
  id bigint generated always as identity primary key, booking_id uuid not null references public.bookings(id) on delete cascade,
  author_id uuid not null references public.profiles(id), client_key uuid not null,
  kind text not null check (kind in ('start','hrana','apa','plimbare','litiera','joaca','medicatie','observatie','problema','final')),
  note text not null default '' check (char_length(note) <= 1000), photo_path text check (char_length(photo_path) <= 200),
  created_at timestamptz not null default now(), unique (booking_id, client_key)
);
create index care_entries_booking on public.care_entries(booking_id, id);

create table public.reviews (
  id uuid primary key default gen_random_uuid(), booking_id uuid not null references public.bookings(id) on delete cascade,
  author_id uuid not null references public.profiles(id), target_id uuid not null references public.profiles(id),
  listing_id uuid not null references public.listings(id) on delete cascade,
  direction text not null check (direction in ('owner_to_sitter','sitter_to_owner')),
  rating int not null check (rating between 1 and 5), body text not null default '' check (char_length(body) <= 1500),
  published_at timestamptz, hidden_at timestamptz, is_demo boolean not null default false,
  created_at timestamptz not null default now(), unique (booking_id, author_id), check (author_id <> target_id)
);
create index reviews_target on public.reviews(target_id) where published_at is not null and hidden_at is null;

create table public.cases (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('report','incident','appeal')), reporter_id uuid not null references public.profiles(id),
  target_type text not null check (target_type in ('listing','profile','request','review','booking','decision')), target_id uuid,
  booking_id uuid references public.bookings(id) on delete cascade, reason text not null check (char_length(reason) between 1 and 80),
  details text not null default '' check (char_length(details) <= 3000), severity text not null default 'normal' check (severity in ('normal','urgent')),
  status text not null default 'open' check (status in ('open','in_review','resolved')),
  resolution text not null default '' check (char_length(resolution) <= 2000), place_id int,
  is_demo boolean not null default false, created_at timestamptz not null default now(), resolved_at timestamptz
);
create index cases_status on public.cases(status, created_at);
create table public.blocks (
  blocker_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(), primary key (blocker_id, blocked_id), check (blocker_id <> blocked_id)
);
create table public.audit_events (
  id bigint generated always as identity primary key, actor_id uuid, action text not null, entity text not null, entity_id text,
  reason text not null default '', data jsonb not null default '{}', created_at timestamptz not null default now()
);
create index audit_entity on public.audit_events(entity, entity_id);

create table public.notifications (
  id bigint generated always as identity primary key, user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null, title text not null, body text not null default '', href text not null,
  dedupe_key text not null, read_at timestamptz, created_at timestamptz not null default now(), unique (user_id, dedupe_key)
);
create index notifications_user on public.notifications(user_id, id desc);
create table private.email_outbox (
  id bigint generated always as identity primary key, notification_id bigint not null unique references public.notifications(id) on delete cascade,
  attempts int not null default 0, next_attempt_at timestamptz not null default now(), locked_until timestamptz,
  sent_at timestamptz, last_error text, created_at timestamptz not null default now()
);
create index email_outbox_due on private.email_outbox(next_attempt_at) where sent_at is null;
create table private.worker_tokens (name text primary key, token_hash text not null);
create table private.search_events (
  id bigint generated always as identity primary key, search_key uuid not null unique, service text, place_id int, county_code text,
  results int not null, free_only boolean not null default false, is_demo boolean not null default false, created_at timestamptz not null default now()
);
create table private.rate_events (user_id uuid not null, action text not null, created_at timestamptz not null default now());
create index rate_events_idx on private.rate_events(user_id, action, created_at);

do $$ declare t record; begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t.tablename);
    execute format('revoke all on public.%I from anon, authenticated', t.tablename);
  end loop;
end $$;
