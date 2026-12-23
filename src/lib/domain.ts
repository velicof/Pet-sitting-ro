export type Service = 'boarding' | 'house_sitting' | 'drop_in' | 'walking' | 'day_care';
export type Species = 'caine' | 'pisica' | 'iepure' | 'rozatoare' | 'pasare' | 'testoasa';
export type DogSize = 'mic' | 'mediu' | 'mare' | 'foarte_mare';
export type PetBrief = { species: Species; size?: DogSize | null };
export type Mode = 'GRATUIT' | 'CU_TARIF';
export type Schedule = {
  start_date?: string;
  end_date?: string;
  start_time?: string;
  end_time?: string;
  from?: string;
  to?: string;
  times?: string[];
  duration?: number;
  weekdays?: number[];
  except?: string[];
};
export type QuoteLine = {
  code: 'base' | 'special' | 'extra_pet' | 'late_pickup';
  label: string;
  date?: string;
  qty: number;
  unit_bani: number;
  total_bani: number;
};
export type Quote = {
  mode: Mode;
  service: Service;
  units: number;
  pets: number;
  lines: QuoteLine[];
  platform_fee_bani: number;
  total_bani: number;
  starts_at: string;
  ends_at: string;
};

export const SERVICES: Service[] = ['boarding', 'house_sitting', 'drop_in', 'walking', 'day_care'];
export const SERVICE: Record<Service, { name: string; short: string; hint: string; unit: string; units: [string, string, string] }> = {
  boarding: {
    name: 'Cazare la gazdă',
    short: 'Cazare',
    hint: 'Animalul doarme acasă la îngrijitor',
    unit: 'noapte',
    units: ['noapte', 'nopți', 'de nopți'],
  },
  house_sitting: {
    name: 'Îngrijire peste noapte la tine',
    short: 'La tine acasă',
    hint: 'Îngrijitorul doarme la tine acasă',
    unit: 'noapte',
    units: ['noapte', 'nopți', 'de nopți'],
  },
  drop_in: {
    name: 'Vizită la domiciliu',
    short: 'Vizite',
    hint: 'Hrană, apă, litieră și joacă la tine acasă',
    unit: 'vizită',
    units: ['vizită', 'vizite', 'de vizite'],
  },
  walking: {
    name: 'Plimbare',
    short: 'Plimbări',
    hint: 'Doar pentru câini, în cartierul tău',
    unit: 'plimbare',
    units: ['plimbare', 'plimbări', 'de plimbări'],
  },
  day_care: {
    name: 'Îngrijire de zi la gazdă',
    short: 'Peste zi',
    hint: 'Îl lași dimineața și îl iei seara',
    unit: 'zi',
    units: ['zi', 'zile', 'de zile'],
  },
};
export const SPECIES: Record<Species, [string, string]> = {
  caine: ['Câine', 'câini'],
  pisica: ['Pisică', 'pisici'],
  iepure: ['Iepure', 'iepuri'],
  rozatoare: ['Rozătoare', 'rozătoare'],
  pasare: ['Pasăre', 'păsări'],
  testoasa: ['Țestoasă', 'țestoase'],
};
export const SIZES: Record<DogSize, string> = {
  mic: 'mic, sub 10 kg',
  mediu: 'mediu, 10–25 kg',
  mare: 'mare, 25–45 kg',
  foarte_mare: 'foarte mare, peste 45 kg',
};
export const SIZE_SHORT: Record<DogSize, string> = { mic: 'mic', mediu: 'mediu', mare: 'mare', foarte_mare: 'foarte mare' };
export const CANCEL: Record<string, { name: string; text: string }> = {
  flexibila: { name: 'Flexibilă', text: 'Anulezi fără nicio obligație până cu 24 de ore înainte. După aceea, discutați direct.' },
  moderata: {
    name: 'Moderată',
    text: 'Anulezi fără nicio obligație până cu 5 zile înainte. După aceea, gazda poate cere direct până la jumătate din total.',
  },
  stricta: {
    name: 'Strictă',
    text: 'Anulezi fără nicio obligație până cu 14 zile înainte. După aceea, gazda poate cere direct până la totalul convenit.',
  },
};
export const STATUS: Record<string, { name: string; tone: 'wait' | 'good' | 'live' | 'off' }> = {
  requested: { name: 'În discuție', tone: 'wait' },
  confirmed: { name: 'Confirmată', tone: 'good' },
  in_progress: { name: 'În desfășurare', tone: 'live' },
  completed: { name: 'Finalizată', tone: 'good' },
  declined: { name: 'Refuzată', tone: 'off' },
  withdrawn: { name: 'Retrasă', tone: 'off' },
  expired: { name: 'Expirată', tone: 'off' },
  closed: { name: 'Închisă', tone: 'off' },
  cancelled: { name: 'Anulată', tone: 'off' },
  no_show: { name: 'Neprezentare', tone: 'off' },
};
export const LISTING_STATUS: Record<string, { name: string; tone: 'wait' | 'good' | 'live' | 'off' }> = {
  draft: { name: 'Ciornă', tone: 'wait' },
  pending: { name: 'La verificare', tone: 'wait' },
  approved: { name: 'Publicat', tone: 'good' },
  rejected: { name: 'De modificat', tone: 'off' },
  paused: { name: 'În pauză', tone: 'off' },
  archived: { name: 'Arhivat', tone: 'off' },
};
export const ENTRY: Record<string, string> = {
  start: 'Îngrijirea a început',
  hrana: 'Hrană',
  apa: 'Apă',
  plimbare: 'Plimbare',
  litiera: 'Litieră',
  joaca: 'Joacă',
  medicatie: 'Medicație',
  observatie: 'Observație',
  problema: 'Problemă',
  final: 'Îngrijirea s-a încheiat',
};
export const CHECKS: Record<string, string> = {
  comportament: 'Comportament și temeri',
  rutina: 'Rutina zilnică',
  compatibilitate: 'Compatibilitate cu animale și oameni',
  hrana: 'Hrană și alergii',
  singur: 'Cât poate sta singur',
  urgente: 'Urgențe și veterinar',
  predare: 'Ora și locul predării',
  comunicare: 'Cum și cât de des vorbiți',
};
export const BUDGET: Record<string, string> = { DOAR_GRATUIT: 'Doar ajutor gratuit', BUGET: 'Buget indicat', BUGET_DESCHIS: 'Buget deschis' };
export const isOvernight = (s: Service) => s === 'boarding' || s === 'house_sitting';
export const isSession = (s: Service) => s === 'drop_in' || s === 'walking';

