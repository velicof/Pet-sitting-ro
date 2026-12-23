import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Client } from 'pg';
import { accept, anon, code, confirmed, db, day, DT, listing, nights, ok, person, pet, request, uuid, type Person } from './helpers';
let sql: Client, s: Person, s2: Person, o: Person, o2: Person, dog: string, dog2: string;
beforeAll(async () => {
  sql = await db();
  [s, s2, o, o2] = await Promise.all(['Gazda', 'Radu', 'Ana', 'Mihai'].map((n) => person(sql, n)));
  dog = await pet(o);
  dog2 = await pet(o2, 'Azor');
});
afterAll(() => sql.end());
const care = (over = {}) => ({
  service: 'boarding',
  place_id: DT,
  schedule: nights(50, 3),
  pet_ids: [dog],
  budget_mode: 'BUGET_DESCHIS',
  description: 'Câine liniștit',
  ...over,
});
const offer = (p: Person, r: string, l: string, override: unknown, key = uuid()) =>
  p.c.rpc('send_offer', { p_key: key, p_request: r, p_listing: l, p_override: override, p_message: 'Pot ajuta' });
describe('cereri și oferte', () => {
  it('T04: 0 și 180 lei, private, un singur câștigător', async () => {
    const [l1, l2] = [await listing(s, sql, 'boarding'), await listing(s2, sql, 'boarding')];
    const r = await ok<string>(o.c.rpc('create_care_request', { p_key: uuid(), p: care() }));
    const b1 = await ok<string>(offer(s, r, l1, { mode: 'GRATUIT' }));
    const b2 = await ok<string>(offer(s2, r, l2, { mode: 'CU_TARIF', unit_bani: 6000 }));
    expect(await ok(s.c.rpc('get_booking', { p_id: b2 }))).toBeNull();
    expect(await ok(s.c.from('proposals').select('id').eq('booking_id', b2))).toEqual([]);
    expect(JSON.stringify(await ok(s.c.rpc('get_care_request', { p_id: r })))).not.toContain(b2);
    const view = await ok(o.c.rpc('get_care_request', { p_id: r }));
    expect(view.offers.map((x: any) => x.total_bani)).toEqual([0, 18000]);
    expect(await ok(accept(o, b2))).toBe('confirmed');
    expect(await ok(accept(o, b2))).toBe('confirmed');
    expect((await ok(s.c.rpc('get_booking', { p_id: b1 }))).status).toBe('closed');
    expect(await code(accept(o, b1))).toBe('stare_nepermisa');
    expect(+(await sql.query(`select count(*) n from public.bookings where request_id=$1 and status='confirmed'`, [r])).rows[0].n).toBe(1);
  });
  it('confirmări concurente pentru aceeași cerere: un singur succes', async () => {
    const [a, b] = await Promise.all([person(sql, 'Unu'), person(sql, 'Doi')]);
    const [l1, l2] = [await listing(a, sql, 'boarding'), await listing(b, sql, 'boarding')];
    const r = await ok<string>(o.c.rpc('create_care_request', { p_key: uuid(), p: care({ schedule: nights(60, 2) }) }));
    const [b1, b2] = [await ok<string>(offer(a, r, l1, { mode: 'GRATUIT' })), await ok<string>(offer(b, r, l2, { mode: 'GRATUIT' }))];
    const res = await Promise.all([accept(o, b1), accept(o, b2)]);
    expect(res.filter((x) => !x.error)).toHaveLength(1);
  });
  it('T05: „Doar gratuit” respinge tariful în backend; bugetul se respectă; prețul lipsă nu este gratuit', async () => {
    const p = await person(sql, 'Tarif');
    const l = await listing(p, sql, 'boarding');
    const r = await ok<string>(o.c.rpc('create_care_request', { p_key: uuid(), p: care({ budget_mode: 'DOAR_GRATUIT', schedule: nights(70, 2) }) }));
    expect(await code(offer(p, r, l, { mode: 'CU_TARIF', unit_bani: 5000 }))).toBe('doar_gratuit');
    expect(await code(offer(p, r, l, {}))).toBe('pret_invalid');
    expect(await code(offer(p, r, l, { mode: 'GRATUIT', unit_bani: 100 }))).toBe('gratuit_fara_suplimente');
    const b = await ok<string>(offer(p, r, l, { mode: 'GRATUIT' }));
    expect(
      await code(
        p.c.rpc('propose', {
          p_booking: b,
          p_base: 1,
          p_schedule: nights(70, 2),
          p_pets: [dog],
          p_override: { mode: 'CU_TARIF', unit_bani: 5000 },
          p_note: '',
          p_key: uuid(),
        }),
      ),
    ).toBe('doar_gratuit');
    const r2 = await ok<string>(
      o.c.rpc('create_care_request', { p_key: uuid(), p: care({ budget_mode: 'BUGET', budget_bani: 10000, schedule: nights(74, 2) }) }),
    );
    expect(await code(offer(p, r2, l, { mode: 'CU_TARIF', unit_bani: 6000 }))).toBe('peste_buget');
    expect(await code(o.c.rpc('create_care_request', { p_key: uuid(), p: care({ budget_mode: 'BUGET' }) }))).toBe('buget_necesar');
    expect(await code(o.c.rpc('create_care_request', { p_key: uuid(), p: care({ budget_mode: null }) }))).toBe('buget_necesar');
  });
});
describe('T09: capacitate și concurență', () => {
  it('ultimul loc: două confirmări simultane, un succes; anularea eliberează', async () => {
    const h = await person(sql, 'Loc');
    const l = await listing(h, sql, 'boarding');
    const sch = nights(15, 3);
    const [b1, b2] = [await ok<string>(request(o, l, sch, [dog])), await ok<string>(request(o2, l, sch, [dog2]))];
    await ok(accept(h, b1));
    await ok(accept(h, b2));
    const r = await Promise.all([accept(o, b1), accept(o2, b2)]);
    expect(r.filter((x) => !x.error)).toHaveLength(1);
    expect(r.find((x) => x.error)?.error?.message).toBe('loc_ocupat');
    const [win, lose, lp] = r[0].error ? [b2, b1, o] : [b1, b2, o2];
    await ok(h.c.rpc('cancel_booking', { p_booking: win, p_reason: 'M-am îmbolnăvit' }));
    expect(await ok(accept(lp, lose))).toBe('confirmed');
  });
  it('servicii incompatibile, sesiuni suprapuse și intervale adiacente', async () => {
    const h = await person(sql, 'Multi');
    const [bo, hs, w] = [await listing(h, sql, 'boarding'), await listing(h, sql, 'house_sitting'), await listing(h, sql, 'walking')];
    await confirmed(o, h, bo, nights(20, 3), [dog]);
    expect(await code(request(o2, hs, nights(21, 1), [dog2]))).toBe('loc_ocupat');
    await confirmed(o2, h, hs, nights(23, 2), [dog2]);
    await confirmed(o2, h, w, { from: day(21), to: day(21), times: ['10:00'], duration: 30 }, [dog2]);
    expect(await code(request(o2, w, { from: day(21), to: day(21), times: ['10:15'], duration: 30 }, [dog2]))).toBe('loc_ocupat');
    await confirmed(o2, h, w, { from: day(21), to: day(21), times: ['10:30'], duration: 30 }, [dog2]);
  });
  it('același animal nu poate fi în două locuri', async () => {
    const [a, b] = [await person(sql, 'Aa'), await person(sql, 'Bb')];
    const [l1, l2] = [await listing(a, sql, 'boarding'), await listing(b, sql, 'boarding')];
    const [b1, b2] = [await ok<string>(request(o, l1, nights(80, 2), [dog])), await ok<string>(request(o, l2, nights(81, 2), [dog]))];
    await ok(accept(a, b1));
    await ok(accept(b, b2));
    const r = await Promise.all([accept(o, b1), accept(o, b2)]);
    expect(r.filter((x) => !x.error)).toHaveLength(1);
    expect(r.find((x) => x.error)?.error?.message).toBe('animal_ocupat');
  });
  it('capacitate cumulată: 2 locuri, vârful de ocupare contează', async () => {
    const h = await person(sql, 'Cap');
    const l = await listing(h, sql, 'boarding');
    await ok(h.c.from('sitter_settings').update({ home_capacity: 2 }).eq('user_id', h.id));
    const [d3, d4] = [await pet(o, 'Bobi'), await pet(o2, 'Toto')];
    await confirmed(o, h, l, nights(30, 2), [dog]);
    await confirmed(o2, h, l, nights(32, 2), [dog2]);
    await confirmed(o, h, l, nights(30, 4), [d3]);
    expect(await code(request(o2, l, nights(31, 2), [d4]))).toBe('loc_ocupat');
  });
  it('tranzițiile de oră din România', async () => {
    const u = (service: string, s2: unknown) =>
      sql.query('select * from private.schedule_units($1,$2)', [service, JSON.stringify(s2)]).then((r) => r.rows);
    const w = await u('drop_in', { from: '2027-03-27', to: '2027-03-28', times: ['12:00'], duration: 30 });
    expect(w.map((x) => x.starts_at.toISOString())).toEqual(['2027-03-27T10:00:00.000Z', '2027-03-28T09:00:00.000Z']);
    const a = await u('drop_in', { from: '2027-10-30', to: '2027-10-31', times: ['12:00'], duration: 30 });
    expect(a.map((x) => x.starts_at.toISOString())).toEqual(['2027-10-30T09:00:00.000Z', '2027-10-31T10:00:00.000Z']);
    expect(await u('boarding', { start_date: '2027-03-27', end_date: '2027-03-29' })).toHaveLength(2);
    expect(await u('boarding', { start_date: '2027-10-30', end_date: '2027-11-01' })).toHaveLength(2);
  });
  it('excepțiile din calendar și programul orar', async () => {
    const h = await person(sql, 'Cal');
    const [l, w] = [await listing(h, sql, 'boarding'), await listing(h, sql, 'walking')];
    await ok(h.c.from('sitter_exceptions').insert({ day: day(12), available: false }));
    expect(await code(request(o, l, nights(11, 3), [dog]))).toBe('indisponibil');
    expect(await code(request(o, w, { from: day(14), to: day(14), times: ['22:00'], duration: 30 }, [dog]))).toBe('in_afara_programului');
  });
});
describe('parcurs complet', () => {
  it('T12: idempotență, predare, jurnal, finalizare, recenzii', async () => {
    const h = await person(sql, 'Jurnal');
    const l = await listing(h, sql, 'boarding');
    const key = uuid();
    const [x, y] = await Promise.all([request(o, l, nights(1, 1), [dog], key), request(o, l, nights(1, 1), [dog], key)]);
    expect(x.data).toBe(y.data);
    const b = x.data as string;
    const mk = uuid();
    const m = [
      await ok(o.c.rpc('send_message', { p_booking: b, p_key: mk, p_body: 'Salut' })),
      await ok(o.c.rpc('send_message', { p_booking: b, p_key: mk, p_body: 'Salut' })),
    ];
    expect(m[0]).toBe(m[1]);
    expect(await code(o.c.rpc('submit_review', { p_booking: b, p_rating: 5, p_body: '' }))).toBe('recenzie_nepermisa');
    await ok(accept(h, b));
    await ok(accept(o, b));
    expect(await code(o.c.rpc('save_handover', { p_booking: b, p: { address: 'Str. X, cod interfon 1234' } }))).toBe('cod_acces');
    await ok(o.c.rpc('save_handover', { p_booking: b, p: { phone: '0700000000', emergency_plan: 'Suni veterinarul, apoi pe mine' } }));
    await ok(h.c.rpc('start_care', { p_booking: b }));
    await ok(o.c.rpc('start_care', { p_booking: b }));
    await ok(h.c.rpc('add_care_entry', { p_booking: b, p_key: uuid(), p_kind: 'hrana', p_note: 'A mâncat tot' }));
    expect(await ok(h.c.rpc('finish_care', { p_booking: b }))).toBe('in_progress');
    expect(await code(h.c.rpc('finish_care', { p_booking: b, p_unilateral: true }))).toBe('asteapta_48h');
    expect(await ok(o.c.rpc('finish_care', { p_booking: b }))).toBe('completed');
    await ok(o.c.rpc('submit_review', { p_booking: b, p_rating: 5, p_body: 'Foarte atent' }));
    expect(await code(o.c.rpc('submit_review', { p_booking: b, p_rating: 4, p_body: '' }))).toBe('recenzie_existenta');
    expect(await ok(anon().from('reviews').select('id').eq('target_id', h.id))).toHaveLength(0);
    await ok(h.c.rpc('submit_review', { p_booking: b, p_rating: 5, p_body: 'Comunicare bună' }));
    expect(await ok(anon().from('reviews').select('id,direction').eq('target_id', h.id))).toHaveLength(1);
    expect(await ok(anon().from('reviews').select('id').eq('target_id', o.id))).toHaveLength(0);
  });
  it('T12: fără recenzie după anulare; T13: rezervă din nou, preț actual, fără date private copiate', async () => {
    const h = await person(sql, 'Din nou');
    const l = await listing(h, sql, 'boarding');
    const b = await confirmed(o, h, l, nights(90, 2), [dog]);
    await ok(o.c.rpc('save_handover', { p_booking: b, p: { address: 'Strada Secretă 7' } }));
    await ok(o.c.rpc('cancel_booking', { p_booking: b, p_reason: 'Plan schimbat' }));
    expect(await code(o.c.rpc('submit_review', { p_booking: b, p_rating: 1, p_body: '' }))).toBe('recenzie_nepermisa');
    expect((await ok(h.c.rpc('get_booking', { p_id: b }))).handover).toBeNull();
    await ok(h.c.from('listings').update({ base_price_bani: 10000 }).eq('id', l));
    const n = await ok<string>(
      o.c.rpc('send_booking_request', { p_key: uuid(), p_listing: l, p_schedule: nights(95, 2), p_pets: [dog], p_message: '', p_rebook: b }),
    );
    expect(n).not.toBe(b);
    const v = await ok(o.c.rpc('get_booking', { p_id: n }));
    expect(v).toMatchObject({ rebook_of: b, total_bani: 20000 });
    expect(JSON.stringify(v)).not.toContain('Secretă');
    expect(await ok(o.c.from('messages').select('id').eq('booking_id', n))).toEqual([]);
  });
  it('întâlnirea nu confirmă; neprezentarea și expirarea', async () => {
    const h = await person(sql, 'Meet');
    const l = await listing(h, sql, 'boarding');
    const b = await ok<string>(request(o, l, nights(100, 1), [dog]));
    const m = await ok<string>(
      o.c.rpc('propose_meeting', { p_booking: b, p_date: day(3), p_time: '17:00', p_mode: 'in_persoana', p_place: 'Parcul Moghioroș' }),
    );
    expect(await code(o.c.rpc('answer_meeting', { p_meeting: m, p_accept: true }))).toBe('stare_nepermisa');
    await ok(h.c.rpc('answer_meeting', { p_meeting: m, p_accept: true }));
    expect((await ok(o.c.rpc('get_booking', { p_id: b }))).status).toBe('requested');
    await sql.query(`update public.bookings set expires_at = now() - interval '1 minute' where id=$1`, [b]);
    expect(await code(accept(h, b))).toBe('cerere_expirata');
    await sql.query('select private.maintenance()');
    expect((await ok(o.c.rpc('get_booking', { p_id: b }))).status).toBe('expired');
    const c = await confirmed(o, h, l, nights(1, 1), [dog]);
    expect(await code(o.c.rpc('report_no_show', { p_booking: c, p_details: 'x' }))).toBe('prea_devreme');
    await sql.query(`update public.bookings set starts_at = now() - interval '2 hours' where id=$1`, [c]);
    await ok(o.c.rpc('report_no_show', { p_booking: c, p_details: 'Nu a venit' }));
    expect((await ok(h.c.rpc('get_booking', { p_id: c }))).status).toBe('no_show');
  });
});
