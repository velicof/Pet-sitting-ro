// Date demo deterministe, legate de ziua curentă. Folosire: npm run demo | npm run demo:sterge
// Pe o bază care nu este locală cere în plus --permite-la-distanta și refuză o bază cu membri reali.
import { createHash, randomBytes } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';
import pg from 'pg';
import sharp from 'sharp';
import { isLocal, localStack, readEnv } from '../lib.mjs';
import { CATS, DOGS, portrait, SCENES } from './art.mjs';

const args = process.argv.slice(2);
const remote = args.includes('--permite-la-distanta');
const env = remote ? process.env : { ...localStack(), ...process.env };
const DB = env.DEMO_DB_URL ?? env.DB_URL,
  API = env.DEMO_API_URL ?? env.API_URL,
  KEY = env.DEMO_PUBLISHABLE_KEY ?? env.PUBLISHABLE_KEY;
if (!DB || !API || !KEY) throw new Error('Lipsesc DEMO_DB_URL, DEMO_API_URL sau DEMO_PUBLISHABLE_KEY.');
if (!remote && (!isLocal(DB) || !isLocal(API))) throw new Error('Datele demo se instalează implicit doar pe baza locală.');
const sql = new pg.Client({ connectionString: DB, ssl: isLocal(DB) ? false : { rejectUnauthorized: false } });
await sql.connect();
const q = async (t, p) => (await sql.query(t, p)).rows;
const uid = (s) => {
  const h = createHash('sha256')
    .update('demo:' + s)
    .digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
};
const day = (n) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Bucharest' }).format(new Date(Date.now() + n * 864e5));

async function clear() {
  await sql.query('begin');
  await sql.query(
    `create temp table d on commit drop as select id from public.profiles where is_demo and id in (select id from auth.users where email like '%@demo.invalid')`,
  );
  await sql.query(
    `delete from public.cases where reporter_id in (select id from d) or booking_id in (select id from public.bookings where owner_id in (select id from d) or sitter_id in (select id from d))`,
  );
  await sql.query(`update public.bookings set rebook_of = null where owner_id in (select id from d)`);
  await sql.query(`delete from public.bookings where owner_id in (select id from d) or sitter_id in (select id from d)`);
  await sql.query(`delete from public.profiles where id in (select id from d)`);
  await sql.query(`delete from auth.users where id in (select id from d)`);
  await sql.query(`delete from private.search_events where is_demo`);
  await sql.query('commit');
}
if (args.includes('--sterge')) {
  await clear();
  console.log('Datele demo au fost șterse.');
  await sql.end();
  process.exit(0);
}
const [{ n: real }] = await q(`select count(*)::int n from public.profiles where not is_demo and status <> 'deleted'`);
if (!isLocal(DB) && real > 0) throw new Error('Baza are membri reali. Datele demo nu se instalează aici.');
await clear();

const PASS = readEnv('.env.demo').DEMO_PASSWORD || randomBytes(9).toString('base64url') + '-7a';
const DT = 900001;
const place = async (label, county) =>
  (
    await q(`select id, label from public.places where name = $1 and county_code = $2 order by (kind='cartier') desc, population desc limit 1`, [
      label,
      county,
    ])
  )[0]?.id ??
  (() => {
    throw new Error('Loc negăsit: ' + label);
  })();
