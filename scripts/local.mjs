// O singură comandă pentru pornirea aplicației pe calculatorul propriu.
import { spawn } from 'node:child_process';
import { existsSync, statSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { readEnv, run } from './lib.mjs';
run('node', ['scripts/setup.mjs']);
const newest = (d) =>
  Math.max(
    0,
    ...readdirSync(d, { withFileTypes: true }).map((e) => (e.isDirectory() ? newest(path.join(d, e.name)) : statSync(path.join(d, e.name)).mtimeMs)),
  );
const built = existsSync('.next/BUILD_ID') ? statSync('.next/BUILD_ID').mtimeMs : 0;
if (built < Math.max(newest('src'), newest('public'), statSync('.env.local').mtimeMs, statSync('package.json').mtimeMs))
  run('npx', ['next', 'build']);
const env = readEnv('.env.local');
const port = new URL(env.NEXT_PUBLIC_SITE_URL).port || '3000';
const app = spawn('npx', ['next', 'start', '-p', port], { stdio: 'inherit', shell: process.platform === 'win32' });
// Pe internet, un serviciu programat face același lucru.
const tick = () => fetch(`http://localhost:${port}/api/cron`, { headers: { authorization: `Bearer ${env.CRON_SECRET}` } }).catch(() => {});
setTimeout(() => {
  tick();
  console.log(`
  Aplicația:       ${env.NEXT_PUBLIC_SITE_URL}
  Conturi demo:    ${env.NEXT_PUBLIC_SITE_URL}/demo
  Parola demo:     în fișierul .env.demo din acest folder
  E-mailuri test:  http://localhost:54324

  Oprire: Ctrl+C, apoi „npm run opreste” pentru baza de date.
`);
}, 5000);
setInterval(tick, 60_000);
app.on('exit', (c) => process.exit(c ?? 0));
