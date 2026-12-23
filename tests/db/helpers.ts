import { Client } from 'pg';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { execSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
let env: Record<string, string> | null = null;
export function local() {
  if (!env) {
    const out = execSync('npx supabase status -o env', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    env = Object.fromEntries(
      out
        .split('\n')
        .map((l) => l.match(/^([A-Z_]+)="?(.*?)"?$/))
        .filter((m): m is RegExpMatchArray => !!m)
        .map((m) => [m[1], m[2]]),
    );
    if (!/127\.0\.0\.1|localhost/.test(env.API_URL)) throw new Error('Testele rulează doar pe baza locală');
  }
  return env;
}
export const db = async () => {
  const c = new Client({ connectionString: local().DB_URL });
  await c.connect();
  return c;
};
export const anon = () => createClient(local().API_URL, local().PUBLISHABLE_KEY, { auth: { persistSession: false } });
export type Person = { id: string; email: string; c: SupabaseClient };
/** Cont real prin GoTrue; adminul bazei doar confirmă e-mailul. Testele folosesc apoi cheia publică. */
export async function person(sql: Client, name: string): Promise<Person> {
  const id = randomUUID();
  const email = `${name.toLowerCase().replace(/[^a-z]/g, '')}.${id.slice(0, 8)}@test.local`;
  await sql.query(
    `insert into auth.users(instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at,confirmation_token,recovery_token,email_change_token_new,email_change)
    values ('00000000-0000-0000-0000-000000000000',$1,'authenticated','authenticated',$2,extensions.crypt('Parola-test-1',extensions.gen_salt('bf',4)),now(),'{"provider":"email","providers":["email"]}',$3,now(),now(),'','','','')`,
    [id, email, JSON.stringify({ first_name: name, adult: 'da', terms: 'test' })],
  );
  await sql.query(
    `insert into auth.identities(id,user_id,provider_id,provider,identity_data,created_at,updated_at,last_sign_in_at) values (gen_random_uuid(),$1,$2,'email',$3,now(),now(),now())`,
    [id, id, JSON.stringify({ sub: id, email })],
  );
  await sql.query(`update public.profiles set is_demo = true where id = $1`, [id]);
  const c = createClient(local().API_URL, local().PUBLISHABLE_KEY, { auth: { persistSession: false } });
  const { error } = await c.auth.signInWithPassword({ email, password: 'Parola-test-1' });
  if (error) throw error;
  return { id, email, c };
}
export async function ok<T = any>(p: PromiseLike<{ data: any; error: any }>): Promise<T> {
  const { data, error } = await p;
  if (error) throw new Error(`${error.message} | ${error.details ?? ''} | ${error.hint ?? ''}`);
  return data as T;
}
export async function code(p: PromiseLike<{ data: any; error: any }>): Promise<string> {
  const { error } = await p;
  return error?.message ?? 'FĂRĂ EROARE';
}
export const DT = 900001; // Drumul Taberei
export async function listing(s: Person, sql: Client, service: string, over: Record<string, unknown> = {}) {
  await ok(s.c.rpc('open_sitter_calendar'));
  const id = randomUUID();
  await ok(s.c.from('listings').insert({ id, service }));
  const walk = service === 'walking' || service === 'drop_in';
  await ok(
    s.c
      .from('listings')
      .update({
        title: 'Anunț de test',
        description: 'Descriere pentru test',
        pricing_mode: 'CU_TARIF',
        base_price_bani: 9000,
        place_id: DT,
        species: service === 'walking' ? ['caine'] : ['caine', 'pisica'],
        dog_sizes: ['mic', 'mediu', 'mare', 'foarte_mare'],
        max_pets: 3,
        min_notice_hours: 0,
        ...(walk ? { duration_min: 30 } : {}),
        ...over,
      })
      .eq('id', id),
  );
  await ok(s.c.from('listing_photos').insert({ listing_id: id, path: `listing/${s.id}/${randomUUID()}.webp` }));
  await ok(s.c.rpc('set_listing_status', { p_id: id, p_action: 'submit' }));
  await sql.query(`update public.listings set status='approved', approved_at=now() where id=$1`, [id]);
  return id;
}
export async function pet(o: Person, name = 'Rex', over: Record<string, unknown> = {}) {
  const id = randomUUID();
  await ok(o.c.from('pets').insert({ id, name, species: 'caine', weight_kg: 12, ...over }));
  return id;
}
export const day = (n: number) => {
  const d = new Date(Date.now() + n * 864e5);
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Bucharest' }).format(d);
};
export const nights = (from: number, n: number, t = {}) => ({
  start_date: day(from),
  end_date: day(from + n),
  start_time: '12:00',
  end_time: '12:00',
  ...t,
});
export const request = (o: Person, l: string, schedule: unknown, pets: string[], key = randomUUID()) =>
  o.c.rpc('send_booking_request', { p_key: key, p_listing: l, p_schedule: schedule, p_pets: pets, p_message: 'Bună ziua!' });
export const accept = (p: Person, b: string, v = 1) => p.c.rpc('accept_proposal', { p_booking: b, p_version: v });
export async function confirmed(o: Person, s: Person, l: string, schedule: unknown, pets: string[]) {
  const b = await ok<string>(request(o, l, schedule, pets));
  await ok(accept(s, b));
  await ok(accept(o, b));
  return b;
}
export { randomUUID as uuid };