const P = {
  dt: DT,
  gh: await place('Ghencea', 'B'),
  lu: await place('Lujerului', 'B'),
  mi: await place('Militari', 'B'),
  cr: await place('Crângași', 'B'),
  ti: await place('Titan', 'B'),
  cj: await place('Cluj-Napoca', 'CJ'),
  tm: await place('Timișoara', 'TM'),
  is: await place('Iași', 'IS'),
  bv: await place('Brașov', 'BV'),
};
// cheie, prenume, portret, ani experiență, prezentare, tip, capacitate, aprobat
const PEOPLE = [
  ['ana', 'Ana', 0, 0, 'Locuiesc cu Bruno și Miți în Drumul Taberei. Plec des în weekend.', 'particular', 1, false],
  ['mihai', 'Mihai', 1, 8, 'Am crescut cu câini și lucrez de acasă. Trimit fotografii în fiecare seară.', 'particular', 3, true],
  ['ioana', 'Ioana', 2, 4, 'Fost voluntar la un adăpost. Am răbdare cu animalele timide.', 'profesionist', 2, true],
  ['radu', 'Radu', 3, 0, 'Am o cățea mare și blândă, Luna.', 'particular', 1, false],
  ['moderator', 'Echipa demo', 5, 0, '', 'particular', 1, false],
  ['elena', 'Elena', 4, 12, 'Pensionară, acasă toată ziua. Pisicile sunt slăbiciunea mea.', 'particular', 2, true],
  ['vlad', 'Vlad', 1, 2, 'Alerg în parc în fiecare dimineață și iau cu plăcere un câine energic.', 'particular', 1, true],
  ['carmen', 'Carmen', 0, 15, 'Tehnician veterinar. Pot urma indicațiile medicului pentru medicație.', 'profesionist', 4, true],
  ['george', 'George', 5, 6, 'Casă cu curte și un câine bătrân, foarte calm.', 'particular', 3, true],
  ['simona', 'Simona', 2, 1, 'Studentă la medicină veterinară, la început de drum.', 'particular', 1, true],
  ['dan', 'Dan', 3, 5, 'Plimbări lungi, cu orice vreme.', 'profesionist', 1, true],
  ['oana', 'Oana', 4, 3, 'Apartament liniștit, fără alte animale.', 'particular', 1, true],
  ['paul', 'Paul', 1, 9, 'Am grijă și de iepuri, păsări sau țestoase.', 'particular', 3, true],
  ['irina', 'Irina', 0, 7, 'Lucrez de acasă și am plasă la toate geamurile.', 'particular', 2, true],
  ['tudor', 'Tudor', 5, 10, 'Curte mare și mult loc de alergat.', 'profesionist', 5, true],
  ['alina', 'Alina', 2, 2, 'Îmi place să cunosc animalul înainte de prima vizită.', 'particular', 1, false],
];
const HASH = (await q(`select extensions.crypt($1, extensions.gen_salt('bf', 10)) h`, [PASS]))[0].h;
const ids = {};
await sql.query('begin');
for (const [k, name, , years, bio, type, cap, ok] of PEOPLE) {
  const id = (ids[k] = uid(k)),
    email = `${k}@demo.invalid`;
  await q(
    `insert into auth.users(instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at,confirmation_token,recovery_token,email_change_token_new,email_change)
    values ('00000000-0000-0000-0000-000000000000',$1,'authenticated','authenticated',$2,$3,now(),'{"provider":"email","providers":["email"]}',$4,now(),now(),'','','','')`,
    [id, email, HASH, JSON.stringify({ first_name: name, adult: 'da', terms: 'demo' })],
  );
  await q(
    `insert into auth.identities(id,user_id,provider_id,provider,identity_data,created_at,updated_at,last_sign_in_at) values (gen_random_uuid(),$1,$2,'email',$3,now(),now(),now())`,
    [id, id, JSON.stringify({ sub: id, email })],
  );
  await q(`update public.profiles set is_demo = true, bio = $2, home_place_id = $3, created_at = now() - make_interval(days => $4) where id = $1`, [
    id,
    bio,
    DT,
    k === 'simona' || k === 'alina' ? 6 : 200 + years * 9,
  ]);
  await q(`update public.profile_private set email_notifications = false where user_id = $1`, [id]);
  if (type && !['ana', 'radu', 'moderator'].includes(k)) {
    await q(`insert into public.sitter_settings(user_id,provider_type,home_capacity,experience_years,experience_text) values ($1,$2,$3,$4,$5)`, [
      id,
      type,
      cap,
      years,
      years ? 'Referințe la cerere, după ce vorbim.' : '',
    ]);
    await q(`insert into public.sitter_weekly select $1, d, 420, 1260 from generate_series(1,7) d`, [id]);
  }
  PEOPLE.find((x) => x[0] === k).ok = ok;
}
await q(`insert into private.user_roles(user_id, role, granted_by) values ($1,'admin','demo')`, [ids.moderator]);
await sql.query('commit');

