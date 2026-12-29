'use client';
import Link from '@/components/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Report } from '@/components/report';
import { Alert, Avatar, Badge, Icon, Sheet, useAction } from '@/components/ui';
import { CANCEL, petsSummary, SERVICE, STATUS } from '@/lib/domain';
import { describe, fmtInstant } from '@/lib/dates';
import { writeSearch, readSearch } from '@/lib/search-params';
import { call, sb } from '@/lib/supabase-browser';
import type { Booking, Message, Pet } from '@/lib/types';
import { Handover, Journal, Meeting, PetsBrief, Reviews } from './care';
import { Chat } from './chat';
import { EditProposal, Terms } from './proposal';
type Dialog = '' | 'edit' | 'cancel' | 'incident' | 'noshow' | 'more';
export function BookingView({ b, me, adult, myPets, first }: { b: Booking; me: string; adult: boolean; myPets: Pet[]; first: Message[] }) {
  const router = useRouter();
  const [dlg, setDlg] = useState<Dialog>('');
  const [tab, setTab] = useState<'detalii' | 'chat'>('detalii');
  const [reason, setReason] = useState('');
  const [age, setAge] = useState(adult);
  const [urgent, setUrgent] = useState(false);
  const act = useAction();
  const [now] = useState(() => Date.now());
  const done = () => router.refresh();
  const own = b.role === 'owner';
  const partner = own ? b.sitter : b.owner;
  const st = STATUS[b.status];
  const start = Date.parse(b.starts_at);
  const soon = now > start - 864e5;
  // După trei zile de la final baza nu mai acceptă predarea; oferim ieșirea, nu un buton care dă eroare.
  const toReview = b.status === 'completed' && !b.reviews.some((r) => r.author === me);
  const missed = b.status === 'confirmed' && now > Date.parse(b.ends_at) + 3 * 864e5;
  const current = b.proposals.find((p) => p.version === b.version)!;
  const change = b.status !== 'requested' ? b.proposals.find((p) => p.kind === 'change' && p.status === 'active') : undefined;
  const pending = change ?? (b.status === 'requested' ? current : undefined);
  const prev = pending && b.proposals.find((p) => p.version < pending.version && p.status !== 'rejected');
  const mineOk = pending && (own ? pending.owner_accepted_at : pending.sitter_accepted_at);
  const policy = CANCEL[(pending ?? current).rules_snapshot.cancel_policy];
  const run = (name: string, args: Record<string, unknown>, after?: () => void) =>
    act.run(async () => {
      await call(name, { p_booking: b.id, ...args });
      setDlg('');
      setReason('');
      after?.();
      done();
    });
  const accept = () =>
    act.run(async () => {
      if (!adult) await call('declare_adult');
      await call('accept_proposal', { p_booking: b.id, p_version: pending!.version });
      done();
    });
  const search = readSearch({ s: b.service, loc: String(b.listing.place_id), locn: b.listing.place });
  const again = `/cauta?${writeSearch({ ...search, schedule: current.schedule, pets: (b.pets ?? []).map((p) => ({ species: p.species, size: p.size ?? null })) })}`;
  const rebook = `/anunt/${b.listing.slug}?din_nou=${b.id}&pets=${current.pet_ids.join(',')}`;
  const finished = own ? b.owner_finished_at : b.sitter_finished_at,
    otherFinished = own ? b.sitter_finished_at : b.owner_finished_at;
  const solo = !!finished && !otherFinished && now > Math.max(Date.parse(b.ends_at), Date.parse(finished)) + 48 * 36e5;
  const open =
    (!b.blocked && ['requested', 'confirmed', 'in_progress', 'completed', 'no_show'].includes(b.status)) ||
    ['confirmed', 'in_progress'].includes(b.status);
  const next =
    b.status === 'requested'
      ? mineOk
        ? `Ai confirmat versiunea ${b.version}. Așteptăm răspunsul de la ${partner.first_name}.`
        : (own ? b.proposals[0].sitter_accepted_at : b.proposals[0].owner_accepted_at)
          ? `${partner.first_name} a confirmat. Mai este nevoie de acordul tău.`
          : 'Discutați detaliile. Rezervarea devine valabilă după ce confirmați amândoi aceeași versiune.'
      : b.status === 'confirmed'
        ? missed
          ? 'Perioada a trecut, iar predarea nu a fost confirmată în aplicație. Închide rezervarea sau spune-ne ce s-a întâmplat la „Ai o problemă?”.'
          : soon
            ? own
              ? b.received_by_owner_at
                ? 'Ai confirmat predarea.'
                : 'Confirmă predarea când îngrijitorul a preluat animalul.'
              : 'Apasă „Am primit animalul” la predare. De atunci începe jurnalul.'
            : `Totul este stabilit. Îngrijirea începe ${fmtInstant(b.starts_at)}.`
        : b.status === 'in_progress'
          ? finished
            ? `Ai confirmat încheierea. Așteptăm răspunsul de la ${partner.first_name}.${solo ? ' Au trecut 48 de ore, poți încheia tu rezervarea.' : ' Dacă nu răspunde, poți încheia singur la 48 de ore după final.'}`
            : otherFinished
              ? `${partner.first_name} a marcat îngrijirea ca încheiată. Confirmă și tu.`
              : own
                ? `${partner.first_name} are grijă de animal. Urmărești noutățile în jurnal.`
                : 'Notează în jurnal ce s-a întâmplat. Proprietarul vede imediat.'
          : b.status === 'completed'
            ? 'Îngrijirea s-a încheiat. Lasă o recenzie și păstrează legătura pentru data viitoare.'
            : b.status === 'expired'
              ? 'Cererea nu a fost confirmată la timp. Poți trimite una nouă.'
              : b.closed_reason
                ? `Motiv: ${b.closed_reason}`
                : 'Această cerere nu mai este activă.';
  return (
    <div className="wrap pt-4 pb-6">
      <Link href={own ? '/panou' : '/panou?rol=ofer'} className="link inline-flex min-h-11 items-center gap-1">
        <Icon n="left" size={18} />
        Rezervări
      </Link>
      <header className="mb-4 flex items-start gap-3">
        <Avatar name={partner.first_name} photo={partner.photo} size={56} />
        <div className="min-w-0">
          <h1 className="!text-2xl">
            {SERVICE[b.service].name} cu {partner.first_name}
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <Badge tone={st.tone}>{st.name}</Badge>
            <span className="text-soft">{describe(b.service, current.schedule)}</span>
          </div>
        </div>
      </header>
      <div role="group" aria-label="Secțiune" className="mb-4 grid grid-cols-2 gap-2 lg:hidden">
        <button type="button" className="chip justify-center" aria-pressed={tab === 'detalii'} onClick={() => setTab('detalii')}>
          Rezervarea
        </button>
        <button type="button" className="chip justify-center" aria-pressed={tab === 'chat'} onClick={() => setTab('chat')}>
          Conversația
        </button>
      </div>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
        <div className={`${tab === 'detalii' ? '' : 'hidden'} space-y-4 lg:block`}>
          <section className="rounded-card border-2 border-voronet p-4" data-testid="pas">
            <h2 className="mb-1">
              {change ? 'Propunere de modificare' : b.status === 'requested' ? `Oferta, versiunea ${b.version}` : 'Ce urmează'}
            </h2>
            {/* Înălțime rezervată: butoanele nu se mută sub deget când cealaltă parte răspunde. */}
            <p className={`mb-3 ${b.status === 'requested' ? 'min-h-[4.8rem] sm:min-h-[3.2rem]' : ''}`}>
              {change
                ? mineOk
                  ? `Ai propus sau acceptat modificarea. Așteptăm răspunsul de la ${partner.first_name}. Până atunci rămâne valabilă rezervarea inițială.`
                  : `${partner.first_name} propune altă variantă. Rezervarea inițială rămâne valabilă până accepți.`
                : next}
            </p>
            {pending && (
              <>
                <Terms b={b} p={pending} prev={prev} />
                {!mineOk && (
                  <>
                    <p className="hint mt-3">
                      Anulare {policy.name.toLowerCase()}. {policy.text} Platforma nu încasează și nu returnează bani.
                    </p>
                    {!adult && (
                      <label className="check">
                        <input type="checkbox" checked={age} onChange={(e) => setAge(e.target.checked)} />
                        Declar că am cel puțin 18 ani
                      </label>
                    )}
                  </>
                )}
              </>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              {pending && !mineOk && (
                <button type="button" className="btn btn-main" disabled={act.busy || !age} onClick={accept}>
                  {change ? 'Acceptă modificarea' : 'Confirmă rezervarea'}
                </button>
              )}
              {change && (
                <button
                  type="button"
                  className="btn btn-line"
                  disabled={act.busy}
                  onClick={() => run('reject_change', { p_version: change.version })}
                >
                  {change.author_id === me ? 'Retrage propunerea' : 'Refuză modificarea'}
                </button>
              )}
              {b.status === 'requested' && (
                <>
                  <button type="button" className="btn btn-line" onClick={() => setDlg('edit')}>
                    Schimbă oferta
                  </button>
                  <button type="button" className="btn btn-line" onClick={() => setDlg('cancel')}>
                    {own === !b.request_id ? 'Retrage' : 'Refuză'}
                  </button>
                </>
              )}
              {b.status === 'confirmed' && soon && !missed && !(own && b.received_by_owner_at) && (
                <button type="button" className="btn btn-main" disabled={act.busy} onClick={() => run('start_care', {})}>
                  {own ? 'Am predat animalul' : 'Am primit animalul'}
                </button>
              )}
              {missed && (
                <button type="button" className="btn btn-line" onClick={() => setDlg('cancel')}>
                  Închide rezervarea
                </button>
              )}
              {b.status === 'in_progress' && own && !b.received_by_owner_at && (
                <button type="button" className="btn btn-line" disabled={act.busy} onClick={() => run('start_care', {})}>
                  Confirm predarea
                </button>
              )}
              {b.status === 'in_progress' && !finished && (
                <button
                  type="button"
                  className={`btn ${own && !otherFinished ? 'btn-line' : 'btn-main'}`}
                  disabled={act.busy}
                  onClick={() => run('finish_care', {})}
                >
                  {own ? 'Animalul este înapoi' : 'Îngrijirea s-a încheiat'}
                </button>
              )}
              {solo && (
                <button type="button" className="btn btn-main" disabled={act.busy} onClick={() => run('finish_care', { p_unilateral: true })}>
                  Încheie rezervarea
                </button>
              )}
              {own &&
                ['completed', 'expired', 'declined', 'withdrawn', 'cancelled'].includes(b.status) &&
                b.listing.status === 'approved' &&
                !(b.status === 'cancelled' && b.closed_by === b.sitter_id) && (
                  <Link className="btn btn-main" href={rebook}>
                    {b.status === 'completed' ? 'Rezervă din nou' : 'Trimite o cerere nouă'}
                  </Link>
                )}
              {own && ['cancelled', 'declined', 'expired', 'no_show', 'closed'].includes(b.status) && (
                <>
                  {
                    <Link className="btn btn-line" href={again}>
                      Caută pe altcineva
                    </Link>
                  }
                  {b.request_id ? (
                    <Link className="btn btn-line" href={`/cereri/${b.request_id}`}>
                      Redeschide cererea
                    </Link>
                  ) : (
                    <Link className="btn btn-line" href={`/cereri/nou?${again.split('?')[1]}`}>
                      Publică o cerere
                    </Link>
                  )}
                </>
              )}
            </div>
            <div className="mt-2" aria-live="polite">
              <Alert>{dlg === '' && act.error}</Alert>
            </div>
          </section>
          {/* Pasul curent stă imediat sub „Ce urmează”: jurnalul cât durează îngrijirea, recenzia după final. */}
          {toReview && <Reviews b={b} me={me} done={done} />}
          {b.status === 'in_progress' && <Journal b={b} me={me} done={done} />}
          {b.status !== 'requested' && ['confirmed', 'in_progress', 'completed'].includes(b.status) && (
            <section className="card p-4">
              <h2 className="mb-2">Înțelegerea confirmată</h2>
              <Terms b={b} p={current} />
              {b.status === 'confirmed' && !change && (
                <button type="button" className="btn btn-line mt-3" onClick={() => setDlg('edit')}>
                  Propune o modificare
                </button>
              )}
              {b.status === 'in_progress' && !change && (
                <button type="button" className="btn btn-line mt-3" onClick={() => setDlg('edit')}>
                  Propune prelungirea
                </button>
              )}
              <p className="hint mt-3">Plata se face direct între voi. Aplicația nu știe dacă și când a fost făcută.</p>
            </section>
          )}
          {b.incidents.length > 0 && (
            <section className="card p-4">
              <h2 className="mb-2">Incidente</h2>
              <ul className="space-y-2">
                {b.incidents.map((i) => (
                  <li key={i.id}>
                    <strong>{i.reason}</strong>{' '}
                    <Badge tone={i.status === 'resolved' ? 'good' : 'wait'}>{i.status === 'resolved' ? 'Rezolvat' : 'La moderator'}</Badge>
                    {i.resolution && <p className="pre">{i.resolution}</p>}
                  </li>
                ))}
              </ul>
            </section>
          )}
          {b.status !== 'in_progress' && <Journal b={b} me={me} done={done} />}
          <Handover b={b} me={me} done={done} />
          <PetsBrief b={b} />
          <Meeting b={b} me={me} done={done} />
          {!toReview && <Reviews b={b} me={me} done={done} />}
          {b.proposals.length > 1 && (
            <details className="card p-4">
              <summary className="font-semibold">Istoricul versiunilor ({b.proposals.length})</summary>
              <ul className="mt-3 space-y-3">
                {b.proposals.map((p) => (
                  <li key={p.id} className="border-t border-line pt-2">
                    <p className="num">
                      <strong>Versiunea {p.version}</strong>, {p.pricing_mode === 'GRATUIT' ? '0 lei' : `${p.total_bani / 100} lei`.replace('.', ',')}{' '}
                      <span className="text-soft">
                        ·{' '}
                        {
                          (
                            { active: 'în așteptare', accepted: 'acceptată', superseded: 'înlocuită', rejected: 'neacceptată' } as Record<
                              string,
                              string
                            >
                          )[p.status]
                        }{' '}
                        · {fmtInstant(p.created_at)}
                      </span>
                    </p>
                    <p className="text-soft">{describe(b.service, p.schedule)}</p>
                  </li>
                ))}
              </ul>
            </details>
          )}
          <div className="flex flex-wrap items-center gap-x-5">
            <Link className="link inline-flex min-h-11 items-center" href={`/anunt/${b.listing.slug}`}>
              Vezi anunțul
            </Link>
            {!own && b.partner_feedback && b.partner_feedback.n > 0 && (
              <span className="text-soft">
                Feedback despre {b.owner.first_name}: {String(b.partner_feedback.rating).replace('.', ',')} din 5 ({b.partner_feedback.n})
              </span>
            )}
            <button type="button" className="link min-h-11" onClick={() => setDlg('more')}>
              Ai o problemă?
            </button>
          </div>
        </div>
        <div className={`${tab === 'chat' ? '' : 'hidden'} lg:sticky lg:top-20 lg:block`}>
          <Chat
            id={b.id}
            me={me}
            partner={partner.first_name}
            first={first}
            open={open}
            why={b.blocked ? 'Nu mai puteți lua legătura prin aplicație.' : 'Conversația s-a închis.'}
            onChanged={done}
          />
        </div>
      </div>
      {(pending || current) && (
        <EditProposal
          b={b}
          base={pending ?? current}
          myPets={myPets}
          open={dlg === 'edit'}
          onClose={() => setDlg('')}
          onDone={() => {
            setDlg('');
            done();
          }}
        />
      )}
      <Sheet
        open={dlg === 'cancel'}
        onClose={() => setDlg('')}
        title={b.status === 'confirmed' ? 'Anulează rezervarea' : own === !b.request_id ? 'Retrage cererea' : 'Refuză cererea'}
      >
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            run('cancel_booking', { p_reason: reason });
          }}
        >
          {b.status === 'confirmed' && (
            <Alert tone="wait">
              Anulare {policy.name.toLowerCase()}. {policy.text} Aplicația nu returnează bani. Detaliile private se închid imediat.
            </Alert>
          )}
          <div>
            <label className="label" htmlFor="motiv">
              Motivul{b.status !== 'confirmed' && ' (opțional)'}
            </label>
            <textarea id="motiv" className="field" maxLength={600} value={reason} onChange={(e) => setReason(e.target.value)} />
            <p className="hint mt-1">Îl vede și {partner.first_name}.</p>
          </div>
          <Alert>{act.error}</Alert>
          <button className="btn btn-danger" disabled={act.busy || (b.status === 'confirmed' && reason.trim().length < 3)}>
            {b.status === 'confirmed' ? 'Anulează rezervarea' : 'Confirmă'}
          </button>
        </form>
      </Sheet>
      <Sheet
        open={dlg === 'more'}
        onClose={() => {
          setDlg('');
          act.setError('');
        }}
        title="Ai o problemă?"
      >
        <div className="space-y-3">
          <p>Dacă un animal sau o persoană este în pericol, sună mai întâi la 112 sau la clinica veterinară.</p>
          <div className="flex flex-col items-start gap-1">
            {['confirmed', 'in_progress', 'completed', 'cancelled', 'no_show'].includes(b.status) && (
              <button type="button" className="btn btn-line" onClick={() => setDlg('incident')}>
                Înregistrează un incident
              </button>
            )}
            {b.status === 'confirmed' && now > start + 36e5 && (
              <button type="button" className="btn btn-line" onClick={() => setDlg('noshow')}>
                {partner.first_name} nu s-a prezentat
              </button>
            )}
            {b.status === 'confirmed' && (
              <button type="button" className="btn btn-danger" onClick={() => setDlg('cancel')}>
                Anulează rezervarea
              </button>
            )}
            <Report type="booking" id={b.id} signed back={`/rezervari/${b.id}`} label={`Raportează conversația cu ${partner.first_name}`} />
            {!b.blocked && (
              <button
                type="button"
                className="link min-h-11 text-rust"
                disabled={act.busy}
                onClick={() =>
                  act.run(async () => {
                    const { error } = await sb().from('blocks').insert({ blocked_id: partner.id });
                    if (error && error.code !== '23505') throw new Error(error.message);
                    setDlg('');
                    done();
                  })
                }
              >
                Blochează pe {partner.first_name}
              </button>
            )}
          </div>
          {['confirmed', 'in_progress'].includes(b.status) && (
            <p className="hint">Dacă blochezi, rezervarea activă rămâne deschisă ca să o puteți încheia în siguranță.</p>
          )}
          <Alert>{act.error}</Alert>
        </div>
      </Sheet>
      <Sheet open={dlg === 'incident'} onClose={() => setDlg('')} title="Înregistrează un incident">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            act.run(async () => {
              const f = new FormData(e.target as HTMLFormElement);
              await call('open_case', {
                p: { kind: 'incident', booking_id: b.id, reason: String(f.get('tip')), details: reason, severity: urgent ? 'urgent' : 'normal' },
              });
              setReason('');
              setDlg('');
              done();
            });
          }}
        >
          <div>
            <label className="label" htmlFor="i-tip">
              Ce s-a întâmplat
            </label>
            <select id="i-tip" name="tip" className="field">
              {['Animal rănit sau bolnav', 'Animal pierdut', 'Persoană rănită', 'Pagubă în locuință', 'Neînțelegere despre plată', 'Altceva'].map(
                (x) => (
                  <option key={x}>{x}</option>
                ),
              )}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="i-det">
              Detalii
            </label>
            <textarea id="i-det" className="field" maxLength={3000} value={reason} onChange={(e) => setReason(e.target.value)} />
          </div>
          <label className="check">
            <input type="checkbox" checked={urgent} onChange={(e) => setUrgent(e.target.checked)} />
            Este urgent
          </label>
          <p className="hint">
            {partner.first_name} este anunțat că există un incident. Moderatorul poate citi conversația doar cu o justificare înregistrată și nu
            răspunde în timp real.
          </p>
          <Alert>{act.error}</Alert>
          <button className="btn btn-main" disabled={act.busy || reason.trim().length < 3}>
            Trimite
          </button>
        </form>
      </Sheet>
      <Sheet open={dlg === 'noshow'} onClose={() => setDlg('')} title="Neprezentare">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            run('report_no_show', { p_details: reason });
          }}
        >
          <p>Rezervarea se închide, iar un moderator analizează situația. {partner.first_name} poate trimite și versiunea sa.</p>
          <div>
            <label className="label" htmlFor="ns">
              Detalii
            </label>
            <textarea id="ns" className="field" maxLength={3000} value={reason} onChange={(e) => setReason(e.target.value)} />
          </div>
          <Alert>{act.error}</Alert>
          <button className="btn btn-danger" disabled={act.busy || !reason.trim()}>
            Semnalează neprezentarea
          </button>
        </form>
      </Sheet>
      <span className="sr-only">{petsSummary((b.pets ?? []).map((p) => ({ species: p.species, size: p.size ?? null })))}</span>
    </div>
  );
}