/** Numeral românesc: 1 noapte, 3 nopți, 20 de nopți. */
export function count(n: number, forms: [string, string, string]) {
  const r = n % 100;
  return `${n} ${n === 1 ? forms[0] : n === 0 || (r > 0 && r < 20) ? forms[1] : forms[2]}`;
}
export const units = (s: Service, n: number) => count(n, SERVICE[s].units);
export const pets = (n: number) => count(n, ['animal', 'animale', 'de animale']);
export function lei(bani: number) {
  return new Intl.NumberFormat('ro-RO', { minimumFractionDigits: bani % 100 ? 2 : 0, maximumFractionDigits: 2 }).format(bani / 100) + ' lei';
}
/** „90”, „90,50” sau „90.5” devin bani întregi; orice altceva este invalid. */
export function parseLei(s: string): number | null {
  const t = s.trim().replace(',', '.');
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(t)) return null;
  return Math.round(parseFloat(t) * 100);
}
export const priceLabel = (l: { mode: Mode; base_price_bani: number | null; service: Service }) =>
  l.mode === 'GRATUIT' ? 'Gratuit' : l.base_price_bani ? `${lei(l.base_price_bani)}/${SERVICE[l.service].unit}` : 'Tarif necompletat';
export function lineLabel(q: Quote, l: QuoteLine) {
  if (l.code === 'base') return `${SERVICE[q.service].short} ${l.qty} × ${lei(l.unit_bani)}`;
  if (l.code === 'special') return `${l.label || 'Tarif special'} ${l.qty} × ${lei(l.unit_bani)}`;
  if (l.code === 'extra_pet') return `Animal suplimentar ${l.qty} × ${lei(l.unit_bani)}`;
  return `Preluare după ora ${l.label}${l.qty > 1 ? ` ${l.qty} × ${lei(l.unit_bani)}` : ''}`;
}
export function petsSummary(list: PetBrief[]) {
  const m = new Map<string, number>();
  for (const p of list) {
    const k = p.species === 'caine' && p.size ? `câine ${SIZE_SHORT[p.size]}` : SPECIES[p.species][0].toLowerCase();
    m.set(k, (m.get(k) ?? 0) + 1);
  }
  return [...m].map(([k, n]) => (n > 1 ? `${n} × ${k}` : k)).join(', ');
}

/** Acceptă doar destinații din aplicație, ca linkurile de autentificare să nu poată trimite în altă parte. */
export function safeNext(v: string | null | undefined, fallback = '/panou'): string {
  if (!v) return fallback;
  let path = v;
  if (/^https?:/i.test(v)) {
    try {
      const u = new URL(v);
      path = u.pathname + u.search;
    } catch {
      return fallback;
    }
  }
  return /^\/(?![\\/])/.test(path) && !/[\u0000-\u001f]/.test(path) && path !== '/' ? path : fallback;
}

/** Adresa la care se întoarce orice link trimis de serviciul de autentificare. */
export const confirmUrl = (origin: string, tip: 'email' | 'recovery' | 'email_change', next: string) =>
  `${origin}/cont/confirmare?tip=${tip}&next=${encodeURIComponent(next)}`;

/** Șablonul propriu pune adresa de retur în „next”; aici rămâne doar destinația finală. */
export function finalNext(v: string | null | undefined, fallback = '/panou') {
  const path = safeNext(v, fallback);
  if (!path.startsWith('/cont/confirmare')) return path;
  const inner = safeNext(new URLSearchParams(path.split('?')[1] ?? '').get('next'), fallback);
  return inner.startsWith('/cont/confirmare') ? fallback : inner;
}
