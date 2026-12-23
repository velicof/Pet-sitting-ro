import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
const WIN = process.platform === 'win32';
/** Rulează o unealtă din proiect, la fel pe Windows și Linux. */
export function run(cmd, args, opt = {}) {
  const r = spawnSync(cmd, args, { stdio: 'inherit', shell: WIN, ...opt });
  if (r.status !== 0) throw new Error(`Comanda „${cmd} ${args.join(' ')}” s-a oprit cu codul ${r.status}`);
  return r;
}
export function readEnv(file) {
  if (!existsSync(file)) return {};
  return Object.fromEntries(
    readFileSync(file, 'utf8')
      .split(/\r?\n/)
      .map((l) => l.match(/^([A-Z0-9_]+)="?(.*?)"?$/))
      .filter(Boolean)
      .map((m) => [m[1], m[2]]),
  );
}
/** Adresele instalării Supabase locale, citite de la CLI. */
export function localStack() {
  const out = execFileSync('npx', ['supabase', 'status', '-o', 'env'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], shell: WIN });
  return Object.fromEntries(
    out
      .split(/\r?\n/)
      .map((l) => l.match(/^([A-Z_]+)="?(.*?)"?$/))
      .filter(Boolean)
      .map((m) => [m[1], m[2]]),
  );
}
export const isLocal = (url) => ['localhost', '127.0.0.1', '[::1]'].includes(new URL(url).hostname);
/** Baza online se acceptă numai cu certificatul emis de Supabase (autoritatea publică din supabase-ca.crt). */
export const CA_FILE = new URL('./supabase-ca.crt', import.meta.url);
export const dbSsl = (url) => (isLocal(url) ? false : { ca: readFileSync(CA_FILE, 'utf8'), rejectUnauthorized: true });
