// Verificarea completă, printr-o singură comandă: npm run verifica
// Reface baza locală de la zero. O etapă omisă este raportată ca omisă, niciodată ca reușită.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { localStack, readEnv, run } from './lib.mjs';
const WIN = process.platform === 'win32';
const quick = process.argv.includes('--fara-instalare');
const out = [];
let stop = false;
function step(name, fn, omit) {
  if (stop) return out.push({ name, state: 'neexecutat', s: 0 });
  if (omit) {
    console.log(`\n— ${name}: OMIS (${omit})`);
    return out.push({ name, state: 'omis', why: omit, s: 0 });
  }
  console.log(`\n=== ${name}`);
  const t = Date.now();
  try {
    const note = fn();
    out.push({ name, state: 'trecut', note: typeof note === 'string' ? note : undefined, s: Math.round((Date.now() - t) / 1000) });
  } catch (e) {
    console.error(e.message);
    out.push({ name, state: 'EȘUAT', note: e.message.split('\n')[0].slice(0, 120), s: Math.round((Date.now() - t) / 1000) });
    if (['Bază refăcută de la zero', 'Build', 'Pornire'].includes(name)) stop = true;
  }
}
const npx = (...a) => run('npx', a);
const node = (...a) => run(process.execPath, a, { shell: false });
const e2e = (projects, env = {}) => {
  const r = spawnSync('npx', ['playwright', 'test', ...projects.map((p) => `--project=${p}`)], {
    stdio: 'inherit',
    shell: WIN,
    env: { ...process.env, ...env },
  });
  const s = JSON.parse(readFileSync('test-results/e2e.json', 'utf8')).stats;
  const note = `${s.expected} trecute, ${s.unexpected} eșuate, ${s.skipped} omise`;
  if (r.status || !s.expected) throw new Error(note);
  return note;
};
const docker = (...a) => spawnSync('docker', a, { encoding: 'utf8' });

step('Instalare curată', () => run('npm', ['ci']), quick && 'cerut cu --fara-instalare');
step('Bază refăcută de la zero', () => {
  try {
    if (!localStack().API_URL) throw 0;
  } catch {
    npx('supabase', 'start');
  }
  npx('supabase', 'db', 'reset');
  rmSync('.env.demo', { force: true });
  node('scripts/setup.mjs');
});
step('ESLint', () => npx('eslint'));
step('TypeScript', () => {
  npx('next', 'typegen');
  npx('tsc', '--noEmit');
});
step('Teste unitare', () => npx('vitest', 'run', '--project', 'unit'));
step('Teste SQL și drepturi de acces', () => npx('vitest', 'run', '--project', 'db'));
step('Build', () => npx('next', 'build'));
let app;
const port = new URL(readEnv('.env.local').NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000').port || '3000';
if (!stop) app = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', port], { stdio: 'ignore' });
step('Pornire', () =>
  node(
    '-e',
    `(async()=>{for(let i=0;i<60;i++){try{if((await fetch('http://localhost:${port}/api/health')).ok)return}catch{}await new Promise(r=>setTimeout(r,500))}process.exit(1)})()`,
  ),
);
if (app && app.exitCode !== null) throw new Error(`Portul ${port} este ocupat. Oprește aplicația pornită separat și repetă.`);
step('Scenarii în Chromium, telefon și desktop', () => e2e(['telefon', 'desktop']));
const img = `mcr.microsoft.com/playwright:v${JSON.parse(readFileSync('node_modules/@playwright/test/package.json', 'utf8')).version}-noble`;
// Pe Windows și macOS se folosește motorul instalat cu „npx playwright install webkit”; pe Linux, imaginea oficială.
const linux = process.platform === 'linux';
const hasImg = linux && docker('image', 'inspect', img).status === 0;
step(
  'Scenarii în WebKit',
  () => {
    if (!linux) return e2e(['webkit']);
    docker(
      'run',
      '-d',
      '--rm',
      '--name',
      'ghemotoc_verifica',
      '--network',
      'host',
      '--ipc=host',
      '-v',
      `${process.cwd()}/node_modules:/w/node_modules:ro`,
      '-w',
      '/w',
      img,
      'node',
      'node_modules/playwright/cli.js',
      'run-server',
      '--port',
      '4455',
      '--host',
      '127.0.0.1',
    );
    try {
      node('-e', 'setTimeout(()=>{},5000)');
      return e2e(['webkit'], { PW_TEST_CONNECT_WS_ENDPOINT: 'ws://127.0.0.1:4455/' });
    } finally {
      docker('stop', 'ghemotoc_verifica');
    }
  },
  linux && !hasImg && `lipsește imaginea ${img}`,
);
app?.kill();
step('Configurația de producție, fără date demo', () => node('scripts/productie.mjs'));
step('Copie de siguranță și restaurare izolată', () => {
  node('scripts/copie.mjs', 'fa');
  node('scripts/copie.mjs', 'verifica');
});
step('Căutare pe 10.000 de anunțuri', () => node('scripts/volum.mjs'));
step('Dependențe cu vulnerabilități', () => run('npm', ['audit', '--omit=dev', '--audit-level=high']));
const lines = out.map((o) => `| ${o.name} | ${o.state} | ${o.note ?? o.why ?? ''} | ${o.s} s |`);
const rep = `Rulat: ${new Date().toISOString()}\nNode ${process.version}, ${process.platform}\n\n| Etapă | Rezultat | Detalii | Durată |\n|---|---|---|---|\n${lines.join('\n')}\n`;
mkdirSync('test-results', { recursive: true });
writeFileSync('test-results/verificare.md', rep);
console.log('\n' + rep);
if (!existsSync('.env.demo')) console.log('Atenție: datele demo lipsesc.');
process.exit(out.some((o) => o.state === 'EȘUAT' || o.state === 'neexecutat') ? 1 : 0);