// Imaginile se încarcă prin contul fiecărei persoane, cu aceleași drepturi ca în aplicație.
const cl = {};
async function as(k) {
  if (cl[k]) return cl[k];
  const c = createClient(API, KEY, { auth: { persistSession: false } });
  const { error } = await c.auth.signInWithPassword({ email: `${k}@demo.invalid`, password: PASS });
  if (error) throw error;
  return (cl[k] = c);
}
async function put(k, bucket, path, svg) {
  const c = await as(k);
  const src = sharp(Buffer.from(svg));
  const full = await src.clone().webp({ quality: 82 }).toBuffer(),
    small = await src.clone().resize(480).webp({ quality: 76 }).toBuffer();
  for (const [p, b] of [
    [path, full],
    [path.replace('.webp', '_t.webp'), small],
  ]) {
    const { error } = await c.storage.from(bucket).upload(p, b, { contentType: 'image/webp', cacheControl: '31536000' });
    if (error && !/exists/i.test(error.message)) throw error;
  }
  return path;
}
const scene = (name, i) => SCENES[name](['canapea', 'bucatarie', 'pervaz'].includes(name) ? CATS[i % 4] : name === 'iepure' ? {} : DOGS[i % 5]);
await Promise.all(
  PEOPLE.map(async ([k, , pic]) => {
    const path = await put(k, 'public-media', `profile/${ids[k]}/${uid('p' + k)}.webp`, portrait(pic));
    await q(`update public.profiles set photo_path = $2, approved_at = null where id = $1`, [ids[k], path]);
  }),
);
await q(`update public.profiles set approved_at = now() where id = any($1)`, [PEOPLE.filter((x) => x[7]).map((x) => ids[x[0]])]);

const PETS = [
  [
    'bruno',
    'ana',
    'Bruno',
    'caine',
    14,
    'Metis',
    2021,
    'Prietenos, puțin neliniștit la artificii.',
    'da',
    'da',
    'da',
    'Mic dejun la 8, trei plimbări pe zi.',
    'Trage în lesă când vede porumbei.',
    'sufragerie',
    0,
  ],
  [
    'miti',
    'ana',
    'Miți',
    'pisica',
    4.2,
    'Europeană',
    2019,
    'Se ascunde la început, apoi vine singură.',
    'nu',
    'da',
    'da',
    'Hrană uscată la discreție, litiera seara.',
    'Se sperie de câinii necunoscuți.',
    'canapea',
    1,
  ],
  [
    'luna',
    'radu',
    'Luna',
    'caine',
    32,
    'Ciobănesc mioritic',
    2018,
    'Calmă și răbdătoare.',
    'da',
    'nu',
    'da',
    'Două plimbări lungi.',
    'Fuge după pisici.',
    'curte',
    2,
  ],
];
for (const [k, o, name, sp, kg, breed, year, temp, d, c, ch, rout, risk, sc, i] of PETS) {
  await q(
    `insert into public.pets(id,owner_id,name,species,weight_kg,breed,birth_year,temperament,ok_dogs,ok_cats,ok_kids,routine,known_risks,neutered) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'da')`,
    [uid(k), ids[o], name, sp, kg, breed, year, temp, d, c, ch, rout, risk],
  );
  await q(
    `insert into public.pet_private(pet_id,care_instructions,restrictions,allergies,vet_name,vet_phone,emergency_name,emergency_phone) values ($1,$2,'Fără oase gătite.','Nu are alergii cunoscute.','Clinica Demo','0700 000 001','Contact demo','0700 000 002')`,
    [uid(k), sp === 'caine' ? 'Lesa și hamul sunt în rucsacul albastru.' : 'Se joacă seara, înainte de masă.'],
  );
  await put(o, 'private-media', `pet/${uid(k)}/${uid('f' + k)}.webp`, scene(sc, i));
  await q(`update public.pets set photo_path = $2 where id = $1`, [uid(k), `pet/${uid(k)}/${uid('f' + k)}.webp`]);
}
const ALL = ['mic', 'mediu', 'mare', 'foarte_mare'],
  SM = ['mic', 'mediu'];
