// Pregătește mediul local: Supabase în Docker, chei locale, jetonul notificărilor și datele demo.
import { createHash, randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import pg from 'pg';
import { isLocal, localStack, readEnv, run } from './lib.mjs';
const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 22 || (major === 22 && minor < 12)) throw new Error('Este nevoie de Node.js 22.12 sau mai nou.');
let s;
try {
  s = localStack();
  if (!s.API_URL) throw 0;
} catch {
  console.log('Pornesc Supabase local. Prima dată descarcă aproximativ 2 GB și poate dura câteva minute.');
  try {
    run('npx', ['supabase', 'start']);
  } catch {
    console.error('\nSupabase nu a pornit. Verifică dacă Docker Desktop este deschis și afișează „Engine running”, apoi repetă comanda.');
    process.exit(1);
  }
  s = localStack();
}
run('npx', ['supabase', 'migration', 'up', '--local'], { stdio: 'ignore' });
const old = readEnv('.env.local');
if (old.NEXT_PUBLIC_SUPABASE_URL && !isLocal(old.NEXT_PUBLIC_SUPABASE_URL))
  throw new Error('.env.local arată spre o bază la distanță. Redenumește fișierul înainte de pornirea locală.');
const token = old.WORKER_TOKEN || randomBytes(24).toString('hex'),
  cron = old.CRON_SECRET || randomBytes(24).toString('hex');
const text = `# Creat de scripts/setup.mjs pentru mediul local
NEXT_PUBLIC_SUPABASE_URL=${s.API_URL}
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=${s.PUBLISHABLE_KEY}
NEXT_PUBLIC_SITE_URL=${old.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'}
NEXT_PUBLIC_APP_NAME=${old.NEXT_PUBLIC_APP_NAME || 'Ghemotoc'}
NEXT_PUBLIC_DEMO=1
WORKER_TOKEN=${token}
CRON_SECRET=${cron}
SMTP_URL=smtp://127.0.0.1:54325
MAIL_FROM=notificari@demo.invalid
`;
if (!existsSync('.env.local') || readFileSync('.env.local', 'utf8') !== text) writeFileSync('.env.local', text);
const db = new pg.Client({ connectionString: s.DB_URL });
await db.connect();
await db.query(
  `insert into private.worker_tokens(name, token_hash) values ('worker', $1) on conflict (name) do update set token_hash = excluded.token_hash`,
  [createHash('sha256').update(token).digest('hex')],
);
const { rows } = await db.query(`select exists(select 1 from auth.users where email = 'ana@demo.invalid') ok`);
await db.end();
if ((!rows[0].ok || !existsSync('.env.demo')) && !process.argv.includes('--fara-demo')) run('node', ['scripts/demo/seed.mjs']);
console.log('Mediul local este pregătit.');
