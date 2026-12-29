'use client';
import Link from '@/components/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { QuoteView } from '@/components/quote';
import { Report } from '@/components/report';
import { RequestInfo } from '@/components/request-card';
import { Alert, Avatar, Badge, Rating, useAction } from '@/components/ui';
import { lei, SERVICE, STATUS, type Quote } from '@/lib/domain';
import { fmtInstant, replyTime } from '@/lib/dates';
import { errorText } from '@/lib/errors';
import { writeSearch } from '@/lib/search-params';
import { call, message, newKey } from '@/lib/supabase-browser';
import type { Offer, RequestPage } from '@/lib/types';
import { inLei, overrideOf, PriceChoice } from '../../rezervari/[id]/proposal';
export function OwnerRequest({ r }: { r: RequestPage }) {
  const router = useRouter();
  const act = useAction();
  const [sort, setSort] = useState('pret');
  const live = r
    .offers!.filter((o) => ['requested', 'confirmed', 'in_progress', 'completed'].includes(o.status))
    .sort((a, b) => (sort === 'pret' ? a.total_bani - b.total_bani : (b.sitter.rating ?? 0) - (a.sitter.rating ?? 0)));
  const old = r.offers!.filter((o) => !live.includes(o));
  const label: Record<string, string> = {
    open: 'Publicată',
    matched: 'Rezolvată',
    closed: 'Închisă',
    expired: 'Expirată',
    hidden: 'Ascunsă de moderator',
  };
  const status = (a: string) =>
    act.run(async () => {
      await call('set_request_status', { p_id: r.id, p_action: a });
      router.refresh();
    });
  const search = `/cauta?${writeSearch({ service: r.service, schedule: r.schedule!, place: r.place_id ?? null, placeLabel: r.place, pets: r.pets.map((p) => ({ species: p.species, size: p.size })) })}`;
  const card = (o: Offer) => (
    <li key={o.booking_id} className="card p-4" data-testid="oferta">
      <div className="flex items-start gap-3">
        <Avatar name={o.sitter.first_name} photo={o.sitter.photo} size={52} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <strong className="text-lg">{o.sitter.first_name}</strong>
            <strong className={`num text-xl ${o.mode === 'GRATUIT' ? 'text-leaf' : ''}`}>
              {o.mode === 'GRATUIT' ? 'Gratuit, 0 lei' : lei(o.total_bani)}
            </strong>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Rating rating={o.sitter.rating} reviews={o.sitter.reviews} />
            {o.sitter.approved && <Badge tone="good">Profil aprobat</Badge>}
            {o.status !== 'requested' && <Badge tone={STATUS[o.status].tone}>{STATUS[o.status].name}</Badge>}
          </div>
          <p className="text-soft">{[o.place, replyTime(o.sitter.reply_minutes)].filter(Boolean).join(' · ')}</p>
        </div>
      </div>
      {o.message && <p className="pre my-3 rounded-lg bg-mist px-3 py-2">{o.message}</p>}
      <details className="my-2">
        <summary className="py-1.5 font-semibold text-voronet">Calculul ofertei</summary>
        <div className="mt-2">
          <QuoteView q={o.quote} final to="îngrijitorului" />
        </div>
      </details>
      <div className="flex flex-wrap gap-2">
        <Link className="btn btn-main" href={`/rezervari/${o.booking_id}`}>
          {o.status === 'requested' ? 'Discută și alege' : 'Deschide rezervarea'}
        </Link>
        <Link className="btn btn-line" href={`/anunt/${o.listing_slug}`}>
          Vezi anunțul
        </Link>
      </div>
    </li>
  );
  return (
    <div className="wrap-narrow pt-6">
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <h1>{SERVICE[r.service].name}</h1>
        <Badge tone={r.status === 'open' ? 'good' : 'off'}>{label[r.status]}</Badge>
      </div>
      <div className="panel mb-6">
        <RequestInfo r={r} />
        {r.pet_names && <p className="mt-2">Pentru {r.pet_names.join(', ')}</p>}
        {r.description && <p className="pre mt-2">{r.description}</p>}
        {r.status === 'open' && <p className="hint mt-2">Vizibilă până {fmtInstant(r.expires_at)}.</p>}
      </div>
      {r.status === 'hidden' && (
        <div className="mb-5">
          <Alert>
            Un moderator a ascuns cererea.{' '}
            <Link className="font-semibold underline" href="/contestatie">
              Contestă decizia
            </Link>
          </Alert>
        </div>
      )}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2>Oferte primite ({live.length})</h2>
        {live.length > 1 && (
          <label className="flex items-center gap-2">
            <span className="sr-only">Ordonează ofertele</span>
            <select className="chip" value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="pret">Total crescător</option>
              <option value="nota">Recenzii</option>
            </select>
          </label>
        )}
      </div>
      {live.length ? (
        <ul className="space-y-3">{live.map(card)}</ul>
      ) : (
        <p className="text-soft">
          {r.status === 'open'
            ? 'Îngrijitorii potriviți din zonă au fost anunțați. Primești un mesaj la fiecare ofertă.'
            : 'Nu există oferte active.'}
        </p>
      )}
      {old.length > 0 && <p className="mt-3 text-soft">{old.length === 1 ? 'O ofertă s-a închis.' : `${old.length} oferte s-au închis.`}</p>}
      <div className="mt-6 flex flex-wrap gap-2">
        {r.status === 'open' && (
          <>
            <Link className="btn btn-line" href={search}>
              Caută și direct
            </Link>
            <button type="button" className="btn btn-danger" disabled={act.busy} onClick={() => status('close')}>
              Închide cererea
            </button>
          </>
        )}
        {['expired', 'closed', 'matched'].includes(r.status) && !live.some((o) => o.status !== 'requested') && (
          <button type="button" className="btn btn-main" disabled={act.busy} onClick={() => status('reopen')}>
            Redeschide cererea
          </button>
        )}
      </div>
      <div className="mt-3">
        <Alert>{act.error}</Alert>
      </div>
    </div>
  );
}
export function SitterRequest({ r, adult: isAdult, id }: { r: RequestPage; adult: boolean; id: string }) {
  const router = useRouter();
  const act = useAction();
  const ls = r.my_listings ?? [];
  const [lid, setLid] = useState(ls[0]?.id ?? '');
  const l = ls.find((x) => x.id === lid);
  const only = r.budget_mode === 'DOAR_GRATUIT';
  const [price, setPrice] = useState({
    mode: (only || l?.mode === 'GRATUIT' ? 'free' : 'keep') as 'keep' | 'paid' | 'free',
    unit: l?.base_price_bani ? inLei(l.base_price_bani) : '',
    extra: l?.extra_pet_bani ? inLei(l.extra_pet_bani) : '',
  });
  const [text, setText] = useState('');
  const [adult, setAdult] = useState(isAdult);
  const [key] = useState(newKey);
  const [res, setRes] = useState<{ key: string; q: Quote | null; err: string }>({ key: '', q: null, err: '' });
  const base = overrideOf(price);
  const o = base && price.mode === 'keep' ? { mode: l?.mode } : base;
  const want = o && lid && !r.closed ? JSON.stringify([lid, o]) : '';
  useEffect(() => {
    if (!want) return;
    let on = true;
    const t = setTimeout(async () => {
      const [p_listing, p_override] = JSON.parse(want);
      try {
        const x = await call<{ quote: Quote }>('preview_offer', { p_request: id, p_listing, p_override });
        if (on) setRes({ key: want, q: x.quote, err: '' });
      } catch (e) {
        if (on)
          setRes({
            key: want,
            q: null,
            err: /Durata aleasă/.test(message(e))
              ? 'Cererea are altă durată decât anunțul tău. Alege „Alt tarif” și scrie prețul pentru durata cerută, sau oferă ajutor gratuit.'
              : message(e),
          });
      }
    }, 250);
    return () => {
      on = false;
      clearTimeout(t);
    };
  }, [want, id]);
  if (r.closed)
    return (
      <div className="wrap-narrow pt-8">
        <h1 className="mb-3">Cererea s-a închis</h1>
        <p className="mb-5">Proprietarul a ales deja pe cineva sau a retras cererea.</p>
        <Link className="btn btn-main" href="/cereri">
          Vezi alte cereri
        </Link>
      </div>
    );
  const cur = res.key === want ? res : null;
  const over = r.budget_mode === 'BUGET' && cur?.q && cur.q.total_bani > (r.budget_bani ?? 0);
  return (
    <div className="wrap-narrow pt-6">
      <h1 className="mb-3">{SERVICE[r.service].name}</h1>
      <div className="panel mb-6">
        <RequestInfo r={r} />
        {r.description && <p className="pre mt-2">{r.description}</p>}
        {r.owner_feedback && r.owner_feedback.n > 0 && (
          <p className="mt-2 text-soft">
            Proprietarul are nota {String(r.owner_feedback.rating).replace('.', ',')} din {r.owner_feedback.n}{' '}
            {r.owner_feedback.n === 1 ? 'evaluare' : 'evaluări'}.
          </p>
        )}
      </div>
      {r.my_booking ? (
        <div className="space-y-3">
          <Alert tone="good">Ai trimis o ofertă. Discutați în conversație.</Alert>
          <Link className="btn btn-main" href={`/rezervari/${r.my_booking}`}>
            Deschide conversația
          </Link>
        </div>
      ) : (
        <form
          className="space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            act.run(async () => {
              if (!isAdult) await call('declare_adult');
              const b = await call<string>('send_offer', { p_key: key, p_request: id, p_listing: lid, p_override: o, p_message: text });
              router.push(`/rezervari/${b}`);
            });
          }}
        >
          <h2>Oferta ta</h2>
          {r.issue && <Alert tone="wait">{errorText(r.issue)}</Alert>}
          {ls.length > 1 && (
            <div>
              <label className="label" htmlFor="anunt">
                Anunțul folosit
              </label>
              <select id="anunt" className="field" value={lid} onChange={(e) => setLid(e.target.value)}>
                {ls.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.title}
                  </option>
                ))}
              </select>
            </div>
          )}
          <PriceChoice
            value={price}
            onChange={setPrice}
            unit={SERVICE[r.service].unit}
            freeOnly={only}
            extra={r.pets.length > 1}
            keepLabel={l?.mode === 'CU_TARIF' ? 'Tariful din anunțul meu' : null}
          />
          {only && <p className="hint">Proprietarul caută numai ajutor gratuit.</p>}
          <div aria-live="polite">
            {cur?.q && <QuoteView q={cur.q} />}
            {over && (
              <div className="mt-2">
                <Alert>Oferta depășește bugetul de {lei(r.budget_bani!)}.</Alert>
              </div>
            )}
            <Alert>{cur?.err}</Alert>
          </div>
          <div>
            <label className="label" htmlFor="msg">
              Mesaj
            </label>
            <textarea
              id="msg"
              className="field"
              maxLength={3000}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="De ce te potrivești și ce vrei să afli."
            />
            <p className="hint mt-1">Ceilalți îngrijitori nu văd oferta sau mesajul tău.</p>
          </div>
          {!isAdult && (
            <label className="check">
              <input type="checkbox" checked={adult} onChange={(e) => setAdult(e.target.checked)} />
              Declar că am cel puțin 18 ani
            </label>
          )}
          <Alert>{act.error}</Alert>
          <button className="btn btn-main w-full sm:w-auto" disabled={act.busy || !cur?.q || !!over || !!r.issue || !adult}>
            Trimite oferta
          </button>
        </form>
      )}
      <div className="mt-6">
        <Report type="request" id={id} signed back={`/cereri/${id}`} label="Raportează cererea" />
      </div>
    </div>
  );
}
