// Timpul căutării pe un volum sintetic mare. Totul rulează într-o tranzacție anulată la final.
import os from 'node:os';
import pg from 'pg';
import { localStack } from './lib.mjs';
const N = +(process.argv[2] ?? 10000);
const c = new pg.Client({ connectionString: localStack().DB_URL });
await c.connect();
await c.query('begin');
try {
  await c.query(
    `create temp table v on commit drop as select gen_random_uuid() id, i, (select id from public.places where kind = 'cartier' order by id offset (i % (select count(*) from public.places where kind='cartier')) limit 1) loc from generate_series(1,$1::int) i`,
    [N],
  );
  await c.query(`insert into auth.users(instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
    select '00000000-0000-0000-0000-000000000000', id,'authenticated','authenticated','v'||i||'@volum.invalid','x',now(),'{}','{"first_name":"Volum","adult":"da","terms":"v"}',now(),now() from v`);
  await c.query(`update public.profiles set is_demo = true, approved_at = now() where id in (select id from v)`);
  await c.query(`insert into public.sitter_settings(user_id,provider_type,home_capacity,experience_years) select id,'particular',1+i%4,i%15 from v`);
  await c.query(`insert into public.sitter_weekly select id, d, 420, 1260 from v, generate_series(1,7) d`);
  await c.query(`insert into public.listings(slug,owner_id,service,status,title,description,pricing_mode,base_price_bani,place_id,approved_at,species,dog_sizes,max_pets,duration_min)
    select 'v'||i, id, (array['boarding','drop_in','walking'])[1+i%3], 'approved','Volum '||i,'x', case when i%4=0 then 'GRATUIT' else 'CU_TARIF' end, case when i%4=0 then null else 3000+(i%90)*100 end, loc, now(), array['caine'], array['mic','mediu','mare'], 2, case when i%3 > 0 then 30 end from v`);
  await c.query(`insert into public.sitter_exceptions(user_id,day,available) select id, current_date + 10 + (i%20), false from v`);
  await c.query(
    'analyze public.listings; analyze public.profiles; analyze public.sitter_weekly; analyze public.sitter_exceptions; analyze public.sitter_settings',
  );
  const day = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
  const kinds = {
    'Drumul Taberei, 5 km, 3 nopți, câine mediu': {
      service: 'boarding',
      place_id: 900001,
      radius_km: 5,
      demo: true,
      pets: [{ species: 'caine', size: 'mediu' }],
      schedule: { start_date: day(12), end_date: day(15), start_time: '12:00', end_time: '12:00' },
    },
    'Doar gratuit, 25 km, fără date': {
      service: 'walking',
      place_id: 900001,
      radius_km: 25,
      demo: true,
      mode: 'free',
      pets: [{ species: 'caine', size: 'mic' }],
    },
    'Toată țara, sortare după preț': { service: 'boarding', demo: true, sort: 'pret', pets: [] },
  };
  const {
    rows: [cnt],
  } = await c.query(`select count(*)::int n from public.listings where status = 'approved'`);
  console.log(`${cnt.n} anunțuri publicate, ${os.cpus().length} nuclee ${os.cpus()[0].model}, Postgres local în Docker`);
  let worst = 0;
  for (const [name, p] of Object.entries(kinds)) {
    const t = [];
    let total = 0;
    for (let i = 0; i < 30; i++) {
      const a = performance.now();
      const r = await c.query('select public.search_listings($1) r', [JSON.stringify(p)]);
      t.push(performance.now() - a);
      total = r.rows[0].r.total;
    }
    t.sort((a, b) => a - b);
    worst = Math.max(worst, t[28]);
    console.log(`${name}: ${total} rezultate, mediană ${t[15].toFixed(0)} ms, p95 ${t[28].toFixed(0)} ms`);
  }
  const t = [];
  for (const q of ['dru', 'timis', 'ghencea', 'sat', 'popesti']) {
    const a = performance.now();
    await c.query('select * from public.search_places($1)', [q]);
    t.push(performance.now() - a);
  }
  console.log(`Sugestii de localitate, 14.048 de locuri: cel mult ${Math.max(...t).toFixed(0)} ms`);
  if (worst > 800) throw new Error('Căutarea depășește 800 ms');
} finally {
  await c.query('rollback');
  await c.end();
}
