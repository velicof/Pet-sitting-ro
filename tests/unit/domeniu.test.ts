import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { count, lei, parseLei, petsSummary, priceLabel, confirmUrl, finalNext, safeNext, units } from '@/lib/domain';
import { addDays, complete, describe as say, expand, fmtDay, fmtInstant, isDay, isoWeekday } from '@/lib/dates';
import { errorText } from '@/lib/errors';
import { convert, readSearch, writeSearch } from '@/lib/search-params';

describe('bani', () => {
  it('sume în lei, fără virgulă mobilă', () => {
    expect(parseLei('90')).toBe(9000);
    expect(parseLei('90,5')).toBe(9050);
    expect(parseLei('0.29')).toBe(29);
    for (const x of ['', 'gratis', '-5', '1e3', '90,555', '1 000', '∞']) expect(parseLei(x)).toBeNull();
    expect(lei(27000)).toBe('270 lei');
    expect(lei(9050)).toBe('90,50 lei');
    expect(lei(125000)).toBe('1.250 lei');
  });
  it('gratuit, tarif și tarif necunoscut sunt trei lucruri diferite', () => {
    expect(priceLabel({ mode: 'GRATUIT', base_price_bani: null, service: 'boarding' })).toBe('Gratuit');
    expect(priceLabel({ mode: 'CU_TARIF', base_price_bani: 9000, service: 'boarding' })).toBe('90 lei/noapte');
    expect(priceLabel({ mode: 'CU_TARIF', base_price_bani: null, service: 'boarding' })).toBe('Tarif necompletat');
  });
});
describe('limba română', () => {
  it('acordul numeralului', () => {
    const f: [string, string, string] = ['noapte', 'nopți', 'de nopți'];
    expect([1, 2, 19, 20, 21, 101, 119, 120].map((n) => count(n, f))).toEqual([
      '1 noapte',
      '2 nopți',
      '19 nopți',
      '20 de nopți',
      '21 de nopți',
      '101 nopți',
      '119 nopți',
      '120 de nopți',
    ]);
    expect(units('drop_in', 6)).toBe('6 vizite');
  });
  it('date cu săptămâna de luni și 24 de ore', () => {
    expect(isoWeekday('2026-12-21')).toBe(1);
    expect(isoWeekday('2026-12-27')).toBe(7);
    expect(fmtDay('2026-12-23')).toBe('mie, 23 dec');
    expect(fmtInstant('2026-12-23T18:05:00Z')).toBe('mie, 23 dec, 20:05');
    expect(isDay('2026-02-30')).toBe(false);
  });
  it('trecerea la ora de vară și de iarnă nu pierde zile', () => {
    expect(addDays('2027-03-27', 2)).toBe('2027-03-29');
    expect(addDays('2026-10-24', 2)).toBe('2026-10-26');
  });
  it('fiecare cod de eroare din baza de date are un mesaj', () => {
    const dir = 'supabase/migrations';
    const codes = new Set(
      readdirSync(dir).flatMap((f) => [...readFileSync(`${dir}/${f}`, 'utf8').matchAll(/fail\('([a-z0-9_]+)'/g)].map((m) => m[1])),
    );
    expect(codes.size).toBeGreaterThan(40);
    expect([...codes].filter((c) => errorText(c) === 'Ceva nu a mers. Încearcă din nou.')).toEqual([]);
  });
});
describe('program', () => {
  it('două vizite pe zi, trei zile, una eliminată', () => {
    const s = { from: '2027-01-11', to: '2027-01-13', times: ['09:00', '18:00'], duration: 30 };
    expect(expand('drop_in', s)).toHaveLength(6);
    expect(expand('drop_in', { ...s, except: [expand('drop_in', s)[2].key] })).toHaveLength(5);
    expect(expand('drop_in', { ...s, weekdays: [1] })).toHaveLength(2);
  });
  it('un program incomplet nu este tratat ca valid', () => {
    expect(complete('boarding', { start_date: '2027-01-11' })).toBe(false);
    expect(complete('boarding', { start_date: '2027-01-11', end_date: '2027-01-14' })).toBe(true);
    expect(say('boarding', { start_date: '2027-01-11', end_date: '2027-01-14' })).toContain('3 nopți');
  });
  it('schimbarea serviciului păstrează datele alese', () => {
    expect(convert({ start_date: '2027-01-11', end_date: '2027-01-14' }, 'walking').from).toBe('2027-01-11');
  });
});
describe('adrese', () => {
  it('căutarea se păstrează în link', () => {
    const q = 's=boarding&loc=900001&de=2027-01-10&la=2027-01-13&animale=caine:mediu,pisica&pret=gratuit';
    const a = readSearch(Object.fromEntries(new URLSearchParams(q)));
    expect(a).toMatchObject({ service: 'boarding', place: 900001, mode: 'free' });
    expect(petsSummary(a.pets)).toBe('câine mediu, pisică');
    expect(readSearch(Object.fromEntries(new URLSearchParams(writeSearch(a))))).toEqual(a);
  });
  it('valorile ostile revin la valori sigure', () => {
    const a = readSearch({ s: 'drop table', loc: '-1', de: 'azi', raza: '99999', ord: 'x', p: '0', animale: 'dragon' });
    expect(a).toMatchObject({ service: 'boarding', place: null, radius: 50 /* plafonul */, sort: '', page: 1, pets: [] });
  });
  it('redirecționarea rămâne în aplicație', () => {
    for (const x of ['//rau.example', '/\\rau.example', 'javascript:alert(1)', 'https://rau.example//altul']) expect(safeNext(x)).toBe('/panou');
    expect(safeNext('https://rau.example/panou')).toBe('/panou');
    expect(safeNext('/anunt/x?de=1')).toBe('/anunt/x?de=1');
  });
  it('linkul de confirmare duce la destinația inițială, fără bucle', () => {
    expect(finalNext(confirmUrl('https://app.example', 'email', '/anunt/x?de=1&la=2'))).toBe('/anunt/x?de=1&la=2');
    expect(finalNext(confirmUrl('https://app.example', 'email', '/cont/confirmare?tip=email'))).toBe('/panou');
    expect(finalNext(confirmUrl('https://app.example', 'email', '//rau.example'))).toBe('/panou');
  });
});
