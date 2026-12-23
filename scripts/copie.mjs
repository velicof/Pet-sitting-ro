// Copie de siguranță și restaurare izolată.
//   npm run copie                    baza și fotografiile, în backups/<data>
//   npm run copie:verifica [folder]  restaurează ultima copie într-o bază separată, compară și o șterge
// Pentru proiectul online: COPIE_DB_URL, COPIE_API_URL și COPIE_SECRET_KEY, setate doar în terminal, plus --la-distanta.
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { createClient } from '@supabase/supabase-js';
import { CA_FILE, dbSsl } from './db.mjs';
import { localStack } from './lib.mjs';
const [cmd, arg] = process.argv.slice(2);
const remote = process.argv.includes('--la-distanta');
const s = localStack();
const DB = remote ? process.env.COPIE_DB_URL : s.DB_URL,
  API = remote ? process.env.COPIE_API_URL : s.API_URL,
  KEY = remote ? process.env.COPIE_SECRET_KEY : s.SECRET_KEY;
if (!DB || !API || !KEY) throw new Error('Lipsesc adresele sau cheia pentru copie.');
const BOX = execFileSync('docker', ['ps', '--filter', 'name=supabase_db_pet-sitting-ro', '--format', '{{.Names}}'], { encoding: 'utf8' }).trim();
if (!BOX) throw new Error('Pornește mai întâi mediul local: npm run setup');
const big = { maxBuffer: 2 ** 31 - 1 };
const sha = (b) => createHash('sha256').update(b).digest('hex');
/** Numărul exact de rânduri și obiecte care trebuie să se regăsească după restaurare. */
async function census(url) {
  const c = new pg.Client({ connectionString: url, ssl: dbSsl(url) });
  await c.connect();
  const out = {};
  const { rows } = await c.query(
    `select n.nspname s, k.relname t from pg_class k join pg_namespace n on n.oid = k.relnamespace where k.relkind = 'r' and (n.nspname in ('public','private') or (n.nspname, k.relname) in (('auth','users'),('auth','identities'),('storage','buckets'),('storage','objects'))) order by 1,2`,
  );
  for (const r of rows) out[`${r.s}.${r.t}`] = +(await c.query(`select count(*) n from "${r.s}"."${r.t}"`)).rows[0].n;
  out.functii = +(
    await c.query(`select count(*) n from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname in ('public','private')`)
  ).rows[0].n;
  out.politici = +(await c.query(`select count(*) n from pg_policies where schemaname in ('public','private','storage')`)).rows[0].n;
  out.triggere = +(
    await c.query(
      `select count(*) n from pg_trigger t join pg_class k on k.oid = t.tgrelid join pg_namespace n on n.oid = k.relnamespace where not t.tgisinternal and n.nspname in ('public','private','auth')`,
    )
  ).rows[0].n;
  await c.end();
  return out;
}
if (cmd === 'fa') {
  const dir = path.join('backups', new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-'));
  mkdirSync(path.join(dir, 'fisiere'), { recursive: true });
  if (remote) execFileSync('docker', ['cp', fileURLToPath(CA_FILE), `${BOX}:/tmp/supabase-ca.crt`]);
  const dump = execFileSync(
    'docker',
    [
      'exec',
      '-e',
      'COPIE_URL',
      '-e',
      'PGSSLMODE',
      '-e',
      'PGSSLROOTCERT',
      BOX,
      'sh',
      '-c',
      remote ? 'pg_dump "$COPIE_URL" -Fc' : 'pg_dump -U postgres -d postgres -Fc',
    ],
    { ...big, env: { ...process.env, COPIE_URL: DB, PGSSLMODE: remote ? 'verify-full' : 'prefer', PGSSLROOTCERT: '/tmp/supabase-ca.crt' } },
  );
  writeFileSync(path.join(dir, 'baza.dump'), dump);
  const c = new pg.Client({ connectionString: DB, ssl: dbSsl(DB) });
  await c.connect();
  const { rows } = await c.query(`select bucket_id b, name n from storage.objects order by 1,2`);
  await c.end();
  const st = createClient(API, KEY, { auth: { persistSession: false } }).storage;
  const files = [];
  for (const { b, n } of rows) {
    const { data, error } = await st.from(b).download(n);
    if (error) throw new Error(`Fotografia ${b}/${n} nu a putut fi citită`);
    const buf = Buffer.from(await data.arrayBuffer());
    const to = path.join(dir, 'fisiere', b, ...n.split('/'));
    mkdirSync(path.dirname(to), { recursive: true });
    writeFileSync(to, buf);
    files.push({ b, n, sha: sha(buf) });
  }
  writeFileSync(path.join(dir, 'inventar.json'), JSON.stringify({ baza: sha(dump), numar: await census(DB), files }, null, 1));
  console.log(
    `Copie creată în ${dir}: ${(dump.length / 1e6).toFixed(1)} MB bază, ${files.length} fișiere. Conține date personale, păstreaz-o criptată.`,
  );
} else if (cmd === 'verifica') {
  const last =
    arg && !arg.startsWith('--')
      ? arg
      : path.join(
          'backups',
          readdirSync('backups')
            .filter((d) => existsSync(path.join('backups', d, 'inventar.json')))
            .sort()
            .at(-1) ?? '',
        );
  const inv = JSON.parse(readFileSync(path.join(last, 'inventar.json'), 'utf8'));
  const dump = readFileSync(path.join(last, 'baza.dump'));
  if (sha(dump) !== inv.baza) throw new Error('Fișierul bazei este modificat sau incomplet.');
  for (const f of inv.files)
    if (sha(readFileSync(path.join(last, 'fisiere', f.b, ...f.n.split('/')))) !== f.sha) throw new Error(`Fișier modificat: ${f.n}`);
  const name = `verificare_${Date.now()}`;
  const ex = (a, input) => spawnSync('docker', ['exec', '-i', BOX, ...a], { input, encoding: 'utf8', ...big });
  ex(['psql', '-U', 'postgres', '-c', `create database ${name} template template0`]);
  try {
    const r = ex(['pg_restore', '-U', 'postgres', '-d', name, '--no-owner', '--no-privileges'], dump);
    // Obiectele administrate de platformă (cron, vault, drepturi implicite) există deja într-un proiect Supabase nou.
    const bad = (r.stderr ?? '')
      .split('\n')
      .filter(
        (l) =>
          /error:/.test(l) &&
          !/cron|only create extension|realtime\.|secrets|default privileges|set parameter|pg_reload_conf|pg_stat_statements|grant/.test(l),
      );
    if (bad.length) throw new Error('Erori la restaurare:\n' + bad.join('\n'));
    const got = await census(s.DB_URL.replace(/\/postgres$/, `/${name}`));
    const diff = Object.keys(inv.numar).filter((k) => got[k] !== inv.numar[k]);
    if (diff.length) throw new Error('Diferențe după restaurare: ' + diff.map((k) => `${k} ${inv.numar[k]}→${got[k]}`).join(', '));
    console.log(`Restaurare izolată reușită: ${Object.keys(got).length} categorii identice, ${inv.files.length} fișiere verificate prin amprentă.`);
  } finally {
    ex(['psql', '-U', 'postgres', '-c', `drop database if exists ${name} with (force)`]);
  }
} else throw new Error('Folosește: node scripts/copie.mjs fa | verifica');