// persoană, serviciu, loc, titlu, lei (0 = gratuit), câmpuri, imagini, descriere
const L = [
  [
    'mihai',
    'boarding',
    P.dt,
    'Apartament liniștit lângă Parcul Moghioroș',
    90,
    {
      extra_pet_bani: 2000,
      late_pickup_after: '20:00',
      late_pickup_bani: 1500,
      max_pets: 2,
      species: ['caine', 'pisica'],
      dog_sizes: SM,
      home_type: 'apartament',
    },
    ['sufragerie', 'pereche', 'parc', 'culcus'],
    'Lucrez de acasă, deci animalul nu stă singur mai mult de o oră sau două. Doarme în sufragerie, pe culcușul lui. Avem parcul la cinci minute și ieșim de trei ori pe zi.\n\nÎnainte de prima cazare ne vedem în parc, ca să ne cunoaștem.',
    'Carnet de vaccinare la zi.\nHrana adusă de acasă.',
  ],
  [
    'mihai',
    'walking',
    P.dt,
    'Plimbare de dimineață, gratuit, în Drumul Taberei',
    0,
    { duration_min: 30, long_duration_min: 60, species: ['caine'], dog_sizes: ALL, max_pets: 2 },
    ['parc', 'alee'],
    'Ies oricum în fiecare dimineață și mai iau cu drag un câine din vecini. Nu cer nimic în schimb.',
  ],
  [
    'ioana',
    'drop_in',
    P.gh,
    'Vizite pentru pisici și câini mici, în Ghencea',
    35,
    {
      duration_min: 30,
      long_duration_min: 60,
      long_price_bani: 5500,
      extra_pet_bani: 1000,
      species: ['caine', 'pisica', 'iepure'],
      dog_sizes: SM,
      max_pets: 3,
      radius_km: 5,
    },
    ['canapea', 'bucatarie'],
    'Hrănesc, schimb apa, curăț litiera și mă joc cu ei. După fiecare vizită las o notă și o fotografie în jurnal.',
  ],
  [
    'ioana',
    'boarding',
    P.gh,
    'Cazare la mine, pentru animale timide',
    80,
    { species: ['caine', 'pisica'], dog_sizes: SM, max_pets: 2, home_type: 'apartament', extra_pet_bani: 1500 },
    ['culcus', 'canapea'],
    'Am o cameră separată și liniștită pentru animalele care au nevoie de timp să se obișnuiască.',
  ],
  [
    'elena',
    'house_sitting',
    P.dt,
    'Dorm la tine și am grijă de pisici',
    110,
    { species: ['pisica', 'pasare', 'testoasa'], max_pets: 4, radius_km: 6 },
    ['pervaz', 'bucatarie'],
    'Pisica rămâne în locul ei, cu rutina ei. Ud și plantele, dacă este nevoie.',
  ],
  [
    'elena',
    'drop_in',
    P.dt,
    'Vizite gratuite pentru vecinii din Drumul Taberei',
    0,
    { duration_min: 30, species: ['pisica', 'pasare', 'testoasa'], max_pets: 3, radius_km: 2 },
    ['bucatarie'],
    'Sunt acasă toată ziua și ajut cu plăcere când pleci pentru scurt timp.',
  ],
  [
    'vlad',
    'walking',
    P.lu,
    'Alergare și plimbare pentru câini energici',
    30,
    { duration_min: 45, long_duration_min: 90, long_price_bani: 5000, species: ['caine'], dog_sizes: ['mediu', 'mare'], max_pets: 1 },
    ['alee', 'parc'],
    'Potrivit pentru câini care au nevoie de mișcare. Mergem în Parcul Moghioroș sau pe străzile liniștite din zonă.',
  ],
  [
    'carmen',
    'boarding',
    P.mi,
    'Cazare cu supraveghere, tehnician veterinar',
    140,
    {
      species: ['caine', 'pisica', 'iepure', 'rozatoare'],
      dog_sizes: ALL,
      max_pets: 3,
      home_type: 'casa',
      fenced_yard: true,
      extra_pet_bani: 6000,
      has_own_pets: true,
      cancel_policy: 'moderata',
    },
    ['curte', 'pereche', 'iepure'],
    'Potrivit pentru animale în vârstă sau aflate sub tratament. Urmez doar indicațiile medicului tău.',
  ],
  [
    'carmen',
    'day_care',
    P.mi,
    'Îngrijire de zi, cu curte',
    70,
    {
      species: ['caine'],
      dog_sizes: ALL,
      max_pets: 2,
      home_type: 'casa',
      fenced_yard: true,
      late_pickup_after: '19:00',
      late_pickup_bani: 2000,
      has_own_pets: true,
    },
    ['curte'],
    'Îl lași dimineața, se joacă și doarme la prânz, iar seara îl iei obosit și mulțumit.',
  ],
  [
    'george',
    'boarding',
    P.cr,
    'Casă cu curte și un câine bătrân și blând',
    75,
    { species: ['caine'], dog_sizes: ALL, max_pets: 2, home_type: 'casa', fenced_yard: true, has_own_pets: true, extra_pet_bani: 2500 },
    ['curte', 'culcus'],
    'Curtea este împrejmuită. Câinele meu are 13 ani și acceptă orice musafir politicos.',
  ],
  [
    'simona',
    'boarding',
    P.dt,
    'Prima gazdă pentru cățelul tău, contra unei cafele',
    0,
    { species: ['caine', 'pisica'], dog_sizes: ['mic'], max_pets: 1, home_type: 'apartament' },
    ['culcus'],
    'Sunt la început și vreau să câștig experiență. Cazarea este gratuită.',
  ],
  [
    'simona',
    'drop_in',
    P.dt,
    'Vizite scurte, după cursuri',
    25,
    { duration_min: 20, species: ['caine', 'pisica'], dog_sizes: SM, max_pets: 2, radius_km: 2 },
    ['canapea'],
    'Pot veni după ora 15, de luni până vineri, și oricând în weekend.',
  ],
  [
    'dan',
    'walking',
    P.gh,
    'Plimbări lungi în Ghencea',
    40,
    { duration_min: 60, species: ['caine'], dog_sizes: ALL, max_pets: 2, extra_pet_bani: 1500 },
    ['parc'],
    'Plimbări în lesă, în ritmul câinelui.',
  ],
  [
    'oana',
    'boarding',
    P.lu,
    'Garsonieră luminoasă, un singur musafir',
    65,
    { species: ['caine', 'pisica'], dog_sizes: ['mic'], max_pets: 1, home_type: 'apartament' },
    ['canapea', 'pervaz'],
    'Primesc un singur animal o dată, ca să aibă toată atenția.',
  ],
  [
    'oana',
    'house_sitting',
    P.lu,
    'Stau peste noapte la tine',
    100,
    { species: ['caine', 'pisica'], dog_sizes: ALL, max_pets: 3, radius_km: 8 },
    ['pereche'],
    'Vin seara, plec dimineața și revin la prânz dacă este nevoie.',
  ],
  [
    'paul',
    'boarding',
    P.ti,
    'Iepuri, păsări și țestoase bine primite',
    40,
    { species: ['iepure', 'pasare', 'testoasa', 'rozatoare'], max_pets: 3, home_type: 'apartament' },
    ['iepure'],
    'Am spațiu separat, la temperatură constantă.',
  ],
  [
    'irina',
    'boarding',
    P.cj,
    'Pisici în vacanță, lângă Parcul Central',
    70,
    { species: ['pisica'], max_pets: 2, home_type: 'apartament', extra_pet_bani: 2500 },
    ['pervaz', 'canapea'],
    'Geamuri cu plasă, ansambluri de joacă și multă liniște.',
  ],
  [
    'irina',
    'drop_in',
    P.cj,
    'Vizite la domiciliu în Cluj-Napoca',
    45,
    { duration_min: 30, species: ['pisica', 'caine'], dog_sizes: SM, max_pets: 3, radius_km: 6 },
    ['bucatarie'],
    'Vizite de dimineață și de seară.',
  ],
  [
    'tudor',
    'boarding',
    P.tm,
    'Curte mare în Timișoara',
    85,
    { species: ['caine'], dog_sizes: ALL, max_pets: 3, home_type: 'casa', fenced_yard: true, extra_pet_bani: 3000 },
    ['curte', 'alee'],
    'Câinii aleargă liber în curte și dorm în casă.',
  ],
  [
    'tudor',
    'day_care',
    P.tm,
    'Peste zi în curte',
    50,
    { species: ['caine'], dog_sizes: ALL, max_pets: 3, home_type: 'casa', fenced_yard: true },
    ['curte'],
    'Program de luni până vineri.',
  ],
  [
    'alina',
    'walking',
    P.is,
    'Plimbări în Copou',
    25,
    { duration_min: 30, species: ['caine'], dog_sizes: SM, max_pets: 1 },
    ['alee'],
    'Plimbări scurte, dimineața și seara.',
  ],
  [
    'alina',
    'drop_in',
    P.dt,
    'Vizite de weekend',
    30,
    { duration_min: 30, species: ['pisica'], max_pets: 2 },
    ['canapea'],
    'Disponibilă sâmbăta și duminica.',
    '',
    'pending',
  ],
];
const lid = {};
for (const [i, [k, service, pl, title, price, f, pics, desc, rules = '', status = 'approved']] of L.entries()) {
  const id = (lid[`${k}:${service}`] = uid(`l${k}${service}`));
  const row = { min_notice_hours: service === 'walking' || service === 'drop_in' ? 2 : 12, dog_sizes: [], ...f };
  const cols = Object.keys(row);
  await q(
    `insert into public.listings(id,slug,owner_id,service,status,title,description,rules,pricing_mode,base_price_bani,place_id,approved_at,${cols.join(',')}) values ($1,$2,$3,$4,'draft',$5,$6,$7,$8,$9,$10,$11,${cols.map((_, n) => `$${n + 12}`).join(',')})`,
    [
      id,
      `demo-${k}-${service.replace('_', '-')}`,
      ids[k],
      service,
      title,
      desc,
      rules,
      price ? 'CU_TARIF' : 'GRATUIT',
      price ? price * 100 : null,
      pl,
      status === 'approved' ? new Date() : null,
      ...cols.map((c) => row[c]),
    ],
  );
  for (const [n, s] of pics.entries()) {
    const path = await put(k, 'public-media', `listing/${ids[k]}/${uid(`s${i}-${n}`)}.webp`, scene(s, i + n));
    await q(`insert into public.listing_photos(listing_id,path,position,alt) values ($1,$2,$3,$4)`, [
      id,
      path,
      n,
      `Ilustrație demo pentru anunț, ${n + 1}`,
    ]);
  }
  await q(`update public.listings set status = $2, needs_review = false where id = $1`, [id, status]);
}
// Revelion, tarif special; calendare ocupate sau parțial libere
await q(`insert into public.listing_special_prices(listing_id,start_date,end_date,price_bani,label) values ($1,$2,$3,12000,'Weekend aglomerat')`, [
  lid['mihai:boarding'],
  day(24),
  day(26),
]);
for (let n = 0; n < 60; n++)
  if (n % 9 < 6) await q(`insert into public.sitter_exceptions(user_id,day,available) values ($1,$2,false)`, [ids.george, day(n)]);
