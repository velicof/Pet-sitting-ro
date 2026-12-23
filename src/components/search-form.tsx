'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { SERVICE, SERVICES, type Service } from '@/lib/domain';
import { convert, writeSearch, type Search } from '@/lib/search-params';
import { PetsInput } from './pets-input';
import { PlaceInput } from './place-input';
import { ScheduleEditor } from './schedule';
import { Boot, Icon, SERVICE_ICON } from './ui';
export function SearchForm({ initial, onDone }: { initial: Search; onDone?: () => void }) {
  const router = useRouter();
  const [s, setS] = useState(initial);
  const [miss, setMiss] = useState(false);
  const [going, setGoing] = useState(false);
  const service = (x: Service) =>
    setS({ ...s, service: x, schedule: convert(s.schedule, x), pets: x === 'walking' ? s.pets.filter((p) => p.species === 'caine') : s.pets });
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (!s.place) {
          setMiss(true);
          (e.currentTarget.querySelector('[role=combobox]') as HTMLElement)?.focus();
          return;
        }
        setGoing(true);
        router.push(`/cauta?${writeSearch({ ...s, page: 1 })}`);
        onDone?.();
        setTimeout(() => setGoing(false), 1500);
      }}
      className="space-y-4"
    >
      <Boot>
        <fieldset>
          <legend className="sr-only">Serviciul</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {SERVICES.map((x) => (
              <button
                key={x}
                type="button"
                aria-pressed={s.service === x}
                onClick={() => service(x)}
                className="chip min-h-14 justify-start gap-2 text-left leading-tight last:col-span-2 sm:min-h-20 sm:flex-col sm:items-start sm:justify-center sm:last:col-span-1"
              >
                <Icon n={SERVICE_ICON[x]} />
                {SERVICE[x].short}
              </button>
            ))}
          </div>
          <p className="hint mt-2">{SERVICE[s.service].hint}.</p>
        </fieldset>
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <PlaceInput
              value={s.placeLabel}
              id={s.place}
              invalid={miss && !s.place}
              onChange={(id, l) => {
                setS((c) => ({ ...c, place: id, placeLabel: l }));
                if (id) setMiss(false);
              }}
            />
            {miss && !s.place && (
              <p role="alert" className="mt-1 text-rust">
                Alege un loc din listă.
              </p>
            )}
          </div>
          <ScheduleEditor compact service={s.service} value={s.schedule} onChange={(schedule) => setS((c) => ({ ...c, schedule }))} />
        </div>
        <PetsInput service={s.service} value={s.pets} onChange={(pets) => setS({ ...s, pets })} />
        <button className="btn btn-main w-full text-lg sm:w-auto sm:px-8" disabled={going}>
          <Icon n="search" />
          {going ? 'Se caută…' : 'Caută îngrijitori'}
        </button>
      </Boot>
    </form>
  );
}
