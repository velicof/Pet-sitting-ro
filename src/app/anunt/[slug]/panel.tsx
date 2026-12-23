'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { PetForm } from '@/components/pet-form';
import { PetsInput } from '@/components/pets-input';
import { QuoteView } from '@/components/quote';
import { ScheduleEditor } from '@/components/schedule';
import { Alert, Sheet, useAction } from '@/components/ui';
import { CANCEL, lei, priceLabel, SPECIES, type DogSize, type PetBrief, type Quote, type Schedule } from '@/lib/domain';
import { complete, describe } from '@/lib/dates';
import { errorText } from '@/lib/errors';
import { writeSearch, type Search } from '@/lib/search-params';
import { call, message, newKey } from '@/lib/supabase-browser';
import type { ListingPage, Pet } from '@/lib/types';
const sizeOf = (kg: number | null): DogSize | null => (kg === null ? null : kg < 10 ? 'mic' : kg < 25 ? 'mediu' : kg < 45 ? 'mare' : 'foarte_mare');
const brief = (p: Pet): PetBrief => ({ species: p.species, size: p.species === 'caine' ? sizeOf(p.weight_kg) : null });
type Res = { quote: Quote | null; issue: string | null };
export function BookingPanel({
  l,
  me,
  pets,
  initial,
  rebook,
  preselect,
}: {
  l: ListingPage;
  me: { id: string; adult: boolean } | null;
  pets: Pet[];
  initial: Search;
  rebook?: string;
  appName: string;
  preselect?: string[];
}) {
  const router = useRouter();
  const draft = `mesaj:${l.slug}`;
  const durs = [l.duration_min, l.long_duration_min].filter((x): x is number => !!x);
  const [sc, setSc] = useState<Schedule>(() => ({
    ...initial.schedule,
    ...(durs.length && !durs.includes(initial.schedule.duration ?? 0) ? { duration: durs[0] } : {}),
    ...(l.service === 'day_care' && !initial.schedule.from ? { start_time: '09:00', end_time: '18:00' } : {}),
  }));
  const [guest, setGuest] = useState<PetBrief[]>(initial.pets);
  const fits = (p: Pet) => l.species.includes(p.species) && (p.species !== 'caine' || !p.weight_kg || l.dog_sizes.includes(sizeOf(p.weight_kg)!));
  const [ids, setIds] = useState<string[]>(() => {
    const pre = pets.filter((p) => preselect?.includes(p.id)).map((p) => p.id);
    if (pre.length) return pre;
    const ok = pets.filter(fits);
    if (ok.length === 1) return [ok[0].id];
    // Căutarea a cerut, de exemplu, un câine, iar proprietarul are exact unul: îl bifăm. Dacă sunt mai mulți, alege omul.
    const kinds = [...new Set(initial.pets.map((x) => x.species))];
    const same = kinds.every((k) => ok.filter((x) => x.species === k).length === initial.pets.filter((x) => x.species === k).length);
    return same ? ok.filter((x) => kinds.includes(x.species)).map((x) => x.id) : [];
  });
  const [res, setRes] = useState<Res | null>(null);
  const [resKey, setResKey] = useState('');
  const [open, setOpen] = useState(false);
  const [addPet, setAddPet] = useState(false);
  const [note, setNote] = useState(() => (typeof window === 'undefined' ? '' : (localStorage.getItem(`mesaj:${l.slug}`) ?? '')));
  const [adult, setAdult] = useState(false);
  const act = useAction();
  const [key] = useState(newKey);
  const chosen = useMemo(() => pets.filter((p) => ids.includes(p.id)), [pets, ids]);
  const list = useMemo(() => (me ? chosen.map(brief) : guest), [me, chosen, guest]);
  const ready = complete(l.service, sc) && list.length > 0;
  const want = ready ? JSON.stringify([sc, list]) : '';
  useEffect(() => {
    if (!want) return;
    let on = true;
    const t = setTimeout(async () => {
      const [p_schedule, p_pets] = JSON.parse(want);
      try {
        const r = await call<Res>('quote_listing', { p_listing: l.id, p_schedule, p_pets });
        if (on) {
          setRes(r);
          setResKey(want);
        }
      } catch (e) {
        if (on) {
          setRes({ quote: null, issue: message(e) });
          setResKey(want);
        }
      }
    }, 200);
    return () => {
      on = false;
      clearTimeout(t);
    };
  }, [want, l.id]);
  const cur = want && resKey === want ? res : null;
  const issue = cur?.issue ? (/[ .]/.test(cur.issue) ? cur.issue : errorText(cur.issue)) : '';
  const here = `/anunt/${l.slug}?${writeSearch({ ...initial, schedule: sc, pets: list })}${rebook ? `&din_nou=${rebook}` : ''}`;
  const warn = chosen.filter((p) => l.has_own_pets && (p.ok_dogs === 'nu' || p.ok_cats === 'nu')).map((p) => p.name);
  const send = () =>
    act.run(async () => {
      if (!me) {
        localStorage.setItem(draft, note);
        router.push(`/cont?next=${encodeURIComponent(here)}`);
        return;
      }
      if (adult) await call('declare_adult');
      const id = await call<string>('send_booking_request', {
        p_key: key,
        p_listing: l.id,
        p_schedule: sc,
        p_pets: ids,
        p_message: note,
        p_rebook: rebook ?? null,
      });
      localStorage.removeItem(draft);
      router.push(`/rezervari/${id}`);
    });
  if (l.is_mine)
    return (
      <aside className="panel h-fit">
        <h2 className="mb-2">Acesta este anunțul tău</h2>
        <a className="btn btn-soft" href={`/anunturi/${l.id}`}>
          Editează anunțul
        </a>
      </aside>
    );
  const can = ready && !!cur?.quote && !issue && (!me || me.adult || adult);
  const body = (
    <div className="space-y-4">
      <ScheduleEditor service={l.service} value={sc} onChange={setSc} durations={durs} closed={l.closed_days} />
      {me ? (
        <fieldset>
          <legend className="label">Animalele tale</legend>
          {pets.map((p) => (
            <label key={p.id} className="check">
              <input
                type="checkbox"
                checked={ids.includes(p.id)}
                disabled={!fits(p)}
                onChange={(e) => setIds(e.target.checked ? [...ids, p.id] : ids.filter((x) => x !== p.id))}
              />
              <span>
                {p.name}{' '}
                <span className="text-soft">
                  ({SPECIES[p.species][0].toLowerCase()}
                  {!fits(p) && ', neacceptat aici'})
                </span>
              </span>
            </label>
          ))}
          <button type="button" className="link min-h-11" onClick={() => setAddPet(true)}>
            {pets.length ? 'Adaugă alt animal' : 'Adaugă animalul tău'}
          </button>
        </fieldset>
      ) : (
        <PetsInput service={l.service} value={guest} onChange={setGuest} />
      )}
      {warn.length > 0 && (
        <Alert tone="wait">
          {warn.join(', ')} nu se înțelege cu toate animalele, iar gazda are animale proprii. Discutați înainte de confirmare.
        </Alert>
      )}
      <div>
        <label className="label" htmlFor="mesaj">
          Mesaj pentru {l.sitter.first_name}
        </label>
        <textarea
          id="mesaj"
          className="field"
          rows={3}
          maxLength={3000}
          value={note}
          placeholder="Povestește pe scurt despre animal și rutina lui."
          onChange={(e) => {
            setNote(e.target.value);
            try {
              localStorage.setItem(draft, e.target.value);
            } catch {
              /* mod privat */
            }
          }}
        />
      </div>
      <div aria-live="polite">
        {!ready ? (
          <p className="hint">Alege datele și animalul ca să vezi totalul.</p>
        ) : !cur ? (
          <p className="hint">Se calculează…</p>
        ) : (
          <>
            {cur.quote && <QuoteView q={cur.quote} />}
            {issue && (
              <div className="mt-3">
                <Alert>{issue}</Alert>
              </div>
            )}
          </>
        )}
      </div>
      {me && !me.adult && (
        <label className="check">
          <input type="checkbox" checked={adult} onChange={(e) => setAdult(e.target.checked)} />
          Declar că am cel puțin 18 ani
        </label>
      )}
      <Alert>{act.error}</Alert>
      <button type="button" className="btn btn-main w-full" disabled={!can || act.busy} onClick={send}>
        {act.busy ? 'Se trimite…' : me ? 'Trimite cererea' : 'Intră în cont și trimite'}
      </button>
      <p className="hint">
        Cererea nu te obligă. Rezervarea este valabilă după ce confirmați amândoi. Anulare {CANCEL[l.cancel_policy].name.toLowerCase()}. Plătești
        direct, fără card în aplicație.
      </p>
    </div>
  );
  const total = cur?.quote ? (cur.quote.mode === 'GRATUIT' ? 'Gratuit, 0 lei' : `${lei(cur.quote.total_bani)} în total`) : priceLabel(l);
  return (
    <>
      <aside className="hidden lg:block">
        <div className="card sticky top-20 max-h-[calc(100dvh-6rem)] overflow-y-auto p-5 shadow-lift">
          <p className={`num mb-4 text-2xl font-bold ${l.mode === 'GRATUIT' ? 'text-leaf' : ''}`}>{priceLabel(l)}</p>
          {!open && body}
        </div>
      </aside>
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-paper px-4 pb-[max(.75rem,env(safe-area-inset-bottom))] pt-3 lg:hidden">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
          <div className="min-w-0">
            <strong className="num block text-lg leading-tight">{total}</strong>
            <span className="block truncate text-sm text-soft">{describe(l.service, sc)}</span>
          </div>
          <button type="button" className="btn btn-main flex-none" onClick={() => setOpen(true)}>
            Trimite cererea
          </button>
        </div>
      </div>
      <Sheet open={open} onClose={() => setOpen(false)} title="Cererea ta">
        {body}
      </Sheet>
      <Sheet open={addPet} onClose={() => setAddPet(false)} title="Animalul tău">
        <PetForm
          quick
          onSaved={(id) => {
            setIds([...ids, id]);
            setAddPet(false);
            router.refresh();
          }}
        />
      </Sheet>
    </>
  );
}
