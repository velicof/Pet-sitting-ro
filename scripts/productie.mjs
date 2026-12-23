// Verifică build-ul cu setările de producție, pornit separat pe portul 3100: fără elemente demo, cu protecțiile active.
import { spawn } from 'node:child_process';
import { readEnv, run } from './lib.mjs';
const env = {
  ...process.env,
  ...readEnv('.env.local'),
  NEXT_PUBLIC_DEMO: '0',
  PUBLIC_INDEXING: '1',
  NEXT_PUBLIC_SITE_URL: 'http://localhost:3100',
  NEXT_DIST: '.next-productie',
};
run('npx', ['next', 'build'], { env, stdio: ['ignore', 'ignore', 'inherit'] });
const app = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', '3100'], { env, stdio: 'ignore' });
const bad = [];
const ok = (c, m) => (c ? console.log('  ✓ ' + m) : bad.push(m));
try {
  const get = (u, o) => fetch('http://localhost:3100' + u, { redirect: 'manual', ...o });
  for (let i = 0; i < 40; i++) {
    if (
      await get('/api/health').then(
        (r) => r.ok,
        () => false,
      )
    )
      break;
    await new Promise((r) => setTimeout(r, 250));
  }
  const home = await get('/'),
    html = await home.text();
  ok(home.status === 200, 'pagina principală răspunde');
  ok(!/Mediu de test|Conturi demo/.test(html), 'fără bannerul de test');
  ok((await get('/demo')).status === 404, 'pagina conturilor demo nu există');
  const s = await (await get('/cauta?s=boarding&loc=900001')).text();
  ok(!/demo-mihai|Parcul Moghioroș/.test(s), 'căutarea nu arată anunțuri demo');
  ok((await get('/anunt/demo-mihai-boarding')).status === 404, 'anunțurile demo nu se deschid direct');
  ok(!/demo-/.test(await (await get('/sitemap.xml')).text()), 'harta site-ului nu conține anunțuri demo');
  const csp = home.headers.get('content-security-policy') ?? '';
  ok(/nonce-/.test(csp) && !/script-src[^;]*unsafe-inline/.test(csp), 'politica de conținut permite doar scripturile proprii');
  ok(home.headers.get('x-frame-options') === 'DENY' && home.headers.get('x-content-type-options') === 'nosniff', 'antete de protecție');
  ok(!home.headers.get('x-robots-tag'), 'indexarea se activează numai prin setare');
  ok((await get('/api/cron')).status === 401, 'procesul programat cere secretul');
  ok((await get('/api/upload', { method: 'POST' })).status >= 400, 'încărcarea cere autentificare');
  ok([307, 302, 303].includes((await get('/panou')).status), 'paginile private cer autentificare');
  const js = [...html.matchAll(/\/_next\/static\/[^"\\]+\.js/g)].map((m) => m[0]);
  const code = (await Promise.all([...new Set(js)].map(async (u) => (await get(u)).text()))).join('');
  ok(
    code.length > 1e5 && ![env.WORKER_TOKEN, env.CRON_SECRET].some((x) => code.includes(x)) && !/sb_secret_[\w-]{8,}|smtps?:\/\//.test(code),
    'niciun secret în codul trimis browserului',
  );
} finally {
  app.kill();
}
if (bad.length) {
  console.error('Nu trec:\n  ✗ ' + bad.join('\n  ✗ '));
  process.exit(1);
}
