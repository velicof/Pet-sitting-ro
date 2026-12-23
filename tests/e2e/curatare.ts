import { db } from '../db/helpers';
/** Șterge conturile create de teste, ca să nu apară lângă datele demo. */
export default async function clean() {
  const c = await db();
  await c.query('begin');
  await c.query(`create temp table d on commit drop as select id from auth.users where email like '%@test.local'`);
  await c.query(
    `delete from public.cases where reporter_id in (select id from d) or booking_id in (select id from public.bookings where owner_id in (select id from d) or sitter_id in (select id from d))`,
  );
  await c.query(`update public.bookings set rebook_of = null where owner_id in (select id from d)`);
  await c.query(`delete from public.bookings where owner_id in (select id from d) or sitter_id in (select id from d)`);
  await c.query(`delete from public.profiles where id in (select id from d)`);
  await c.query(`delete from auth.users where id in (select id from d)`);
  await c.query('commit');
  await c.end();
}
