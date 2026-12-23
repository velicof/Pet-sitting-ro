'use client';
import { Ago } from '@/components/ago';
import Link from '@/components/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Alert, Badge, Icon, Sheet, useAction } from '@/components/ui';
import { SERVICE, STATUS, type Service } from '@/lib/domain';
import { addDays, fmtLong, fmtMonth, isoWeekday, minToTime, timeToMin, TIMES, WEEKDAYS, WEEKDAYS_LONG } from '@/lib/dates';
import { sb } from '@/lib/supabase-browser';
export type Day = {
  day: string;
  open: boolean;
  from: number | null;
  to: number | null;
  exception: boolean;
  bookings: { id: string; service: Service; status: string; name: string; pets: number }[];
};
export type Week = { weekday: number; start_min: number; end_min: number };
export function SitterCalendar({ month, now, days, week, confirmed }: { month: string; now: string; days: Day[]; week: Week[]; confirmed: string }) {
  const router = useRouter();
  const [w, setW] = useState(week);
  const [sel, setSel] = useState<string[]>([]);
  const [mode, setMode] = useState<'zi' | 'interval'>('zi');
  const [hours, setHours] = useState({ a: '08:00', b: '20:00' });
  const act = useAction();
  const [open, setOpen] = useState(false);
  const chosen = days.filter((d) => sel.includes(d.day));
  const move = (n: number) => {
    const [y, m] = month.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1 + n, 15)).toISOString().slice(0, 7);
  };
  const tap = (d: string) => {
    if (mode === 'zi') {
      setSel([d]);
      setOpen(true);
      return;
    }
    if (sel.length !== 1 || d < sel[0]) {
      setSel([d]);
      return;
    }
    const r: string[] = [];
    for (let x = sel[0]; x <= d; x = addDays(x, 1)) if (x >= now) r.push(x);
    setSel(r);
    setOpen(true);
  };
  const touch = () => sb().from('sitter_settings').update({ calendar_confirmed_at: new Date().toISOString() }).not('user_id', 'is', null);
  const save = (kind: 'closed' | 'open' | 'default') =>
    act.run(async () => {
      const q =
        kind === 'default'
          ? await sb().from('sitter_exceptions').delete().in('day', sel)
          : await sb()
              .from('sitter_exceptions')
              .upsert(
                sel.map((day) =>
                  kind === 'closed'
                    ? { day, available: false, start_min: 0, end_min: 1440 }
                    : { day, available: true, start_min: timeToMin(hours.a), end_min: timeToMin(hours.b) },
                ),
                { onConflict: 'user_id,day' },
              );
      if (q.error) throw new Error(q.error.message);
      await touch();
      setOpen(false);
      setSel([]);
      router.refresh();
    });
  const saveWeek = () =>
    act.run(async () => {
      const off = [1, 2, 3, 4, 5, 6, 7].filter((d) => !w.some((x) => x.weekday === d));
      if (off.length) {
        const r = await sb().from('sitter_weekly').delete().in('weekday', off);
        if (r.error) throw new Error(r.error.message);
      }
      if (w.length) {
        const r = await sb().from('sitter_weekly').upsert(w, { onConflict: 'user_id,weekday' });
        if (r.error) throw new Error(r.error.message);
      }
      await touch();
      router.refresh();
    });
  const dirty = JSON.stringify([...w].sort((a, b) => a.weekday - b.weekday)) !== JSON.stringify(week);
  return (
    <div className="wrap pt-6">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1>Calendarul meu</h1>
          <p className="text-soft">
            Același pentru toate serviciile tale. Actualizat <Ago at={confirmed} />.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-line"
          disabled={act.busy}
          onClick={() =>
            act.run(async () => {
              const { error } = await touch();
              if (error) throw new Error(error.message);
              router.refresh();
            })
          }
        >
          <Icon n="check" />
          Calendarul este la zi
        </button>
      </div>
      <Alert>{!open && act.error}</Alert>
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section aria-label="Luna">
          <div className="mb-3 flex items-center justify-between">
            <Link
              aria-label="Luna anterioară"
              className="grid size-11 place-items-center rounded-lg hover:bg-mist"
              href={`/calendar?luna=${move(-1)}`}
            >
              <Icon n="left" />
            </Link>
            <h2 className="first-letter:uppercase">{fmtMonth(`${month}-01`)}</h2>
            <Link aria-label="Luna următoare" className="grid size-11 place-items-center rounded-lg hover:bg-mist" href={`/calendar?luna=${move(1)}`}>
              <Icon n="right" />
            </Link>
          </div>
          <div role="group" aria-label="Ce alegi" className="mb-3 flex gap-2">
            <button
              type="button"
              className="chip"
              aria-pressed={mode === 'zi'}
              onClick={() => {
                setMode('zi');
                setSel([]);
              }}
            >
              O zi
            </button>
            <button
              type="button"
              className="chip"
              aria-pressed={mode === 'interval'}
              onClick={() => {
                setMode('interval');
                setSel([]);
              }}
            >
              Mai multe zile
            </button>
            {mode === 'interval' && <span className="hint self-center">{sel.length === 1 ? 'Alege ultima zi' : 'Alege prima zi'}</span>}
          </div>
          <div className="grid grid-cols-7 gap-1 text-center">
            {WEEKDAYS.map((x, i) => (
              <abbr key={x} title={WEEKDAYS_LONG[i]} className="text-sm text-soft no-underline">
                {x}
              </abbr>
            ))}
            {Array.from({ length: isoWeekday(`${month}-01`) - 1 }, (_, i) => (
              <span key={`g${i}`} />
            ))}
            {days.map((d) => {
              const past = d.day < now,
                n = d.bookings.length;
              const txt = n ? `${n} ${n === 1 ? 'rezervare' : 'rezervări'}` : d.open ? 'disponibil' : 'indisponibil';
              return (
                <button
                  key={d.day}
                  type="button"
                  disabled={past && !n}
                  aria-label={`${fmtLong(d.day)}, ${txt}`}
                  aria-pressed={sel.includes(d.day)}
                  onClick={() => tap(d.day)}
                  className={`num flex min-h-14 flex-col items-center justify-center rounded-lg border sm:min-h-18 ${sel.includes(d.day) ? 'border-voronet ring-2 ring-voronet' : 'border-line'} ${n ? 'bg-voronet text-white' : d.open ? 'bg-paper' : 'bg-mist text-soft'} ${past ? 'opacity-55' : ''}`}
                >
                  <span className={`font-semibold ${!d.open && !n ? 'line-through' : ''}`}>{+d.day.slice(8)}</span>
                  {n > 0 ? (
                    <span className="max-w-full truncate px-0.5 text-[.72rem]">{n > 1 ? n : d.bookings[0].name}</span>
                  ) : d.exception && d.open ? (
                    <span className="text-[.72rem] text-voronet">{minToTime(d.from!).slice(0, 5)}</span>
                  ) : null}
                </button>
              );
            })}
          </div>
          <ul className="hint mt-3 flex flex-wrap gap-x-4 gap-y-1">
            <li className="flex items-center gap-1.5">
              <span className="size-4 rounded border border-field" />
              Disponibil
            </li>
            <li className="flex items-center gap-1.5">
              <span className="size-4 rounded bg-line" />
              Indisponibil
            </li>
            <li className="flex items-center gap-1.5">
              <span className="size-4 rounded bg-voronet" />
              Rezervat
            </li>
          </ul>
        </section>
        <section className="panel">
          <h2 className="mb-1">Program obișnuit</h2>
          <p className="hint mb-3">Vizitele și plimbările pot fi rezervate între aceste ore. La cazare contează orele de predare și preluare.</p>
          <ul className="space-y-2">
            {WEEKDAYS_LONG.map((n, i) => {
              const x = w.find((y) => y.weekday === i + 1);
              const put = (p: Partial<Week>) =>
                setW(
                  [...w.filter((y) => y.weekday !== i + 1), { weekday: i + 1, start_min: 480, end_min: 1200, ...x, ...p }].sort(
                    (a, b) => a.weekday - b.weekday,
                  ),
                );
              return (
                <li key={n} className="flex flex-wrap items-center gap-2">
                  <label className="check w-32">
                    <input
                      type="checkbox"
                      checked={!!x}
                      onChange={(e) => (e.target.checked ? put({}) : setW(w.filter((y) => y.weekday !== i + 1)))}
                    />
                    {n}
                  </label>
                  {x ? (
                    <span className="flex items-center gap-1.5">
                      <select
                        aria-label={`${n}, de la`}
                        className="field num w-24 !px-2"
                        value={minToTime(x.start_min)}
                        onChange={(e) => put({ start_min: timeToMin(e.target.value) })}
                      >
                        {TIMES.filter((t) => timeToMin(t) < x.end_min).map((t) => (
                          <option key={t}>{t}</option>
                        ))}
                      </select>
                      <span aria-hidden="true">–</span>
                      <select
                        aria-label={`${n}, până la`}
                        className="field num w-24 !px-2"
                        value={minToTime(x.end_min)}
                        onChange={(e) => put({ end_min: timeToMin(e.target.value) })}
                      >
                        {[...TIMES, '24:00']
                          .filter((t) => timeToMin(t) > x.start_min)
                          .map((t) => (
                            <option key={t}>{t}</option>
                          ))}
                      </select>
                    </span>
                  ) : (
                    <span className="text-soft">Indisponibil</span>
                  )}
                </li>
              );
            })}
          </ul>
          <button type="button" className="btn btn-main mt-4" disabled={!dirty || act.busy} onClick={saveWeek}>
            Salvează programul
          </button>
        </section>
      </div>
      <Sheet
        open={open}
        onClose={() => {
          setOpen(false);
          setSel([]);
        }}
        title={sel.length > 1 ? `${sel.length} zile alese` : sel[0] ? fmtLong(sel[0]) : ''}
      >
        <div className="space-y-4">
          {chosen
            .flatMap((d) => d.bookings)
            .filter((b, i, a) => a.findIndex((x) => x.id === b.id) === i)
            .map((b) => (
              <Link key={b.id} href={`/rezervari/${b.id}`} className="card flex items-center justify-between gap-3 p-3 hover:border-voronet">
                <span>
                  <strong className="block">
                    {SERVICE[b.service].short}, {b.name}
                  </strong>
                  <span className="text-soft">{b.pets === 1 ? 'un animal' : `${b.pets} animale`}</span>
                </span>
                <Badge tone={STATUS[b.status].tone}>{STATUS[b.status].name}</Badge>
              </Link>
            ))}
          {sel.some((d) => d >= now) && (
            <>
              <button type="button" className="btn btn-line w-full" disabled={act.busy} onClick={() => save('closed')}>
                Marchează indisponibil
              </button>
              <fieldset className="panel space-y-3">
                <legend className="sr-only">Alt program</legend>
                <p className="font-semibold">Disponibil între alte ore</p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="label" htmlFor="ex-a">
                      De la
                    </label>
                    <select id="ex-a" className="field num" value={hours.a} onChange={(e) => setHours({ ...hours, a: e.target.value })}>
                      {TIMES.map((t) => (
                        <option key={t}>{t}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="ex-b">
                      Până la
                    </label>
                    <select id="ex-b" className="field num" value={hours.b} onChange={(e) => setHours({ ...hours, b: e.target.value })}>
                      {[...TIMES.slice(1), '24:00'].map((t) => (
                        <option key={t}>{t}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-soft"
                  disabled={act.busy || timeToMin(hours.b) <= timeToMin(hours.a)}
                  onClick={() => save('open')}
                >
                  Marchează disponibil
                </button>
              </fieldset>
              {chosen.some((d) => d.exception) && (
                <button type="button" className="link min-h-11" disabled={act.busy} onClick={() => save('default')}>
                  Revino la programul obișnuit
                </button>
              )}
              <p className="hint">Rezervările deja confirmate nu se schimbă.</p>
            </>
          )}
          <Alert>{act.error}</Alert>
        </div>
      </Sheet>
    </div>
  );
}
