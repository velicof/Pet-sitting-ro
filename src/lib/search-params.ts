import { complete, isDay } from './dates';
import { SERVICES, SPECIES, isOvernight, isSession, type DogSize, type PetBrief, type Schedule, type Service, type Species } from './domain';
export type Search = {
  service: Service;
  place: number | null;
  placeLabel: string;
  schedule: Schedule;
  pets: PetBrief[];
  radius: number;
  mode: 'all' | 'free' | 'paid';
  max: number | null;
  home: '' | 'apartament' | 'casa';
  fenced: boolean;
  noPets: boolean;
  noKids: boolean;
  smokeFree: boolean;
  exp: number | null;
  sort: string;
  page: number;
};
type Raw = Record<string, string | string[] | undefined>;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
export function readSearch(raw: Raw): Search {
  const g = (k: string) => {
    const v = raw[k];
    return (Array.isArray(v) ? v[0] : v) ?? '';
  };
  const num = (k: string) => (/^\d{1,8}$/.test(g(k)) ? +g(k) : null);
  const service = (SERVICES as string[]).includes(g('s')) ? (g('s') as Service) : 'boarding';
  const sc: Schedule = {};
  const de = isDay(g('de')) ? g('de') : undefined,
    la = isDay(g('la')) ? g('la') : undefined;
  if (isOvernight(service)) {
    sc.start_date = de;
    sc.end_date = la;
    sc.start_time = TIME.test(g('o1')) ? g('o1') : '12:00';
    sc.end_time = TIME.test(g('o2')) ? g('o2') : '12:00';
  } else {
    sc.from = de;
    sc.to = la ?? de;
    const w = g('zile')
      .split(',')
      .map(Number)
      .filter((n) => n >= 1 && n <= 7);
    if (w.length && w.length < 7) sc.weekdays = w;
    const ex = g('fara')
      .split(',')
      .filter((x) => /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/.test(x));
    if (ex.length) sc.except = ex;
    if (isSession(service)) {
      const t = g('ore')
        .split(',')
        .filter((x) => TIME.test(x))
        .slice(0, 6);
      sc.times = t.length ? t : ['10:00'];
      sc.duration = [15, 20, 30, 45, 60, 90, 120, 180].includes(num('dur') ?? 0) ? num('dur')! : 30;
    } else {
      sc.start_time = TIME.test(g('o1')) ? g('o1') : '09:00';
      sc.end_time = TIME.test(g('o2')) ? g('o2') : '18:00';
    }
  }
  const pets = g('animale')
    .split(',')
    .filter(Boolean)
    .slice(0, 6)
    .map((x) => {
      const [a, b] = x.split(':');
      return { species: a as Species, size: (b || null) as DogSize | null };
    })
    .filter((p) => p.species in SPECIES);
  const mode = g('pret') === 'gratuit' ? 'free' : g('pret') === 'tarif' ? 'paid' : 'all';
  return {
    service,
    place: num('loc'),
    placeLabel: g('locn').slice(0, 120),
    schedule: sc,
    pets,
    radius: Math.min(num('raza') ?? 5, 50),
    mode,
    max: num('buget'),
    home: ['apartament', 'casa'].includes(g('tip')) ? (g('tip') as 'casa') : '',
    fenced: g('curte') === '1',
    noPets: g('fara_animale') === '1',
    noKids: g('fara_copii') === '1',
    smokeFree: g('nefumator') === '1',
    exp: num('exp'),
    sort: ['pret', 'distanta', 'recenzii', 'disponibilitate'].includes(g('ord')) ? g('ord') : '',
    page: Math.max(1, num('p') ?? 1),
  };
}
export function writeSearch(s: Partial<Search> & { service: Service; schedule: Schedule }): string {
  const q = new URLSearchParams();
  const set = (k: string, v: unknown) => {
    if (v !== undefined && v !== null && v !== '' && v !== false) q.set(k, v === true ? '1' : String(v));
  };
  set('s', s.service);
  set('loc', s.place);
  set('locn', s.placeLabel);
  const c = s.schedule;
  set('de', c.start_date ?? c.from);
  set('la', c.end_date ?? c.to);
  if (isOvernight(s.service) && ((c.start_time ?? '12:00') !== '12:00' || (c.end_time ?? '12:00') !== '12:00')) {
    set('o1', c.start_time);
    set('o2', c.end_time);
  }
  if (isSession(s.service)) {
    set('ore', c.times?.join(','));
    set('dur', c.duration);
  }
  if (s.service === 'day_care') {
    set('o1', c.start_time);
    set('o2', c.end_time);
  }
  set('zile', c.weekdays?.join(','));
  set('fara', c.except?.join(','));
  set('animale', s.pets?.map((p) => (p.size ? `${p.species}:${p.size}` : p.species)).join(','));
  if (s.radius && s.radius !== 5) set('raza', s.radius);
  if (s.mode === 'free') set('pret', 'gratuit');
  if (s.mode === 'paid') set('pret', 'tarif');
  set('buget', s.max);
  set('tip', s.home);
  set('curte', s.fenced);
  set('fara_animale', s.noPets);
  set('fara_copii', s.noKids);
  set('nefumator', s.smokeFree);
  set('exp', s.exp);
  set('ord', s.sort);
  if (s.page && s.page > 1) set('p', s.page);
  return q.toString();
}
export function toRpc(s: Search, extra: Record<string, unknown> = {}) {
  const has = complete(s.service, s.schedule);
  return {
    service: s.service,
    place_id: s.place,
    radius_km: s.radius,
    schedule: has ? s.schedule : null,
    pets: s.pets,
    mode: s.mode,
    max_total_bani: s.max ? s.max * 100 : null,
    home_type: s.home || null,
    fenced: s.fenced,
    no_other_pets: s.noPets,
    no_children: s.noKids,
    smoke_free: s.smokeFree,
    min_experience: s.exp,
    sort: s.sort || 'recomandat',
    limit: 20,
    offset: (s.page - 1) * 20,
    ...extra,
  };
}
/** Când se schimbă serviciul, datele alese rămân, traduse în forma potrivită. */
export function convert(from: Schedule, to: Service): Schedule {
  const a = from.start_date ?? from.from,
    b = from.end_date ?? from.to;
  if (isOvernight(to)) return { start_date: a, end_date: a && b && b > a ? b : undefined, start_time: '12:00', end_time: '12:00' };
  if (isSession(to)) return { from: a, to: b ?? a, times: from.times ?? ['10:00'], duration: from.duration ?? 30, weekdays: from.weekdays };
  return { from: a, to: b ?? a, start_time: '09:00', end_time: '18:00', weekdays: from.weekdays };
}
