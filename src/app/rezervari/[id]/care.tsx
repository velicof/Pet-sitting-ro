'use client';
import { useState } from 'react';
import { DateField } from '@/components/calendar';
import { PhotoButton, PrivatePhoto, upload } from '@/components/photos';
import { Alert, Badge, Icon, Sheet, useAction } from '@/components/ui';
import { CHECKS, count, ENTRY, SPECIES } from '@/lib/domain';
import { fmtInstant, fmtInstantDay, fmtTime, localDay, TIMES } from '@/lib/dates';
import { call, newKey } from '@/lib/supabase-browser';
import type { Booking } from '@/lib/types';
type P = { b: Booking; me: string; done: () => void };
export function Meeting({ b, me, done }: P) {
  const [open, setOpen] = useState(false);
  const [d, setD] = useState<string>();
  const [t, setT] = useState('18:00');
  const [mode, setMode] = useState('in_persoana');
  const [place, setPlace] = useState('');
  const act = useAction();
  const m = b.meeting;
  const live = ['requested', 'confirmed'].includes(b.status);
  if (!live && !m) return null;
  const answer = (yes: boolean) =>
    act.run(async () => {
      await call('answer_meeting', { p_meeting: m!.id, p_accept: yes });
      done();
    });
  return (
    <section className="card p-4">
      <h2 className="mb-2">Întâlnire de cunoaștere</h2>
      {m ? (
        <div className="mb-3 space-y-2">
          <p>
            <strong>{fmtInstant(m.starts_at)}</strong>, {m.mode === 'video' ? 'apel video' : m.place_text}
          </p>
          <Badge tone={m.status === 'accepted' ? 'good' : 'wait'}>
            {m.status === 'accepted' ? 'Acceptată' : m.proposed_by === me ? 'Așteaptă răspuns' : 'Propunere nouă'}
          </Badge>
          {live && (
            <div className="flex flex-wrap gap-2">
              {m.status === 'proposed' && m.proposed_by !== me && (
                <button type="button" className="btn btn-main" disabled={act.busy} onClick={() => answer(true)}>
                  Accept întâlnirea
                </button>
              )}
              <button type="button" className="btn btn-line" onClick={() => setOpen(true)}>
                Altă oră
              </button>
              <button type="button" className="btn btn-line" disabled={act.busy} onClick={() => answer(false)}>
                {m.status === 'proposed' && m.proposed_by !== me ? 'Nu pot' : 'Renunță'}
              </button>
            </div>
          )}
        </div>
      ) : (
        <p className="mb-3 text-soft">Vedeți-vă înainte, într-un loc public sau prin apel video. Întâlnirea nu confirmă rezervarea.</p>
      )}
      {!m && live && (
        <button type="button" className="btn btn-line" onClick={() => setOpen(true)}>
          Propune o întâlnire
        </button>
      )}
      <Alert>{!open && act.error}</Alert>
      {live && (
        <details className="mt-3">
          <summary className="py-2 font-semibold text-voronet">
            Ce discutați ({b.checks.length} din {Object.keys(CHECKS).length})
          </summary>
          {Object.entries(CHECKS).map(([k, l]) => (
            <label key={k} className="check">
              <input
                type="checkbox"
                checked={b.checks.includes(k)}
                disabled={act.busy}
                onChange={(e) => {
                  const on = e.target.checked;
                  act.run(async () => {
                    await call('toggle_meeting_check', { p_booking: b.id, p_item: k, p_on: on });
                    done();
                  });
                }}
              />
              {l}
            </label>
          ))}
        </details>
      )}
      <Sheet open={open} onClose={() => setOpen(false)} title="Propune o întâlnire">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            act.run(async () => {
              await call('propose_meeting', { p_booking: b.id, p_date: d, p_time: t, p_mode: mode, p_place: place });
              setOpen(false);
              done();
            });
          }}
        >
          <DateField label="Ziua" single from={d} to={d} placeholder="Alege ziua" onChange={(x) => setD(x)} />
          <div>
            <label className="label" htmlFor="m-ora">
              Ora
            </label>
            <select id="m-ora" className="field num" value={t} onChange={(e) => setT(e.target.value)}>
              {TIMES.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </div>
          <fieldset>
            <legend className="label">Cum</legend>
            <label className="check">
              <input type="radio" name="mod" checked={mode === 'in_persoana'} onChange={() => setMode('in_persoana')} />
              Față în față
            </label>
            <label className="check">
              <input type="radio" name="mod" checked={mode === 'video'} onChange={() => setMode('video')} />
              Apel video, stabilit în conversație
            </label>
          </fieldset>
          {mode === 'in_persoana' && (
            <div>
              <label className="label" htmlFor="m-loc">
                Loc public
              </label>
              <input
                id="m-loc"
                className="field"
                maxLength={200}
                placeholder="ex. intrarea în Parcul Moghioroș"
                value={place}
                onChange={(e) => setPlace(e.target.value)}
              />
              <p className="hint mt-1">Nu scrie aici adresa de acasă.</p>
            </div>
          )}
          <Alert>{act.error}</Alert>
          <button className="btn btn-main w-full" disabled={!d || act.busy}>
            Trimite propunerea
          </button>
        </form>
      </Sheet>
    </section>
  );
}
export function Handover({ b, done }: P) {
  const h = b.handover;
  const own = b.role === 'owner';
  const home = b.service === 'boarding' || b.service === 'day_care';
  const mineAddress = home ? !own : own;
  const [edit, setEdit] = useState(false);
  const [f, setF] = useState({
    address: h?.address ?? '',
    phone: (own ? h?.owner_phone : h?.sitter_phone) ?? '',
    emergency_plan: h?.emergency_plan ?? '',
    notes: h?.notes ?? '',
  });
  const act = useAction();
  if (!h || !b.private_open) return null;
  const active = b.status !== 'completed';
  const row = (l: string, v: string, tel = false) => (
    <div>
      <dt className="text-soft">{l}</dt>
      <dd className="pre font-medium">
        {v ? (
          tel ? (
            <a className="link" href={`tel:${v.replace(/[^+\d]/g, '')}`}>
              {v}
            </a>
          ) : (
            v
          )
        ) : (
          'Necompletat'
        )}
      </dd>
    </div>
  );
  return (
    <section className="card p-4" data-testid="predare">
      <h2 className="mb-1">Predare și urgențe</h2>
      <p className="hint mb-3">Văzute doar de voi doi, până la 48 de ore după final.</p>
      <dl className="space-y-2">
        {row(home ? 'Adresa gazdei' : 'Adresa proprietarului', h.address)}
        {row(`Telefon ${b.owner.first_name}`, h.owner_phone, true)}
        {row(`Telefon ${b.sitter.first_name}`, h.sitter_phone, true)}
        {row('Plan de urgență', h.emergency_plan)}
        {row('Detalii de predare', h.notes)}
      </dl>
      {active && (
        <button
          type="button"
          className="btn btn-line mt-3"
          onClick={() => {
            setF({ address: h.address, phone: own ? h.owner_phone : h.sitter_phone, emergency_plan: h.emergency_plan, notes: h.notes });
            setEdit(true);
          }}
        >
          Completează datele mele
        </button>
      )}
      {b.pets?.map(
        (p) =>
          p.private && (
            <details key={p.id} className="mt-2 border-t border-line pt-2">
              <summary className="py-2 font-semibold">Fișa lui {p.name}</summary>
              <dl className="space-y-2">
                {(
                  [
                    ['Îngrijire', p.private.care_instructions],
                    ['Rutină', p.routine],
                    ['Ce nu are voie', p.private.restrictions],
                    ['Alergii', p.private.allergies],
                    ['Riscuri cunoscute', p.known_risks],
                    ['Veterinar', p.private.vet_name],
                  ] as const
                )
                  .filter(([, v]) => v)
                  .map(([l, v]) => (
                    <div key={l}>{row(l, v)}</div>
                  ))}
                {p.private.vet_phone && row('Telefon veterinar', p.private.vet_phone, true)}
                {p.private.emergency_phone &&
                  row(`Contact de urgență${p.private.emergency_name ? `, ${p.private.emergency_name}` : ''}`, p.private.emergency_phone, true)}
              </dl>
            </details>
          ),
      )}
      <Sheet open={edit} onClose={() => setEdit(false)} title="Predare și urgențe">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            act.run(async () => {
              const p: Record<string, string> = { phone: f.phone };
              if (mineAddress) p.address = f.address;
              if (own) {
                p.emergency_plan = f.emergency_plan;
                p.notes = f.notes;
              }
              await call('save_handover', { p_booking: b.id, p });
              setEdit(false);
              done();
            });
          }}
        >
          {mineAddress && (
            <div>
              <label className="label" htmlFor="h-adr">
                Adresa
              </label>
              <input id="h-adr" className="field" maxLength={300} value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} />
            </div>
          )}
          <div>
            <label className="label" htmlFor="h-tel">
              Telefonul meu
            </label>
            <input id="h-tel" type="tel" className="field" maxLength={30} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
          </div>
          {own && (
            <>
              <div>
                <label className="label" htmlFor="h-urg">
                  Plan de urgență
                </label>
                <textarea
                  id="h-urg"
                  className="field"
                  maxLength={1500}
                  value={f.emergency_plan}
                  placeholder="Pe cine sună, la ce clinică merge și cine decide dacă nu răspunzi."
                  onChange={(e) => setF({ ...f, emergency_plan: e.target.value })}
                />
              </div>
              <div>
                <label className="label" htmlFor="h-not">
                  Detalii de predare
                </label>
                <textarea id="h-not" className="field" maxLength={1500} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} />
              </div>
            </>
          )}
          <p className="hint">Nu scrie coduri de interfon, alarmă sau acces. Transmite-le direct.</p>
          <Alert>{act.error}</Alert>
          <button className="btn btn-main w-full" disabled={act.busy}>
            Salvează
          </button>
        </form>
      </Sheet>
    </section>
  );
}
const KINDS = ['hrana', 'apa', 'plimbare', 'litiera', 'joaca', 'medicatie', 'observatie', 'problema'];
export function Journal({ b, done }: P) {
  const [kind, setKind] = useState('hrana');
  const [note, setNote] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);
  const [key, setKey] = useState(newKey);
  const [zoom, setZoom] = useState('');
  const act = useAction();
  const list = b.journal ?? [];
  const write = b.role === 'sitter' && b.status === 'in_progress';
  if (!list.length && !write) return null;
  const sum = KINDS.map((k) => [k, list.filter((e) => e.kind === k).length] as const).filter(([, n]) => n);
  const photos = list.filter((e) => e.photo_path).length;
  return (
    <section className="card p-4" data-testid="jurnal">
      <h2 className="mb-1">Jurnal de îngrijire</h2>
      {sum.length > 0 && (
        <p className="mb-3 text-soft">
          {sum.map(([k, n]) => `${ENTRY[k].toLowerCase()} ${n}`).join(', ')}
          {photos > 0 && `, ${count(photos, ['fotografie', 'fotografii', 'de fotografii'])}`}
        </p>
      )}
      {write && (
        <form
          className="mb-4 space-y-3 rounded-lg bg-mist p-3"
          onSubmit={(e) => {
            e.preventDefault();
            act.run(async () => {
              await call('add_care_entry', { p_booking: b.id, p_key: key, p_kind: kind, p_note: note, p_photo: photo });
              setNote('');
              setPhoto(null);
              setKey(newKey());
              done();
            });
          }}
        >
          <fieldset>
            <legend className="label">Ce notezi</legend>
            <div className="flex flex-wrap gap-2">
              {KINDS.map((k) => (
                <button key={k} type="button" className="chip" aria-pressed={kind === k} onClick={() => setKind(k)}>
                  {ENTRY[k]}
                </button>
              ))}
            </div>
          </fieldset>
          <div>
            <label className="label" htmlFor="j-nota">
              Detalii {['observatie', 'problema'].includes(kind) ? '' : '(opțional)'}
            </label>
            <textarea id="j-nota" rows={2} className="field" maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <PhotoButton
              busy={act.busy}
              label={photo ? 'Schimbă fotografia' : 'Fotografie'}
              onFile={(f) => act.run(async () => setPhoto(await upload(f, 'journal', b.id)))}
            />
            {photo && <PrivatePhoto path={photo} alt="Fotografie adăugată" className="size-14 rounded-lg object-cover" />}
            <button className="btn btn-main ml-auto" disabled={act.busy || (['observatie', 'problema'].includes(kind) && !note.trim())}>
              Adaugă în jurnal
            </button>
          </div>
          <Alert>{act.error}</Alert>
        </form>
      )}
      <ol className="space-y-3">
        {[...list].reverse().map((e) => (
          <li key={e.id} className="flex gap-3 border-t border-line pt-3">
            <time dateTime={e.created_at} className="num w-14 flex-none text-sm text-soft">
              {fmtTime(e.created_at)}
              <span className="block">{fmtInstantDay(e.created_at).split(', ').at(-1)}</span>
            </time>
            <div className="min-w-0">
              <strong className={e.kind === 'problema' ? 'text-rust' : ''}>{ENTRY[e.kind]}</strong>
              {e.note && <p className="pre">{e.note}</p>}
              {e.photo_path && (
                <button type="button" className="mt-1 block" aria-label="Deschide fotografia" onClick={() => setZoom(e.photo_path!)}>
                  <PrivatePhoto
                    path={e.photo_path}
                    alt={`Fotografie, ${ENTRY[e.kind].toLowerCase()}`}
                    className="h-40 w-52 rounded-lg object-cover"
                  />
                </button>
              )}
            </div>
          </li>
        ))}
      </ol>
      <Sheet open={!!zoom} onClose={() => setZoom('')} title="Fotografie">
        {zoom && <PrivatePhoto size="full" path={zoom} alt="Fotografie din jurnal" className="max-h-[70dvh] w-full object-contain" />}
      </Sheet>
    </section>
  );
}
export function PetsBrief({ b }: { b: Booking }) {
  if (b.role !== 'sitter' || !b.pets || b.status !== 'requested') return null;
  const yn: Record<string, string> = { da: 'da', nu: 'nu', necunoscut: 'nu se știe' };
  const year = +localDay(b.starts_at).slice(0, 4);
  return (
    <section className="card p-4">
      <h2 className="mb-2">Animalele</h2>
      {b.pets.map((p) => (
        <div key={p.id} className="flex gap-3 border-t border-line py-3 first-of-type:border-0">
          {p.photo_path ? (
            <PrivatePhoto path={p.photo_path} alt={p.name} className="size-20 flex-none rounded-lg object-cover" />
          ) : (
            <span className="grid size-20 flex-none place-items-center rounded-lg bg-haze text-voronet">
              <Icon n="paw" size={28} />
            </span>
          )}
          <div>
            <strong>{p.name}</strong>
            <p className="text-soft">
              {[
                SPECIES[p.species][0],
                p.breed,
                p.weight_kg && `${String(p.weight_kg).replace('.', ',')} kg`,
                p.birth_year && count(Math.max(0, year - p.birth_year), ['an', 'ani', 'de ani']),
              ]
                .filter(Boolean)
                .join(', ')}
            </p>
            {p.temperament && <p className="pre">{p.temperament}</p>}
            <p className="text-[.95rem]">
              Câini: {yn[p.ok_dogs]} · Pisici: {yn[p.ok_cats]} · Copii: {yn[p.ok_kids]}
            </p>
            {p.known_risks && (
              <p className="pre">
                <strong>Atenție:</strong> {p.known_risks}
              </p>
            )}
            {p.routine && <p className="pre text-[.95rem]">{p.routine}</p>}
          </div>
        </div>
      ))}
    </section>
  );
}
export function Reviews({ b, me, done }: P) {
  const [n, setN] = useState(0);
  const [text, setText] = useState('');
  const [now] = useState(() => Date.now());
  const act = useAction();
  if (b.status !== 'completed') return null;
  const mine = b.reviews.find((r) => r.author === me),
    theirs = b.reviews.find((r) => r.author !== me);
  const partner = b.role === 'owner' ? b.sitter.first_name : b.owner.first_name;
  const late = !!b.completed_at && Date.parse(b.completed_at) < now - 14 * 864e5;
  return (
    <section className="card p-4">
      <h2 className="mb-2">Recenzii</h2>
      {mine ? (
        <div className="mb-3">
          <p className="font-semibold">Recenzia ta: {mine.rating} din 5</p>
          <p className="pre">{mine.body}</p>
          {!mine.published && <p className="hint">Se publică după ce răspunde și {partner} sau după 14 zile.</p>}
        </div>
      ) : late ? (
        <p className="text-soft">Fereastra de 14 zile pentru recenzii s-a încheiat.</p>
      ) : (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            act.run(async () => {
              await call('submit_review', { p_booking: b.id, p_rating: n, p_body: text });
              done();
            });
          }}
        >
          <fieldset>
            <legend className="label">Cum a fost cu {partner}?</legend>
            <div className="flex gap-1">
              {[1, 2, 3, 4, 5].map((i) => (
                <label
                  key={i}
                  className="relative grid size-11 cursor-pointer place-items-center rounded-lg has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-voronet"
                >
                  <input
                    type="radio"
                    name="nota"
                    className="absolute inset-0 cursor-pointer opacity-0"
                    checked={n === i}
                    onChange={() => setN(i)}
                    aria-label={`${i} din 5`}
                  />
                  <Icon n="star" size={30} fill={i <= n} className={i <= n ? 'text-[#b97a00]' : 'text-field'} />
                </label>
              ))}
            </div>
          </fieldset>
          <div>
            <label className="label" htmlFor="rec">
              Câteva detalii
            </label>
            <textarea id="rec" className="field" maxLength={1500} value={text} onChange={(e) => setText(e.target.value)} />
          </div>
          <p className="hint">
            {b.role === 'owner'
              ? 'Va fi publică pe profilul îngrijitorului. Nu scrie adrese sau telefoane.'
              : 'O văd numai proprietarul și îngrijitorii cărora le trimite cereri, ca notă medie. Nu scrie date personale.'}
          </p>
          <Alert>{act.error}</Alert>
          <button className="btn btn-main" disabled={!n || act.busy}>
            Trimite recenzia
          </button>
        </form>
      )}
      {theirs && (
        <div className="mt-3 border-t border-line pt-3">
          <p className="font-semibold">
            {partner}: {theirs.rating} din 5
          </p>
          <p className="pre">{theirs.body}</p>
        </div>
      )}
    </section>
  );
}