for (let n = 2; n < 9; n++) await q(`insert into public.sitter_exceptions(user_id,day,available) values ($1,$2,false)`, [ids.carmen, day(n)]);
await q(`update public.sitter_weekly set start_min = 900 where user_id = $1 and weekday < 6`, [ids.simona]);
await q(`update public.sitter_settings set calendar_confirmed_at = now() - interval '19 days' where user_id = any($1)`, [[ids.oana, ids.paul]]);

async function past(key, owner, k, service, pets, start, nights, price, review, back) {
  const id = uid('b' + key),
    l = lid[`${k}:${service}`],
    total = price * 100 * nights;
  const s = { start_date: day(start), end_date: day(start + nights), start_time: '12:00', end_time: '12:00' };
  const snap = await q(`select id,name,species from public.pets where id = any($1)`, [pets]);
  const [t] = await q(
    `select ($1::date + time '12:00') at time zone 'Europe/Bucharest' a, ($2::date + time '12:00') at time zone 'Europe/Bucharest' z`,
    [s.start_date, s.end_date],
  );
  const done = new Date(+t.z + 36e5),
    before = new Date(+t.a - 5 * 864e5),
    mode = price ? 'CU_TARIF' : 'GRATUIT';
  await q(
    `insert into public.bookings(id,client_key,created_by,owner_id,sitter_id,listing_id,service,status,version,pet_ids,starts_at,ends_at,total_bani,expires_at,first_sitter_reply_at,confirmed_at,started_at,received_by_owner_at,sitter_finished_at,owner_finished_at,completed_at,completion_mode,is_demo,created_at,updated_at)
    values ($1,$2,$3,$3,$4,$5,$6,'completed',1,$7,$8,$9,$10,$8,$11,$12,$8,$8,$13,$13,$13,'bilateral',true,$14,$13)`,
    [
      id,
      uid('k' + key),
      ids[owner],
      ids[k],
      l,
      service,
      pets,
      t.a,
      t.z,
      total,
      new Date(+before + 40 * 6e4),
      new Date(+before + 36e5 * 5),
      done,
      before,
    ],
  );
  const quote = {
    mode,
    currency: 'RON',
    service,
    units: nights,
    pets: pets.length,
    lines: price ? [{ code: 'base', label: '', qty: nights, unit_bani: price * 100, total_bani: total }] : [],
    platform_fee_bani: 0,
    total_bani: total,
    starts_at: t.a,
    ends_at: t.z,
  };
  await q(
    `insert into public.proposals(booking_id,version,kind,author_id,client_key,status,schedule,pet_ids,pets_snapshot,quote,rules_snapshot,pricing_mode,total_bani,owner_accepted_at,sitter_accepted_at,created_at) values ($1,1,'initial',$2,$3,'accepted',$4,$5,$6,$7,$8,$9,$10,$11,$11,$12)`,
    [
      id,
      ids[owner],
      uid('q' + key),
      s,
      pets,
      JSON.stringify(snap),
      quote,
      {
        title: 'Anunț demo',
        rules: '',
        cancel_policy: 'flexibila',
        tariff: { mode, base: price ? price * 100 : null, extra: 0, late: 0, specials: [] },
      },
      mode,
      total,
      new Date(+before + 36e5 * 5),
      before,
    ],
  );
  for (const [n, [who, text]] of [
    [owner, 'Bună! Ne putem vedea înainte, în parc?'],
    [k, 'Sigur, joi după ora 18 este bine.'],
    [owner, 'Perfect, mulțumesc!'],
  ].entries())
    await q(`insert into public.messages(booking_id,sender_id,client_key,body,created_at) values ($1,$2,$3,$4,$5)`, [
      id,
      ids[who],
      uid(`m${key}${n}`),
      text,
      new Date(+before + (n + 1) * 40 * 6e4),
    ]);
  for (const [n, [kind, note]] of [
    ['start', ''],
    ['hrana', 'A mâncat tot.'],
    ['plimbare', 'O oră în parc, fără probleme.'],
    ['final', ''],
  ].entries())
    await q(`insert into public.care_entries(booking_id,author_id,client_key,kind,note,created_at) values ($1,$2,$3,$4,$5,$6)`, [
      id,
      ids[k],
      uid(`j${key}${n}`),
      kind,
      note,
      kind === 'final' ? done : new Date(+t.a + n * 5 * 36e5),
    ]);
  if (review)
    await q(
      `insert into public.reviews(booking_id,author_id,target_id,listing_id,direction,rating,body,published_at,is_demo,created_at) values ($1,$2,$3,$4,'owner_to_sitter',$5,$6,$7,true,$7)`,
      [id, ids[owner], ids[k], l, review[0], review[1], new Date(+done + 864e5)],
    );
  if (back)
    await q(
      `insert into public.reviews(booking_id,author_id,target_id,listing_id,direction,rating,body,published_at,is_demo,created_at) values ($1,$2,$3,$4,'sitter_to_owner',$5,$6,$7,true,$7)`,
      [id, ids[k], ids[owner], l, back[0], back[1], new Date(+done + 864e5)],
    );
}
const B = [uid('bruno')],
  M = [uid('miti')],
  U = [uid('luna')];
