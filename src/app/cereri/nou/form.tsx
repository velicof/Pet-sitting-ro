'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { PetForm } from '@/components/pet-form';
import { PlaceInput } from '@/components/place-input';
import { ScheduleEditor } from '@/components/schedule';
import { Alert, Icon, SERVICE_ICON, Sheet, useAction } from '@/components/ui';
import { parseLei, SERVICE, SERVICES, SPECIES } from '@/lib/domain';
import { complete, describe } from '@/lib/dates';
import { convert, type Search } from '@/lib/search-params';
import { call, newKey } from '@/lib/supabase-browser';
import type { Pet } from '@/lib/types';
export function NewRequest({ initial, pets, adult: isAdult }: { initial: Search; pets: Pet[]; adult: boolean }) {
  const router = useRouter();
  const [s, setS] = useState(initial);
  const [ids, setIds] = useState<string[]>(pets.length === 1 ? [pets[0].id] : []);
  const [budget, setBudget] = useState('');
  const [sum, setSum] = useState('');
  const [text, setText] = useState('');
  const [adult, setAdult] = useState(isAdult);
  const [add, setAdd] = useState(false);
  const [key] = useState(newKey);
  const act = useAction();
  const fit = pets.filter((p) => s.service !== 'walking' || p.species === 'caine');
  const sel = ids.filter((i) => fit.some((p) => p.id === i));
  const money = parseLei(sum);
  const miss = [
    !s.place && 'zona',
    !complete(s.service, s.schedule) && 'programul',
    !sel.length && 'animalul',
    !budget && 'bugetul',
    budget === 'BUGET' && (!money || money < 100) && 'suma',
    !adult && 'declarația de vârstă',
  ].filter(Boolean);
  return (
    <div className="wrap-narrow pt-6">
      <h1 className="mb-1">Publică o cerere</h1>
      <p className="mb-6 text-soft">Primești oferte, le compari și alegi tu. Este gratuit.</p>
      <form
        className="space-y-6"
        onSubmit={(e) => {
          e.preventDefault();
          act.run(async () => {
            if (!isAdult) await call('declare_adult');
            const id = await call<string>('create_care_request', {
              p_key: key,
              p: {
                service: s.service,
                place_id: s.place,
                radius_km: 5,
                schedule: s.schedule,
                pet_ids: sel,
                budget_mode: budget,
                budget_bani: budget === 'BUGET' ? money : null,
                description: text,
              },
            });
            router.push(`/cereri/${id}`);
          });
        }}
      >
        <fieldset>
          <legend className="label">Ce fel de îngrijire</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {SERVICES.map((x) => (
              <button
                key={x}
                type="button"
                className="chip min-h-13 justify-start text-left"
                aria-pressed={s.service === x}
                onClick={() => setS({ ...s, service: x, schedule: convert(s.schedule, x) })}
              >
                <Icon n={SERVICE_ICON[x]} />
                {SERVICE[x].name}
              </button>
            ))}
          </div>
        </fieldset>
        <PlaceInput
          id={s.place}
          value={s.placeLabel}
          onChange={(place, placeLabel) => setS((c) => ({ ...c, place, placeLabel }))}
          hint="Cartierul este suficient. Nu scrie strada."
        />
        <ScheduleEditor service={s.service} value={s.schedule} onChange={(schedule) => setS((c) => ({ ...c, schedule }))} />
        <fieldset>
          <legend className="label">Pentru cine</legend>
          {fit.map((p) => (
            <label key={p.id} className="check">
              <input
                type="checkbox"
                checked={ids.includes(p.id)}
                onChange={(e) => setIds(e.target.checked ? [...ids, p.id] : ids.filter((i) => i !== p.id))}
              />
              {p.name}, {SPECIES[p.species][0].toLowerCase()}
            </label>
          ))}
          <button type="button" className="link min-h-11" onClick={() => setAdd(true)}>
            {pets.length ? 'Adaugă alt animal' : 'Adaugă animalul tău'}
          </button>
        </fieldset>
        <fieldset>
          <legend className="label">Buget</legend>
          {[
            ['DOAR_GRATUIT', 'Doar ajutor gratuit', 'Primești numai oferte de 0 lei.'],
            ['BUGET', 'Am un buget maxim', 'Pentru toată perioada, nu pe zi.'],
            ['BUGET_DESCHIS', 'Buget deschis', 'Fiecare îngrijitor îți propune tariful lui.'],
          ].map(([k, t, h]) => (
            <label key={k} className="check items-start">
              <input type="radio" name="buget" className="mt-0.5" checked={budget === k} onChange={() => setBudget(k)} />
              <span>
                {t}
                <span className="hint block">{h}</span>
              </span>
            </label>
          ))}
          {budget === 'BUGET' && (
            <div className="mt-2">
              <label className="label" htmlFor="suma">
                Cel mult, în lei
              </label>
              <input id="suma" className="field num sm:w-48" inputMode="decimal" value={sum} onChange={(e) => setSum(e.target.value)} />
            </div>
          )}
        </fieldset>
        <div>
          <label className="label" htmlFor="desc">
            Detalii (opțional)
          </label>
          <textarea id="desc" className="field" maxLength={1500} value={text} onChange={(e) => setText(e.target.value)} />
          <p className="hint mt-1">Nu scrie adresa, telefonul sau că locuința rămâne goală.</p>
        </div>
        <section className="panel" aria-label="Ce devine vizibil">
          <h2 className="mb-2">Ce văd îngrijitorii</h2>
          <p>
            {SERVICE[s.service].name}, {s.placeLabel || 'zona aleasă'}.{' '}
            {['boarding', 'day_care'].includes(s.service)
              ? describe(s.service, s.schedule)
              : 'În listă apar doar luna și durata. Datele exacte le vede numai cine deschide cererea și poate oferi serviciul.'}
          </p>
          <p className="mt-2 text-soft">
            Nu apar numele tău, adresa, telefonul, numele animalului și fișa medicală. Cererea expiră singură după cel mult 14 zile sau la începutul
            perioadei.
          </p>
        </section>
        {!isAdult && (
          <label className="check">
            <input type="checkbox" checked={adult} onChange={(e) => setAdult(e.target.checked)} />
            Declar că am cel puțin 18 ani
          </label>
        )}
        {miss.length > 0 && <p className="hint">Mai lipsesc: {miss.join(', ')}.</p>}
        <Alert>{act.error}</Alert>
        <button className="btn btn-main w-full sm:w-auto" disabled={miss.length > 0 || act.busy}>
          {act.busy ? 'Se publică…' : 'Publică cererea'}
        </button>
      </form>
      <Sheet open={add} onClose={() => setAdd(false)} title="Animalul tău">
        <PetForm
          quick
          onSaved={(id) => {
            setIds([...ids, id]);
            setAdd(false);
            router.refresh();
          }}
        />
      </Sheet>
    </div>
  );
}
