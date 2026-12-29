'use client';
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { publicPhoto } from '@/lib/config';
const P: Record<string, ReactNode> = {
  search: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 5 5" />
    </>
  ),
  home: <path d="M4 11 12 4l8 7v9h-5v-6H9v6H4z" />,
  moon: <path d="M19 14.5A8 8 0 0 1 9.5 5a8 8 0 1 0 9.500 9.500Z" />,
  key: (
    <>
      <circle cx="8" cy="8" r="4" />
      <path d="m11 11 9 9m-4-4 2-2" />
    </>
  ),
  walk: (
    <>
      <circle cx="13" cy="4.500" r="1.800" />
      <path d="m10 21 2-6-2.500-3 1-5 3.500 2 3 1.500M12 15l3 6M9.500 8.500 7 11v2" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 3v2m0 14v2M3 12h2m14 0h2M5.600 5.600 7 7m10 10 1.400 1.400M18.400 5.600 17 7M7 17l-1.400 1.400" />
    </>
  ),
  heart: <path d="M12 20s-7.500-4.600-7.500-10A4.300 4.300 0 0 1 12 7.300 4.300 4.300 0 0 1 19.500 10c0 5.400-7.500 10-7.500 10Z" />,
  bell: <path d="M6 16V11a6 6 0 1 1 12 0v5l1.500 2h-15zM10 20.500h4" />,
  chat: <path d="M4 5h16v11H10l-4 4v-4H4z" />,
  cal: (
    <>
      <path d="M4 6h16v14H4zM4 10h16M8 3.500V7m8-3.500V7" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4.500 20.500c1-4 4-5.500 7.500-5.500s6.500 1.500 7.500 5.500" />
    </>
  ),
  x: <path d="m6 6 12 12M18 6 6 18" />,
  pin: (
    <>
      <path d="M12 21s-6.500-6-6.500-11a6.500 6.500 0 0 1 13 0c0 5-6.500 11-6.500 11Z" />
      <circle cx="12" cy="10" r="2.300" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  camera: (
    <>
      <path d="M4 8h4l1.500-2.500h5L16 8h4v11H4z" />
      <circle cx="12" cy="13" r="3.300" />
    </>
  ),
  send: <path d="M4 12 20 4l-5 16-3.500-6.500z" />,
  left: <path d="m14.500 6-6 6 6 6" />,
  right: <path d="m9.500 6 6 6-6 6" />,
  check: <path d="m5 12.500 4.500 4.500L19 7.500" />,
  map: <path d="M9 5 4 7v12l5-2 6 2 5-2V5l-5 2zM9 5v12m6-10v12" />,
  list: <path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" />,
  filter: <path d="M4 7h16M7 12h10M10 17h4" />,
  flag: <path d="M6 21V4h11l-2 4 2 4H6" />,
  share: (
    <>
      <path d="M12 15V4m0 0L8 8m4-4 4 4" />
      <path d="M6 12v8h12v-8" />
    </>
  ),
  paw: (
    <>
      <circle cx="7" cy="10" r="1.800" />
      <circle cx="10.500" cy="6.500" r="1.800" />
      <circle cx="14.500" cy="6.800" r="1.800" />
      <circle cx="17.500" cy="10.500" r="1.800" />
      <path d="M12 12c-2.500 0-4.500 2.500-4.500 4.700 0 1.600 1.300 2.300 2.600 2.300.8 0 1.200-.4 1.900-.4s1.100.4 1.900.4c1.300 0 2.600-.7 2.600-2.300 0-2.200-2-4.700-4.500-4.700Z" />
    </>
  ),
  alert: <path d="M12 4 2.500 20h19zM12 10v4.500m0 2.500v.01" />,
  star: <path d="m12 4 2.500 5.200 5.500.8-4 4 1 5.700-5-2.700-5 2.700 1-5.700-4-4 5.500-.8z" />,
  book: <path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM9 9h6m-6 4h6" />,
};
export type IconName = keyof typeof P;
export const Icon = ({ n, size = 20, fill = false, className = '' }: { n: string; size?: number; fill?: boolean; className?: string }) => (
  <svg
    aria-hidden="true"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill={fill ? 'currentColor' : 'none'}
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={`flex-none ${className}`}
  >
    {P[n]}
  </svg>
);
export const SERVICE_ICON = { boarding: 'moon', house_sitting: 'key', drop_in: 'home', walking: 'walk', day_care: 'sun' } as const;
const TONE = {
  wait: 'bg-sun-soft text-ink',
  good: 'bg-leaf-soft text-leaf',
  live: 'bg-voronet text-white',
  off: 'bg-mist text-soft',
  info: 'bg-haze text-voronet-deep',
  bad: 'bg-rust-soft text-rust',
};
export const Badge = ({ tone, children }: { tone: keyof typeof TONE; children: ReactNode }) => (
  <span className={`badge ${TONE[tone]}`}>{children}</span>
);
export function Avatar({ name, photo, size = 44 }: { name: string; photo?: string | null; size?: number }) {
  return photo ? (
    <img
      src={publicPhoto(photo, true)}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      className="flex-none rounded-full bg-haze object-cover"
      style={{ width: size, height: size }}
    />
  ) : (
    <span
      aria-hidden="true"
      className="grid flex-none place-items-center rounded-full bg-haze font-display font-bold text-voronet-deep"
      style={{ width: size, height: size, fontSize: size * 0.42 }}
    >
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}
export const Rating = ({ rating, reviews }: { rating: number | null; reviews: number }) =>
  reviews > 0 && rating ? (
    <span className="num inline-flex items-center gap-1 font-semibold">
      <Icon n="star" size={16} fill className="text-[#b97a00]" />
      {String(rating).replace('.', ',')}
      <span className="font-normal text-soft">
        ({reviews} {reviews === 1 ? 'recenzie' : 'recenzii'})
      </span>
    </span>
  ) : (
    <Badge tone="info">Profil nou</Badge>
  );
export function Alert({ children, tone = 'bad' }: { children: ReactNode; tone?: 'bad' | 'info' | 'good' | 'wait' }) {
  return children ? (
    <div role={tone === 'bad' ? 'alert' : 'status'} className={`rounded-lg px-3 py-2.5 ${TONE[tone]}`}>
      {children}
    </div>
  ) : null;
}
export function Sheet({
  open,
  onClose,
  title,
  children,
  foot,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  foot?: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-label={title}
      onCancel={(e) => {
        // Escape și gestul „înapoi” trec prin starea paginii. Altfel o redeschidere rapidă s-ar pierde.
        if (e.target !== ref.current) return;
        e.preventDefault();
        onClose();
      }}
      onClose={(e) => {
        // Ignoră închiderea unui dialog imbricat și evenimentul întârziat, sosit după ce dialogul s-a redeschis.
        if (open && e.target === ref.current && !ref.current.open) onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      {open && (
        <div className="flex max-h-[92dvh] flex-col">
          <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-2 sm:px-5">
            <h2>{title}</h2>
            <button type="button" onClick={onClose} aria-label="Închide" className="grid size-11 place-items-center rounded-lg hover:bg-mist">
              <Icon n="x" />
            </button>
          </div>
          <div className="overflow-y-auto px-4 py-4 sm:px-5">{children}</div>
          {foot && <div className="border-t border-line px-4 py-3 sm:px-5">{foot}</div>}
        </div>
      )}
    </dialog>
  );
}
/** Acțiune cu stare de așteptare și eroare vizibilă; blochează dublul clic. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  const run = async (fn: () => Promise<void>) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (e) {
      const { message } = await import('@/lib/supabase-browser');
      setError(message(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  return { busy, error, run, setError };
}
export const Empty = ({ title, children }: { title: string; children?: ReactNode }) => (
  <div className="panel flex flex-col items-start gap-3">
    <h2>{title}</h2>
    {children}
  </div>
);
export const Spinner = ({ label = 'Se încarcă' }: { label?: string }) => (
  <p role="status" className="py-6 text-soft">
    {label}…
  </p>
);

const none = () => () => undefined;
/** Câmpurile devin active după pornirea paginii, altfel textul scris mai devreme pe un telefon lent s-ar pierde. */
export function Boot({ children, className = 'space-y-4' }: { children: ReactNode; className?: string }) {
  const ready = useSyncExternalStore(
    none,
    () => true,
    () => false,
  );
  return (
    <fieldset disabled={!ready} className={`boot min-w-0 ${className}`}>
      {children}
    </fieldset>
  );
}