await past(
  '1',
  'ana',
  'mihai',
  'boarding',
  B,
  -30,
  3,
  90,
  [5, 'Recenzie demo. Bruno s-a întors liniștit, iar fotografiile din fiecare seară m-au ajutat mult.'],
  [5, 'Comunicare clară.'],
);
await past('2', 'ana', 'mihai', 'boarding', B, -80, 2, 90, [5, 'Recenzie demo. A respectat programul și plimbările.'], [5, '']);
await past('3', 'radu', 'carmen', 'boarding', U, -45, 4, 140, [5, 'Recenzie demo. Foarte atentă la medicația Lunei.'], [4, '']);
await past('4', 'ana', 'elena', 'house_sitting', M, -20, 2, 110, [5, 'Recenzie demo. Miți a ieșit de sub pat din prima seară.'], [5, '']);
await past('5', 'radu', 'george', 'boarding', U, -60, 2, 75, [4, 'Recenzie demo. Curte bună, predarea a întârziat puțin.'], [5, '']);
await past('6', 'ana', 'ioana', 'boarding', M, -110, 2, 80, [5, 'Recenzie demo. Caldă și răbdătoare.'], [5, '']);

// O cerere publică a lui Radu și o cerere directă a Anei, trimise prin funcțiile reale ale aplicației.
const rpc = async (k, fn, a) => {
  const { data, error } = await (await as(k)).rpc(fn, a);
  if (error) throw new Error(`${fn}: ${error.message}`);
  return data;
};
await rpc('radu', 'create_care_request', {
  p_key: uid('cerere1'),
  p: {
    service: 'boarding',
    place_id: P.gh,
    radius_km: 5,
    schedule: { start_date: day(16), end_date: day(19), start_time: '12:00', end_time: '12:00' },
    pet_ids: U,
    budget_mode: 'BUGET_DESCHIS',
    description: 'Luna are nevoie de loc și de două plimbări lungi. Nu se înțelege cu pisicile.',
  },
});
await rpc('ana', 'create_care_request', {
  p_key: uid('cerere2'),
  p: {
    service: 'drop_in',
    place_id: DT,
    radius_km: 5,
    schedule: { from: day(10), to: day(12), times: ['09:00', '18:00'], duration: 30 },
    pet_ids: M,
    budget_mode: 'BUGET',
    budget_bani: 25000,
    description: 'Hrană, apă, litieră și puțină joacă.',
  },
});
const b = await rpc('radu', 'send_booking_request', {
  p_key: uid('directa'),
  p_listing: lid['ioana:drop_in'],
  p_schedule: { from: day(5), to: day(5), times: ['12:00'], duration: 30 },
  p_pets: U,
  p_message: '',
}).catch(() => null);
if (!b)
  await rpc('radu', 'send_booking_request', {
    p_key: uid('directa2'),
    p_listing: lid['mihai:walking'],
    p_schedule: { from: day(6), to: day(6), times: ['09:00'], duration: 60 },
    p_pets: U,
    p_message: 'Bună! Luna este mare, dar merge frumos în lesă. Ar fi loc și pentru ea?',
  });
await q(`update public.notifications set read_at = now() where user_id = any($1) and kind = 'new_request'`, [Object.values(ids)]);
writeFileSync('.env.demo', `# Parola conturilor demo. Fișier local, ignorat de Git.\nDEMO_PASSWORD=${PASS}\n`);
await sql.end();
console.log(`Date demo gata: ${PEOPLE.length} persoane, ${L.length} anunțuri. Parola este în fișierul .env.demo.`);
