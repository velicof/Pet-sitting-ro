'use client';
import { useId, useState } from 'react';
import { count, isOvernight, isSession, units, type Schedule, type Service } from '@/lib/domain';
import { expand, fmtDay, TIMES, WEEKDAYS, WEEKDAYS_LONG } from '@/lib/dates';
import { DateField } from './calendar';
import { Icon } from './ui';
const Time = ({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) => {
  const id = useId();
  return (
    <div>
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <select id={id} className="field num" value={value} onChange={(e) => onChange(e.target.value)}>
        {TIMES.map((t) => (
          <option key={t}>{t}</option>
        ))}
      </select>
    </div>
  );
};
export function ScheduleEditor({
  service,
  value: v,
  onChange,
  durations = [30, 60],
  closed,
  compact = false,
}: {
  service: Service;
  value: Schedule;
  onChange: (s: Schedule) => void;
  durations?: number[];
  closed?: string[];
  compact?: boolean;
}) {
  const [more, setMore] = useState(false);
  const id = useId();
  const set = (p: Partial<Schedule>) => onChange({ ...v, ...p });
  if (isOvernight(service))
    return (
      <div className="space-y-3">
        <DateField label="Când" nights from={v.start_date} to={v.end_date} closed={closed} onChange={(a, b) => set({ start_date: a, end_date: b })} />
        {!compact && (
          <div className="grid grid-cols-2 gap-3">
            <Time label="Predare, ora" value={v.start_time ?? '12:00'} onChange={(t) => set({ start_time: t })} />
            <Time label="Preluare, ora" value={v.end_time ?? '12:00'} onChange={(t) => set({ end_time: t })} />
          </div>
        )}
      </div>
    );
  const list = expand(service, { ...v, except: undefined });
  const active = expand(service, v);
  const long = v.from && v.to && v.from !== v.to;
  const times = v.times ?? [];
  const opts = v.duration && !durations.includes(v.duration) ? [...durations, v.duration] : durations;
  return (
    <div className="space-y-3">
      <DateField label="Când" from={v.from} to={v.to} closed={closed} onChange={(a, b) => set({ from: a, to: b, except: undefined })} />
      {service === 'day_care' ? (
        <div className="grid grid-cols-2 gap-3">
          <Time label="De la" value={v.start_time ?? '09:00'} onChange={(t) => set({ start_time: t })} />
          <Time label="Până la" value={v.end_time ?? '18:00'} onChange={(t) => set({ end_time: t })} />
        </div>
      ) : (
        <div className={compact ? 'grid grid-cols-2 gap-3' : 'space-y-3'}>
          <fieldset>
            <legend className="label">{times.length > 1 ? 'Orele din fiecare zi' : 'Ora'}</legend>
            <div className="flex flex-wrap gap-2">
              {times.map((t, i) => (
                <span key={i} className="flex min-w-24 flex-1 sm:flex-none">
                  <select
                    aria-label={`Ora ${i + 1}`}
                    className="field num"
                    value={t}
                    onChange={(e) => set({ times: times.map((x, j) => (j === i ? e.target.value : x)), except: undefined })}
                  >
                    {TIMES.map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                  {times.length > 1 && (
                    <button
                      type="button"
                      aria-label={`Șterge ora ${t}`}
                      className="grid w-11 place-items-center"
                      onClick={() => set({ times: times.filter((_, j) => j !== i), except: undefined })}
                    >
                      <Icon n="x" size={16} />
                    </button>
                  )}
                </span>
              ))}
              {!compact && times.length < 6 && (
                <button
                  type="button"
                  className="btn btn-line"
                  onClick={() =>
                    set({
                      times: [
                        ...times,
                        TIMES.slice(36)
                          .concat(TIMES.slice(16))
                          .find((x) => !times.includes(x)) ?? '08:00',
                      ],
                      except: undefined,
                    })
                  }
                >
                  <Icon n="plus" size={16} />
                  Încă o oră
                </button>
              )}
            </div>
          </fieldset>
          <div>
            <label className="label" htmlFor={id}>
              Durata
            </label>
            <select id={id} className="field" value={v.duration} onChange={(e) => set({ duration: +e.target.value })}>
              {opts
                .sort((a, b) => a - b)
                .map((d) => (
                  <option key={d} value={d}>
                    {d} de minute
                  </option>
                ))}
            </select>
          </div>
        </div>
      )}
      {long && !compact && (
        <fieldset>
          <legend className="label">Zilele săptămânii</legend>
          <div className="grid grid-cols-7 gap-1">
            {WEEKDAYS.map((w, i) => {
              const all = !v.weekdays?.length;
              const on = all || v.weekdays!.includes(i + 1);
              return (
                <button
                  key={w}
                  type="button"
                  aria-label={WEEKDAYS_LONG[i]}
                  aria-pressed={on}
                  className="chip justify-center px-0"
                  onClick={() => {
                    const cur = all ? [1, 2, 3, 4, 5, 6, 7] : v.weekdays!;
                    const next = on ? cur.filter((x) => x !== i + 1) : [...cur, i + 1].sort();
                    if (next.length) set({ weekdays: next.length === 7 ? undefined : next, except: undefined });
                  }}
                >
                  {w}
                </button>
              );
            })}
          </div>
        </fieldset>
      )}
      {!compact && list.length > 1 && (
        <div>
          <button type="button" className="link" aria-expanded={more} onClick={() => setMore(!more)}>
            {more ? 'Ascunde lista' : `Vezi sau elimină din cele ${units(service, active.length)}`}
          </button>
          {more && (
            <ul className="mt-2 max-h-64 space-y-1 overflow-y-auto">
              {list.map((u) => {
                const on = !v.except?.includes(u.key);
                return (
                  <li key={u.key}>
                    <label className="check">
                      <input
                        type="checkbox"
                        checked={on}
                        onChange={() => {
                          const ex = on ? [...(v.except ?? []), u.key] : v.except!.filter((x) => x !== u.key);
                          set({ except: ex.length ? ex : undefined });
                        }}
                      />
                      <span className={on ? '' : 'text-soft line-through'}>
                        {fmtDay(u.date)}
                        {u.time && `, ${u.time}`}
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          )}
          {!!v.except?.length && (
            <p className="hint">{count(v.except.length, ['zi sau oră eliminată', 'eliminate din program', 'eliminate din program'])}</p>
          )}
        </div>
      )}
      {isSession(service) && v.from && !list.length && <p className="text-rust">Programul ales nu conține nicio dată.</p>}
    </div>
  );
}
