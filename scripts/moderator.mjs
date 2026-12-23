// Dă rol de moderator sau administrator unui cont existent și confirmat. Nu creează conturi și nu cere parole.
//   node scripts/moderator.mjs <e-mail> [moderator|admin|retrage]
// Online: MODERATOR_DB_URL în terminal și --la-distanta.
import pg from 'pg';
import { localStack } from './lib.mjs';
const [email, role = 'moderator'] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
if (!email || !['moderator', 'admin', 'retrage'].includes(role))
  throw new Error('Folosește: node scripts/moderator.mjs <e-mail> [moderator|admin|retrage]');
const remote = process.argv.includes('--la-distanta');
const url = remote ? process.env.MODERATOR_DB_URL : localStack().DB_URL;
if (!url) throw new Error('Lipsește MODERATOR_DB_URL.');
const c = new pg.Client({ connectionString: url, ssl: remote ? { rejectUnauthorized: false } : false });
await c.connect();
const { rows } = await c.query(`select id from auth.users where lower(email) = lower($1) and email_confirmed_at is not null`, [email]);
if (!rows[0]) throw new Error('Nu există un cont confirmat cu această adresă. Creează mai întâi contul din aplicație.');
if (role === 'retrage') await c.query(`delete from private.user_roles where user_id = $1`, [rows[0].id]);
else
  await c.query(
    `insert into private.user_roles(user_id, role, granted_by) values ($1,$2,'script') on conflict (user_id) do update set role = excluded.role, granted_by = excluded.granted_by`,
    [rows[0].id, role],
  );
await c.end();
console.log(role === 'retrage' ? 'Rolul a fost retras.' : `Rol acordat: ${role}. Autentificarea în aplicație rămâne cea obișnuită.`);
