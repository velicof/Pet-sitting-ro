import { isOvernight, isSession, units, type Schedule, type Service } from './domain';
const TZ = 'Europe/Bucharest';
const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('ro-RO', { timeZone: TZ, ...o });
const DAY = f({ weekday: 'short', day: 'numeric', month: 'short' }),
  LONG = f({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
  TIME = f({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }),
  SHORT = f({ day: 'numeric', month: 'short' }),
  MONTH = f({ month: 'long', year: 'numeric' });
const clean = (s: string) => s.replace(/\./g, '');
export const today = () => new Intl.DateTimeFormat('sv-SE', { timeZone: TZ }).format(new Date());
export const isDay = (s: unknown): s is string =>
  typeof s === 'string' &&
  /^\d{4}-\d{2}-\d{2}$/.test(s) &&
  !Number.isNaN(Date.parse(s + 'T12:00:00Z')) &&
  new Date(s + 'T12:00:00Z').toISOString().slice(0, 10) === s;
/** Aritmetică pe zile calendaristice, independentă de fus și de schimbarea orei. */
export const addDays = (d: string, n: number) => {
  const x = new Date(d + 'T12:00:00Z');
  x.setUTCDate(x.getUTCDate() + n);
  return x.toISOString().slice(0, 10);
};
export const diffDays = (a: string, b: string) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5);
export const isoWeekday = (d: string) => ((new Date(d + 'T12:00:00Z').getUTCDay() + 6) % 7) + 1;
const at = (d: string) => new Date(d + 'T10:00:00Z');
export const fmtDay = (d: string) => clean(DAY.format(at(d)));
export const fmtLong = (d: string) => LONG.format(at(d));
export const fmtShort = (d: string) => clean(SHORT.format(at(d)));
export const fmtMonth = (d: string) => MONTH.format(at(d));
export const fmtTime = (iso: string) => TIME.format(new Date(iso));
export const fmtInstantDay = (iso: string) => clean(DAY.format(new Date(iso)));
export const localDay = (iso: string) => new Intl.DateTimeFormat('sv-SE', { timeZone: TZ }).format(new Date(iso));
export const fmtInstant = (iso: string) => `${fmtInstantDay(iso)}, ${fmtTime(iso)}`;
export const WEEKDAYS = ['Lu', 'Ma', 'Mi', 'Jo', 'Vi', 'Sâ', 'Du'];
export const WEEKDAYS_LONG = ['Luni', 'Marți', 'Miercuri', 'Joi', 'Vineri', 'Sâmbătă', 'Duminică'];
export function ago(iso: string) {
  const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 6e4));
  if (m < 1) return 'acum';
  if (m < 60) return `acum ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return h === 1 ? 'acum o oră' : `acum ${h} ore`;
  const d = Math.round(h / 24);
  return d === 1 ? 'ieri' : d < 20 ? `acum ${d} zile` : `acum ${d} de zile`;
}
export function replyTime(min: number | null | undefined) {
  if (min == null) return null;
  if (min < 60) return 'răspunde de obicei în mai puțin de o oră';
  if (min < 1440) return `răspunde de obicei în ${Math.round(min / 60)} ore`;
  return `răspunde de obicei în ${Math.round(min / 1440)} zile`;
}

export type Unit = { key: string; date: string; time?: string };
/** Oglindește private.schedule_units doar pentru afișare; prețul vine mereu de la server. */
export function expand(service: Service, s: Schedule): Unit[] {
  const out: Unit[] = [];
  if (isOvernight(service)) {
    if (!isDay(s.start_date) || !isDay(s.end_date)) return out;
    for (let d = s.start_date; d < s.end_date && out.length <= 90; d = addDays(d, 1)) out.push({ key: d, date: d });
    return out;
  }
  if (!isDay(s.from) || !isDay(s.to) || s.to < s.from) return out;
  for (let d = s.from; d <= s.to && diffDays(s.from, d) <= 90; d = addDays(d, 1)) {
    if (s.weekdays?.length && !s.weekdays.includes(isoWeekday(d))) continue;
    if (isSession(service)) {
      for (const t of [...new Set(s.times ?? [])].sort()) if (!s.except?.includes(`${d}T${t}`)) out.push({ key: `${d}T${t}`, date: d, time: t });
    } else if (!s.except?.includes(d)) out.push({ key: d, date: d });
  }
  return out;
}
export function complete(service: Service, s: Schedule) {
  if (isOvernight(service)) return isDay(s.start_date) && isDay(s.end_date) && s.end_date > s.start_date;
  return expand(service, s).length > 0 && (isSession(service) ? !!s.duration : !!s.start_time && !!s.end_time && s.end_time > s.start_time);
}
export function describe(service: Service, s: Schedule) {
  if (!complete(service, s)) return 'Alege datele';
  const n = units(service, expand(service, s).length);
  if (isOvernight(service)) return `${fmtDay(s.start_date!)} → ${fmtDay(s.end_date!)} · ${n}`;
  const range = s.from === s.to ? fmtDay(s.from!) : `${fmtDay(s.from!)} – ${fmtDay(s.to!)}`;
  return `${range} · ${isSession(service) ? `${n}, ${s.duration} min` : `${n}, ${s.start_time}–${s.end_time}`}`;
}
export const TIMES = Array.from({ length: 48 }, (_, i) => `${String(i >> 1).padStart(2, '0')}:${i % 2 ? '30' : '00'}`);
export const minToTime = (m: number) => (m >= 1440 ? '24:00' : `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`);
export const timeToMin = (t: string) => +t.slice(0, 2) * 60 + +t.slice(3, 5);
