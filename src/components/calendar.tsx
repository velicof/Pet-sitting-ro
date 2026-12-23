'use client';
import { useState } from 'react';
import { addDays, fmtDay, fmtLong, fmtMonth, isoWeekday, today, WEEKDAYS, WEEKDAYS_LONG } from '@/lib/dates';
import { Icon, Sheet } from './ui';
type Props = {
  label: string;
  from?: string;
  to?: string;
  nights?: boolean;
  single?: boolean;
  closed?: string[];
  onChange: (from: string, to: string) => void;
  placeholder?: string;
  max?: number;
};
/** Calendar cu săptămâna de luni. Interval sau o singură zi; funcționează și din tastatură. */
export function DateField({ label, from, to, nights = false, single = false, closed = [], onChange, placeholder = 'Alege datele' }: Props) {
  const [open, setOpen] = useState(false);
  const [a, setA] = useState(from);
  const [b, setB] = useState(to);
  const [month, setMonth] = useState((from ?? today()).slice(0, 7));
  const [focus, setFocus] = useState(from ?? today());
  const now = today();
  const shut = new Set(closed);
  const start = () => {
    setA(from);
    setB(to);
    setMonth((from ?? now).slice(0, 7));
    setFocus(from ?? now);
    setOpen(true);
  };
  const pick = (d: string) => {
    if (d < now) return;
    if (single) {
      onChange(d, d);
      setOpen(false);
      return;
    }
    if (!a || (a && b) || d < a || (nights && d === a)) {
      setA(d);
      setB(undefined);
    } else setB(d);
  };
  const move = (n: number) => {
    const [y, m] = month.split('-').map(Number);
    const x = new Date(Date.UTC(y, m - 1 + n, 15));
    setMonth(x.toISOString().slice(0, 7));
  };
  const key = (e: React.KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (!step) return;
    e.preventDefault();
    const d = addDays(focus, step);
    if (d < now) return;
    setFocus(d);
    setMonth(d.slice(0, 7));
    requestAnimationFrame(() => document.getElementById(`zi-${d}`)?.focus());
  };
  const first = `${month}-01`;
  const cells: (string | null)[] = Array(isoWeekday(first) - 1).fill(null);
  for (let d = first; d.startsWith(month); d = addDays(d, 1)) cells.push(d);
  const ready = !!a && (!!b || !nights);
  const tab = cells.includes(focus) ? focus : cells.find((d) => d && d >= now);
  const text = !from ? placeholder : single || from === to ? fmtDay(from) : to ? `${fmtDay(from)} ${nights ? '→' : '–'} ${fmtDay(to)}` : fmtDay(from);
  return (
    <div>
      <span className="label" id={`l-${label}`}>
        {label}
      </span>
      <button type="button" onClick={start} aria-label={`${label}: ${text}`} className="field flex items-center gap-2 text-left">
        <Icon n="cal" size={18} className="text-soft" />
        <span className={from ? '' : 'text-[#69718d]'}>{text}</span>
      </button>
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={label}
        foot={
          !single && (
            <div className="flex items-center justify-between gap-3">
              <span className="hint" aria-live="polite">
                {a
                  ? b
                    ? `${fmtDay(a)} ${nights ? '→' : '–'} ${fmtDay(b)}`
                    : nights
                      ? 'Alege ziua de plecare'
                      : `${fmtDay(a)}. Poți alege și ultima zi.`
                  : 'Alege prima zi'}
              </span>
              <button
                type="button"
                className="btn btn-main"
                disabled={!ready}
                onClick={() => {
                  onChange(a!, b ?? a!);
                  setOpen(false);
                }}
              >
                Aplică
              </button>
            </div>
          )
        }
      >
        <div className="mb-2 flex items-center justify-between">
          <button
            type="button"
            aria-label="Luna anterioară"
            disabled={month <= now.slice(0, 7)}
            onClick={() => move(-1)}
            className="grid size-11 place-items-center rounded-lg hover:bg-mist disabled:opacity-30"
          >
            <Icon n="left" />
          </button>
          <strong aria-live="polite" className="first-letter:uppercase">
            {fmtMonth(first)}
          </strong>
          <button
            type="button"
            aria-label="Luna următoare"
            onClick={() => move(1)}
            className="grid size-11 place-items-center rounded-lg hover:bg-mist"
          >
            <Icon n="right" />
          </button>
        </div>
        <div role="group" aria-label={fmtMonth(first)} onKeyDown={key} className="grid grid-cols-7 gap-y-1 text-center">
          {WEEKDAYS.map((w, i) => (
            <abbr key={w} title={WEEKDAYS_LONG[i]} className="pb-1 text-sm text-soft no-underline">
              {w}
            </abbr>
          ))}
          {cells.map((d, i) => {
            if (!d) return <span key={`g${i}`} />;
            const past = d < now,
              off = shut.has(d),
              end = d === a || d === b,
              mid = !!a && !!b && d > a && d < b;
            return (
              <button
                key={d}
                id={`zi-${d}`}
                type="button"
                tabIndex={d === tab ? 0 : -1}
                disabled={past}
                onClick={() => {
                  setFocus(d);
                  pick(d);
                }}
                aria-pressed={end || mid}
                aria-label={`${fmtLong(d)}${off ? ', indisponibil' : ''}`}
                className={`num mx-auto h-11 w-full text-base ${end ? 'rounded-lg bg-voronet font-bold text-white' : mid ? 'bg-haze' : 'rounded-lg hover:bg-mist'} ${past ? 'text-[#a9b0c4]' : ''} ${off && !end ? 'text-[#69718d] line-through' : ''}`}
              >
                {+d.slice(8)}
              </button>
            );
          })}
        </div>
        {closed.length > 0 && <p className="hint mt-3">Zilele tăiate nu sunt disponibile la acest îngrijitor.</p>}
      </Sheet>
    </div>
  );
}
