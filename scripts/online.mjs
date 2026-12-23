// Instalează baza de date într-un proiect Supabase online, de pe calculatorul titularului.
//   npm run online -- <ref-proiect> <https://adresa-aplicatiei> [--demo]
// Autentificarea se face în browser. Scriptul nu afișează chei; rezultatul pentru Vercel rămâne în .env.online (ignorat de Git).
import { createHash, randomBytes } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { readEnv, run } from './lib.mjs';
const [ref, site] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const demo = process.argv.includes('--demo');
if (!/^[a-z]{20}$/.test(ref ?? '') || !/^https:\/\/[a-z0-9.-]+$/.test(site ?? ''))
  throw new Error('Folosește: npm run online -- <ref-proiect> <https://adresa-aplicatiei> [--demo]');
const WIN = process.platform === 'win32';
const json = (args) => {
  const r = spawnSync('npx', ['supabase', ...args, '--output-format', 'json'], { encoding: 'utf8', shell: WIN });
  if (r.status !== 0) return null;
  try {
    return JSON.parse(r.stdout);
  } catch {
    return null;
  }
};
/** Caută în răspuns toate obiectele care îndeplinesc condiția, indiferent cum le împachetează versiunea CLI. */
const find = (x, ok) => (x && typeof x === 'object' ? [...(ok(x) ? [x] : []), ...Object.values(x).flatMap((v) => find(v, ok))] : []);
const isRef = (x) => (x.ref ?? x.reference_id ?? x.id) === ref && x.name;
let mine = find(json(['projects', 'list']), isRef)[0];
if (!mine) {
  console.log('Se deschide browserul. Intră în contul Supabase în care ai creat proiectul.');
  run('npx', ['supabase', 'login']);
  mine = find(json(['projects', 'list']), isRef)[0];
}
if (!mine) throw new Error(`Contul conectat nu are proiectul ${ref}. Rulează „npx supabase logout” și intră cu celălalt cont.`);
if (mine.region && !mine.region.startsWith('eu-')) throw new Error(`Proiectul este în regiunea ${mine.region}, nu în Uniunea Europeană.`);
console.log(`\n1/4 Proiect: ${mine.name}${mine.region ? `, ${mine.region}` : ''}`);
run('npx', ['supabase', 'link', '--project-ref', ref]);

console.log('\n2/4 Structura bazei. Sunt instalate numai migrațiile care lipsesc.');
run('npx', ['supabase', 'db', 'push', `--remote=${ref}`]);

console.log('\n3/4 Setările de autentificare. Citește diferențele și confirmă.');
// Fișier separat: limitele mari din configurația locală de test nu ajung online.
const dir = '.online/supabase';
mkdirSync(dir, { recursive: true });
writeFileSync(
  `${dir}/config.json`,
  JSON.stringify(
    {
      project_id: 'pet-sitting-ro-online',
      auth: {
        site_url: site,
        additional_redirect_urls: [`${site}/**`],
        enable_signup: true,
        enable_anonymous_sign_ins: false,
        minimum_password_length: 10,
        email: { enabled: true, enable_confirmations: true, double_confirm_changes: true, secure_password_change: true, max_frequency: '60s' },
      },
    },
    null,
    2,
  ),
);
const cfg = spawnSync('npx', ['supabase', 'config', 'push', `--remote=${ref}`, '--workdir', '.online'], { stdio: 'inherit', shell: WIN });
if (cfg.status !== 0)
  console.log(`\nSetările nu au fost aplicate automat. Fă-le din panou, Authentication:
  Site URL: ${site}
  Redirect URLs: ${site}/**
  Confirm email: pornit. Lungimea minimă a parolei: 10. Restul rămâne neschimbat.`);

console.log('\n4/4 Jetonul notificărilor, expirările programate și valorile pentru Vercel.');
const old = readEnv('.env.online');
const token = old.WORKER_TOKEN || randomBytes(24).toString('hex');
const hash = createHash('sha256').update(token).digest('hex');
writeFileSync(
  '.online/jeton.sql',
  // O singură instrucțiune: CLI-ul refuză mai multe într-un fișier.
  `do $$ begin
  insert into private.worker_tokens(name, token_hash) values ('worker', '${hash}') on conflict (name) do update set token_hash = excluded.token_hash;
  create extension if not exists pg_cron;
  perform cron.schedule('intretinere', '*/5 * * * *', 'select private.maintenance()');
end $$;\n`,
);
run('npx', ['supabase', 'db', 'query', `--remote=${ref}`, '--file', '.online/jeton.sql', '--yes']);
const key = find(json(['projects', 'api-keys', `--remote=${ref}`]), (x) => /^sb_publishable_/.test(x.api_key ?? x.key ?? ''))[0];
writeFileSync(
  '.env.online',
  `# Se importă în Vercel, Settings, Environment Variables, doar pentru Preview.
NEXT_PUBLIC_SUPABASE_URL=https://${ref}.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=${key?.api_key ?? key?.key ?? old.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? ''}
NEXT_PUBLIC_SITE_URL=${site}
NEXT_PUBLIC_APP_NAME=${old.NEXT_PUBLIC_APP_NAME || 'Ghemotoc'}
NEXT_PUBLIC_DEMO=${demo ? 1 : 0}
WORKER_TOKEN=${token}
CRON_SECRET=${old.CRON_SECRET || randomBytes(24).toString('hex')}
`,
  { mode: 0o600 },
);
rmSync('.online', { recursive: true, force: true });
if (!key) console.log('Cheia publicabilă nu a putut fi citită. Copiaz-o din Supabase, Settings, API Keys, în .env.online.');

if (demo) {
  const pooler = 'supabase/.temp/pooler-url';
  if (!existsSync(pooler)) throw new Error('Lipsește adresa bazei. Repetă comanda.');
  const mute = new Writable({ write: (_c, _e, cb) => cb() });
  process.stdout.write('\nDate demo. Scrie parola bazei de date (nu se afișează și nu se salvează): ');
  const rl = createInterface({ input: process.stdin, output: mute, terminal: true });
  const pass = await rl.question('');
  rl.close();
  console.log('');
  const url = new URL(readFileSync(pooler, 'utf8').trim());
  url.password = encodeURIComponent(pass);
  url.port = '5432';
  const env = readEnv('.env.online');
  execFileSync('node', ['scripts/demo/seed.mjs', '--permite-la-distanta'], {
    stdio: 'inherit',
    env: {
      ...process.env,
      DEMO_DB_URL: url.href,
      DEMO_API_URL: env.NEXT_PUBLIC_SUPABASE_URL,
      DEMO_PUBLISHABLE_KEY: env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    },
  });
}
console.log(`
Baza online este pregătită. Mai rămâne:
  Vercel, proiectul aplicației, Settings, Environment Variables, Import .env: alege .env.online, mediul Preview.
  Apoi Deployments, Redeploy.`);
