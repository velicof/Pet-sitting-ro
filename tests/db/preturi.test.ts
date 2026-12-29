import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Client } from 'pg';
import { accept, anon, code, confirmed, db, day, listing, nights, ok, person, pet, request, uuid, type Person } from './helpers';
let sql: Client, s: Person, o: Person, dog: string, cat: string;
beforeAll(async () => {
  sql = await db();
  [s, o] = await Promise.all([person(sql, 'Gazda'), person(sql, 'Ana')]);
  dog = await pet(o);
  cat = await pet(o, 'Miți', { species: 'pisica', weight_kg: 4 });
});
afterAll(() => sql.end());
const quote = (l: string, schedule: unknown, n = 1) =>
  ok(
    anon().rpc('quote_listing', {
      p_listing: l,
      p_schedule: schedule,
      p_pets: Array.from({ length: n }, () => ({ species: 'caine', size: 'mediu' })),
    }),
  );
describe('preț', () => {
  it('T02: 3 nopți × 90 lei = 270 lei, comision 0', async () => {
    const l = await listing(s, sql, 'boarding');
    const r = await quote(l, nights(10, 3));
    expect(r.issue).toBeNull();
    expect(r.quote).toMatchObject({ total_bani: 27000, platform_fee_bani: 0, units: 3 });
    expect(r.quote.lines).toEqual([expect.objectContaining({ code: 'base', qty: 3, unit_bani: 9000 })]);
  });
  it('T03: gratuit înseamnă total 0, fără suplimente', async () => {
    const l = await listing(s, sql, 'walking', { pricing_mode: 'GRATUIT', base_price_bani: null });
    expect((await quote(l, { from: day(5), to: day(5), times: ['10:00'], duration: 30 }, 2)).quote).toMatchObject({
      mode: 'GRATUIT',
      total_bani: 0,
      lines: [],
    });
    const { error } = await s.c.from('listings').update({ extra_pet_bani: 500 }).eq('id', l);
    expect(error?.message).toContain('free_has_no_prices');
    const b = await ok<string>(request(o, l, { from: day(5), to: day(5), times: ['10:00'], duration: 30 }, [dog]));
    expect(
      await code(
        s.c.rpc('propose', {
          p_booking: b,
          p_base: 1,
          p_schedule: { from: day(5), to: day(5), times: ['10:00'], duration: 30 },
          p_pets: [dog],
          p_override: { mode: 'CU_TARIF', unit_bani: 3000 },
          p_note: '',
          p_key: uuid(),
        }),
      ),
    ).toBe('anunt_gratuit');
  });
  it('T06: două animale, o noapte specială: 90 + 120 + 90 + 60 = 360 lei', async () => {
    const l = await listing(s, sql, 'boarding', { extra_pet_bani: 2000 });
    await ok(
      s.c.from('listing_special_prices').insert({ listing_id: l, start_date: day(21), end_date: day(22), price_bani: 12000, label: 'Sărbătoare' }),
    );
    const r = await quote(l, nights(20, 3), 2);
    expect(r.quote.total_bani).toBe(36000);
    expect(r.quote.platform_fee_bani).toBe(0);
    const { error } = await s.c.from('listing_special_prices').insert({ listing_id: l, start_date: day(20), end_date: day(23), price_bani: 13000 });
    expect(error?.message).toContain('special_no_overlap');
  });
  it('T07: 6 vizite × 35 = 210; o repetare eliminată = 175', async () => {
    const l = await listing(s, sql, 'drop_in', { base_price_bani: 3500 });
    const p = { from: day(10), to: day(12), times: ['08:00', '18:00'], duration: 30 };
    expect((await quote(l, p)).quote).toMatchObject({ units: 6, total_bani: 21000 });
    expect((await quote(l, { ...p, except: [`${day(11)}T18:00`] })).quote).toMatchObject({ units: 5, total_bani: 17500 });
  });
  it('T07: îngrijire de zi, preluare târzie și ședere la proprietar', async () => {
    const z = await listing(s, sql, 'day_care', { base_price_bani: 6000, late_pickup_after: '18:00', late_pickup_bani: 1500 });
    expect((await quote(z, { from: day(10), to: day(11), start_time: '09:00', end_time: '18:00' })).quote.total_bani).toBe(12000);
    expect((await quote(z, { from: day(10), to: day(11), start_time: '09:00', end_time: '19:00' })).quote.total_bani).toBe(15000);
    const h = await listing(s, sql, 'house_sitting', { base_price_bani: 15000 });
    expect((await quote(h, nights(10, 2))).quote.total_bani).toBe(30000);
  });
  it('durata lungă și durata inexistentă', async () => {
    const l = await listing(s, sql, 'walking', { base_price_bani: 3000, long_duration_min: 60, long_price_bani: 5000 });
    expect((await quote(l, { from: day(9), to: day(9), times: ['10:00'], duration: 60 })).quote.total_bani).toBe(5000);
    expect(
      await code(
        anon().rpc('quote_listing', {
          p_listing: l,
          p_schedule: { from: day(9), to: day(9), times: ['10:00'], duration: 45 },
          p_pets: [{ species: 'caine' }],
        }),
      ),
    ).toBe('durata_indisponibila');
  });
  it('la o cerere publică, prețul scris anume sau ajutorul gratuit acoperă altă durată; tariful din anunț, nu', async () => {
    const l = await listing(s, sql, 'walking', { base_price_bani: 3000 });
    const calc = async (o: object) =>
      (
        await sql.query(`select private.compute_quote(l, $2::jsonb, 1, $3::jsonb) q from public.listings l where id = $1`, [
          l,
          JSON.stringify({ from: day(9), to: day(9), times: ['10:00'], duration: 45 }),
          JSON.stringify(o),
        ])
      ).rows[0].q;
    expect((await calc({ mode: 'CU_TARIF', unit_bani: 4500 })).total_bani).toBe(4500);
    expect((await calc({ mode: 'GRATUIT' })).total_bani).toBe(0);
    await expect(calc({})).rejects.toThrow('durata_indisponibila');
    await expect(calc({ mode: 'CU_TARIF' })).rejects.toThrow('durata_indisponibila');
  });
  it('program invalid, gol sau trecut', async () => {
    const l = await listing(s, sql, 'boarding');
    const q = (x: unknown) => code(anon().rpc('quote_listing', { p_listing: l, p_schedule: x, p_pets: [{ species: 'caine' }] }));
    expect(await q({ start_date: 'x' })).toBe('program_invalid');
    expect(await q(nights(3, 0))).toBe('program_invalid');
    expect((await quote(l, nights(-3, 1))).issue).toBe('data_trecuta');
  });
  it('T08: 270 → 240 invalidează acceptarea; tariful din profil nu rescrie rezervarea; modificarea refuzată lasă originalul', async () => {
    const s2 = await person(sql, 'Radu');
    const l = await listing(s2, sql, 'boarding');
    const sch = nights(30, 3);
    const b = await ok<string>(request(o, l, sch, [dog]));
    await ok(accept(o, b));
    const v2 = await ok<number>(
      s2.c.rpc('propose', {
        p_booking: b,
        p_base: 1,
        p_schedule: sch,
        p_pets: [dog],
        p_override: { mode: 'CU_TARIF', unit_bani: 8000 },
        p_note: '',
        p_key: uuid(),
      }),
    );
    expect(v2).toBe(2);
    expect(await code(accept(o, b, 1))).toBe('versiune_schimbata');
    const v = await ok(o.c.rpc('get_booking', { p_id: b }));
    expect(v.status).toBe('requested');
    expect(v.proposals[0]).toMatchObject({ total_bani: 24000, owner_accepted_at: null });
    expect(v.proposals[0].sitter_accepted_at).not.toBeNull();
    expect(await ok(accept(o, b, 2))).toBe('confirmed');
    await ok(s2.c.from('listings').update({ base_price_bani: 20000 }).eq('id', l));
    expect((await ok(o.c.rpc('get_booking', { p_id: b }))).total_bani).toBe(24000);
    const v3 = await ok<number>(
      o.c.rpc('propose', { p_booking: b, p_base: 2, p_schedule: nights(30, 4), p_pets: [dog], p_override: {}, p_note: '', p_key: uuid() }),
    );
    const mid = await ok(o.c.rpc('get_booking', { p_id: b }));
    expect(mid.proposals[0].total_bani).toBe(32000);
    expect(mid.total_bani).toBe(24000);
    await ok(s2.c.rpc('reject_change', { p_booking: b, p_version: v3 }));
    expect(await ok(o.c.rpc('get_booking', { p_id: b }))).toMatchObject({ total_bani: 24000, version: 2, status: 'confirmed' });
    const v4 = await ok<number>(
      s2.c.rpc('propose', { p_booking: b, p_base: 3, p_schedule: nights(30, 4), p_pets: [dog], p_override: {}, p_note: '', p_key: uuid() }),
    );
    await ok(accept(o, b, v4));
    expect(await ok(o.c.rpc('get_booking', { p_id: b }))).toMatchObject({ total_bani: 32000, version: 4, status: 'confirmed' });
  });
  it('modificarea după confirmare păstrează nopțile speciale la prețul convenit', async () => {
    const s3 = await person(sql, 'Tarif');
    const l = await listing(s3, sql, 'boarding', { extra_pet_bani: 2000 });
    await ok(s3.c.from('listing_special_prices').insert({ listing_id: l, start_date: day(41), end_date: day(42), price_bani: 12000 }));
    const b = await confirmed(o, s3, l, nights(40, 3), [dog]);
    await ok(s3.c.from('listings').update({ base_price_bani: 50000 }).eq('id', l));
    const v = await ok<number>(
      o.c.rpc('propose', { p_booking: b, p_base: 1, p_schedule: nights(40, 3), p_pets: [dog, cat], p_override: {}, p_note: '', p_key: uuid() }),
    );
    const r = await ok(o.c.rpc('get_booking', { p_id: b }));
    expect(r.proposals.find((p: any) => p.version === v).total_bani).toBe(36000);
  });
});
