'use client';
import { useEffect, useState } from 'react';
import { QuoteView } from '@/components/quote';
import { ScheduleEditor } from '@/components/schedule';
import { Alert, Sheet, useAction } from '@/components/ui';
import { lei, parseLei, SERVICE, SPECIES, type Quote, type Schedule } from '@/lib/domain';
import { complete, describe } from '@/lib/dates';
import { errorText } from '@/lib/errors';
import { call, message, newKey } from '@/lib/supabase-browser';
import type { Booking, Pet, Proposal } from '@/lib/types';
export const inLei = (bani: number) => String(bani / 100).replace('.', ',');
/** Alegerea tarifului pentru o ofertă. Totalul este calculat întotdeauna de server. */
export function PriceChoice({
  keepLabel,
  value,
  onChange,
  unit,
  freeOnly = false,
  noPaid = false,
  extra = false,
}: {
  keepLabel: string | null;
  value: { mode: 'keep' | 'paid' | 'free'; unit: string; extra: string };
  onChange: (v: { mode: 'keep' | 'paid' | 'free'; unit: string; extra: string }) => void;
  unit: string;
  freeOnly?: boolean;
  noPaid?: boolean;
  extra?: boolean;
}) {
  const opts = [
    ...(keepLabel && !freeOnly ? [['keep', keepLabel]] : []),
    ...(!freeOnly && !noPaid ? [['paid', `Alt tarif pe ${unit}`]] : []),
    ['free', 'Ajutor gratuit, 0 lei'],
  ] as ['keep' | 'paid' | 'free', string][];
  return (
    <fieldset>
      <legend className="label">Tarif</legend>
      {opts.map(([k, t]) => (
        <label key={k} className="check">
          <input type="radio" name="tarif" checked={value.mode === k} onChange={() => onChange({ ...value, mode: k })} />
          {t}
        </label>
      ))}
      {value.mode === 'paid' && (
        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="tarif-u">
              Lei pe {unit}
            </label>
            <input
              id="tarif-u"
              className="field num"
              inputMode="decimal"
              value={value.unit}
              onChange={(e) => onChange({ ...value, unit: e.target.value })}
            />
          </div>
          {extra && (
            <div>
              <label className="label" htmlFor="tarif-x">
                Lei pentru fiecare animal în plus
              </label>
              <input
                id="tarif-x"
                className="field num"
                inputMode="decimal"
                value={value.extra}
                onChange={(e) => onChange({ ...value, extra: e.target.value })}
              />
            </div>
          )}
        </div>
      )}
    </fieldset>
  );
}
export function overrideOf(v: { mode: 'keep' | 'paid' | 'free'; unit: string; extra: string }): Record<string, unknown> | null {
  if (v.mode === 'keep') return {};
  if (v.mode === 'free') return { mode: 'GRATUIT' };
  const u = parseLei(v.unit),
    x = v.extra.trim() ? parseLei(v.extra) : 0;
  if (!u || u < 100 || x === null) return null;
  return { mode: 'CU_TARIF', unit_bani: u, extra_pet_bani: x };
}
export function EditProposal({
  b,
  base,
  myPets,
  open,
  onClose,
  onDone,
}: {
  b: Booking;
  base: Proposal;
  myPets: Pet[];
  open: boolean;
  onClose: () => void;
  onDone: () => void;
}) {
  return (
    <Sheet open={open} onClose={onClose} title={b.status === 'requested' ? 'Schimbă oferta' : 'Propune o modificare'}>
      <Editor b={b} base={base} myPets={myPets} onDone={onDone} />
    </Sheet>
  );
}
function Editor({ b, base, myPets, onDone }: { b: Booking; base: Proposal; myPets: Pet[]; onDone: () => void }) {
  const [sc, setSc] = useState<Schedule>(base.schedule);
  const [ids, setIds] = useState(base.pet_ids);
  const [note, setNote] = useState('');
  const first = base.quote.lines.find((l) => l.code === 'base');
  const x0 = base.quote.lines.find((l) => l.code === 'extra_pet')?.unit_bani ?? b.listing.extra_pet_bani;
  const custom = 'unit_bani' in base.override;
  const [price, setPrice] = useState({
    mode: (base.pricing_mode === 'GRATUIT' && base.override.mode === 'GRATUIT' && b.status === 'requested'
      ? 'free'
      : custom && b.status === 'requested'
        ? 'paid'
        : 'keep') as 'keep' | 'paid' | 'free',
    unit: first ? inLei(first.unit_bani) : b.listing.base_price_bani ? inLei(b.listing.base_price_bani) : '',
    extra: x0 ? inLei(x0) : '',
  });
  const [res, setRes] = useState<{ key: string; quote: Quote | null; issue: string }>({ key: '', quote: null, issue: '' });
  const [key] = useState(newKey);
  const act = useAction();
  const pets: Pet[] = b.role === 'owner' ? myPets : (b.pets ?? []);
  const o = overrideOf(price);
  const ready = complete(b.service, sc) && ids.length > 0 && !!o;
  const want = ready ? JSON.stringify([sc, ids, o]) : '';
  const latest = Math.max(...b.proposals.map((p) => p.version));
  useEffect(() => {
    if (!want) return;
    let on = true;
    const t = setTimeout(async () => {
      const [p_schedule, p_pets, p_override] = JSON.parse(want);
      try {
        const r = await call<{ quote: Quote; issue: string | null }>('preview_proposal', { p_booking: b.id, p_schedule, p_pets, p_override });
        if (on) setRes({ key: want, quote: r.quote, issue: r.issue ? errorText(r.issue) : '' });
      } catch (e) {
        if (on) setRes({ key: want, quote: null, issue: message(e) });
      }
    }, 250);
    return () => {
      on = false;
      clearTimeout(t);
    };
  }, [want, b.id]);
  const cur = res.key === want && want ? res : null;
  const durs = [b.listing.duration_min, b.listing.long_duration_min].filter((n): n is number => !!n);
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        act.run(async () => {
          await call('propose', { p_booking: b.id, p_base: latest, p_schedule: sc, p_pets: ids, p_override: o, p_note: note, p_key: key });
          onDone();
        });
      }}
    >
      <ScheduleEditor service={b.service} value={sc} onChange={setSc} durations={durs} />
      <fieldset>
        <legend className="label">Animale</legend>
        {pets.map((p) => (
          <label key={p.id} className="check">
            <input
              type="checkbox"
              checked={ids.includes(p.id)}
              onChange={(e) => setIds(e.target.checked ? [...ids, p.id] : ids.filter((i) => i !== p.id))}
            />
            {p.name}, {SPECIES[p.species][0].toLowerCase()}
          </label>
        ))}
      </fieldset>
      <PriceChoice
        value={price}
        onChange={setPrice}
        unit={SERVICE[b.service].unit}
        extra={ids.length > 1}
        keepLabel={b.status === 'requested' ? (b.listing.mode === 'GRATUIT' ? null : 'Tariful din anunț') : 'Tariful convenit'}
        freeOnly={b.budget_mode === 'DOAR_GRATUIT'}
        noPaid={!b.request_id && b.listing.mode === 'GRATUIT'}
      />
      <div>
        <label className="label" htmlFor="nota">
          Explicație (opțional)
        </label>
        <textarea id="nota" className="field" maxLength={1000} rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
      <div aria-live="polite">
        {cur?.quote && <QuoteView q={cur.quote} />}
        {cur?.issue && (
          <div className="mt-2">
            <Alert>{cur.issue}</Alert>
          </div>
        )}
        {!ready && <p className="hint">Completează programul, animalele și tariful.</p>}
      </div>
      <p className="hint">
        {b.status === 'requested'
          ? 'Oferta nouă înlocuiește versiunea curentă și anulează acordul dat pentru ea.'
          : 'Rezervarea actuală rămâne valabilă până când acceptați amândoi.'}
      </p>
      <Alert>{act.error}</Alert>
      <button className="btn btn-main w-full" disabled={act.busy || !cur?.quote || !!cur.issue}>
        Trimite propunerea
      </button>
    </form>
  );
}
export function Terms({ p, prev, b }: { p: Proposal; prev?: Proposal; b: Booking }) {
  const you = b.role;
  const ok = (at: string | null, who: 'owner' | 'sitter', name: string) => (
    <li className="flex items-center gap-2">
      <span aria-hidden="true" className={`grid size-5 place-items-center rounded-full text-xs ${at ? 'bg-leaf text-white' : 'border border-field'}`}>
        {at ? '✓' : ''}
      </span>
      {you === who ? 'Tu' : name}: {at ? 'de acord' : 'încă nu a confirmat'.replace('nu a', you === who ? 'nu ai' : 'nu a')}
    </li>
  );
  return (
    <div className="space-y-3">
      <p className="font-semibold">{describe(b.service, p.schedule)}</p>
      <p>{p.pets_snapshot.map((x) => x.name).join(', ')}</p>
      <QuoteView q={p.quote} final to={b.role === 'sitter' ? 'ție' : 'îngrijitorului'} />
      {prev && prev.total_bani !== p.total_bani && <p className="hint">Versiunea anterioară: {lei(prev.total_bani)}.</p>}
      {p.note && <p className="pre rounded-lg bg-mist px-3 py-2">{p.note}</p>}
      <ul className="space-y-1 text-[.95rem]">
        {ok(p.owner_accepted_at, 'owner', b.owner.first_name)}
        {ok(p.sitter_accepted_at, 'sitter', b.sitter.first_name)}
      </ul>
    </div>
  );
}
