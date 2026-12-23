import type { Metadata } from 'next';
import Link from '@/components/link';
import { notFound } from 'next/navigation';
import { Favorite } from '@/components/favorite';
import { Report } from '@/components/report';
import { Alert, Avatar, Badge, Icon, Rating } from '@/components/ui';
import { APP_NAME, IS_DEMO, publicPhoto, SITE_URL } from '@/lib/config';
import { CANCEL, count, lei, priceLabel, SERVICE, SIZE_SHORT, SPECIES } from '@/lib/domain';
import { ago, fmtMonth, fmtShort, addDays, localDay, replyTime } from '@/lib/dates';
import { readSearch, writeSearch } from '@/lib/search-params';
import { getMe, rpc, serverClient } from '@/lib/supabase-server';
import type { ListingPage, Pet } from '@/lib/types';
import { BookingPanel } from './panel';
import { Gallery, ListingMap, Share } from './gallery';
type P = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | undefined>> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { slug } = await params;
  const l = await rpc<ListingPage | null>('get_listing', { p_slug: slug });
  if (!l || l.status !== 'approved') return { title: 'Anunț indisponibil', robots: { index: false } };
  const d = `${SERVICE[l.service].name}, ${l.place?.label}. ${priceLabel(l)}. ${l.description.slice(0, 120)}`;
  return {
    title: l.title,
    description: d,
    alternates: { canonical: `${SITE_URL}/anunt/${slug}` },
    robots: l.sitter.demo ? { index: false } : undefined,
    openGraph: { title: l.title, description: d, images: l.photos[0] ? [publicPhoto(l.photos[0].path)] : [] },
  };
}
export default async function Page({ params, searchParams }: P) {
  const { slug } = await params;
  const raw = await searchParams;
  const [me, l] = await Promise.all([getMe(), rpc<ListingPage | null>('get_listing', { p_slug: slug })]);
  if (!l || !l.place || (l.sitter.demo && !IS_DEMO)) notFound();
  const s = readSearch({ ...raw, s: l.service });
  const st = l.sitter;
  const sv = SERVICE[l.service];
  const back = `/anunt/${slug}?${writeSearch(s)}`;
  let pets: Pet[] = [];
  if (me) {
    const sb = await serverClient();
    pets = ((await sb.from('pets').select('*').eq('owner_id', me.id).is('archived_at', null).order('created_at')).data ?? []) as Pet[];
  }
  const atHome = l.service === 'boarding' || l.service === 'day_care';
  const facts = [
    atHome && l.home_type && (l.home_type === 'casa' ? 'Casă' : 'Apartament'),
    atHome && (l.fenced_yard ? 'Curte împrejmuită' : null),
    atHome && (l.has_own_pets ? 'Are animale proprii' : 'Fără alte animale'),
    atHome && (l.has_children ? 'Locuiesc și copii' : 'Fără copii în locuință'),
    atHome && (l.smoke_free ? 'Nu se fumează în casă' : 'Se fumează în casă'),
    !atHome && `Se deplasează până la ${l.radius_km} km`,
    l.min_notice_hours ? `Anunț cu cel puțin ${l.min_notice_hours} ore înainte` : 'Acceptă și cereri de ultim moment',
  ].filter(Boolean) as string[];
  const prices =
    l.mode === 'GRATUIT'
      ? []
      : ([
          [sv.name + (l.duration_min ? `, ${l.duration_min} min` : ''), priceLabel(l)],
          l.long_duration_min && l.long_price_bani && [`${sv.name}, ${l.long_duration_min} min`, `${lei(l.long_price_bani)}/${sv.unit}`],
          l.extra_pet_bani && ['Fiecare animal suplimentar', `${lei(l.extra_pet_bani)}/${sv.unit}`],
          l.late_pickup_bani && l.late_pickup_after && [`Preluare după ora ${l.late_pickup_after}`, lei(l.late_pickup_bani)],
          ...l.specials.map((x) => [
            `${x.label || 'Tarif special'}, ${fmtShort(x.start_date)} – ${fmtShort(addDays(x.end_date, -1))}`,
            `${lei(x.price_bani)}/${sv.unit}`,
          ]),
        ].filter(Boolean) as [string, string][]);
  return (
    <div className="wrap pb-20 pt-4 lg:pb-0">
      {raw.loc && (
        <Link href={`/cauta?${writeSearch(s)}`} className="link mb-3 inline-flex min-h-11 items-center gap-1">
          <Icon n="left" size={18} />
          Înapoi la rezultate
        </Link>
      )}
      {l.status !== 'approved' && (
        <div className="mb-4">
          <Alert tone="wait">Previzualizare. Anunțul nu este public în acest moment.</Alert>
        </div>
      )}
      <Gallery photos={l.photos} title={l.title} />
      <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_23rem]">
        <div className="min-w-0 space-y-8">
          <div>
            <p className="font-semibold text-voronet">{sv.name}</p>
            <h1 className="my-1">{l.title}</h1>
            <p className="flex items-center gap-1 text-soft">
              <Icon n="pin" size={18} />
              {l.place.label}, zonă aproximativă
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Favorite wide id={l.id} on={l.favorite} signed={!!me} name={l.title} back={back} />
              <Share url={`${SITE_URL}/anunt/${slug}`} title={l.title} />
            </div>
          </div>
          <section className="flex gap-4">
            <Avatar name={st.first_name} photo={st.photo} size={64} />
            <div className="min-w-0">
              <h2>{st.first_name}</h2>
              <div className="my-1 flex flex-wrap items-center gap-2">
                <Rating rating={st.rating} reviews={st.reviews} />
                {st.approved && <Badge tone="good">Profil aprobat de moderator</Badge>}
                <Badge tone="info">{st.provider_type === 'profesionist' ? 'Declară: profesionist' : 'Declară: persoană particulară'}</Badge>
              </div>
              <p className="text-soft">
                {[
                  st.experience_years ? `${count(st.experience_years, ['an', 'ani', 'de ani'])} de experiență declarată` : null,
                  st.completed ? count(st.completed, ['îngrijire finalizată', 'îngrijiri finalizate', 'de îngrijiri finalizate']) : null,
                  replyTime(st.reply_minutes),
                  `calendar actualizat ${ago(st.calendar_confirmed_at)}`,
                  `membru din ${fmtMonth(localDay(st.since))}`,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
              {st.bio && <p className="pre mt-2">{st.bio}</p>}
            </div>
          </section>
          <section>
            <h2 className="mb-2">Despre {l.service === 'boarding' || l.service === 'day_care' ? 'loc și îngrijire' : 'serviciu'}</h2>
            <p className="pre">{l.description}</p>
            {st.experience_text && <p className="pre mt-3">{st.experience_text}</p>}
            <ul className="mt-4 grid gap-x-6 gap-y-1.5 sm:grid-cols-2">
              {facts.map((f) => (
                <li key={f} className="flex gap-2">
                  <Icon n="check" className="mt-0.5 text-leaf" />
                  {f}
                </li>
              ))}
            </ul>
          </section>
          <section>
            <h2 className="mb-2">Animale acceptate</h2>
            <p>
              {l.species.map((x) => (x === 'caine' ? `câini (${l.dog_sizes.map((z) => SIZE_SHORT[z]).join(', ')})` : SPECIES[x][1])).join(', ')}. Cel
              mult {count(l.max_pets, ['animal', 'animale', 'de animale'])} pe rezervare.
            </p>
          </section>
          <section>
            <h2 className="mb-2">Tarife</h2>
            {l.mode === 'GRATUIT' ? (
              <p>
                <strong className="text-leaf">Ajutor gratuit.</strong> Total 0 lei, fără suplimente.
              </p>
            ) : (
              <dl className="num divide-y divide-line">
                {prices.map(([a, b]) => (
                  <div key={a} className="flex justify-between gap-4 py-2">
                    <dt>{a}</dt>
                    <dd className="font-semibold whitespace-nowrap">{b}</dd>
                  </div>
                ))}
                <div className="flex justify-between gap-4 py-2 text-soft">
                  <dt>Comision platformă</dt>
                  <dd>0 lei</dd>
                </div>
              </dl>
            )}
          </section>
          {l.rules && (
            <section>
              <h2 className="mb-2">Reguli</h2>
              <p className="pre">{l.rules}</p>
            </section>
          )}
          <section>
            <h2 className="mb-2">Anulare: {CANCEL[l.cancel_policy].name.toLowerCase()}</h2>
            <p>{CANCEL[l.cancel_policy].text} Platforma nu încasează și nu returnează bani.</p>
          </section>
          <section>
            <h2 className="mb-2">Zona</h2>
            <ListingMap lat={l.place.lat} lon={l.place.lon} county={l.place.county} km={atHome ? 0.8 : l.radius_km} />
            <p className="hint mt-2">Cercul arată o zonă, nu adresa. Adresa se transmite numai după confirmare.</p>
          </section>
          <section>
            <h2 className="mb-3">Recenzii</h2>
            {l.reviews.length ? (
              <ul className="space-y-5">
                {l.reviews.map((r) => (
                  <li key={r.id}>
                    <p className="font-semibold">
                      {r.author} · {String(r.rating)} din 5{' '}
                      <span className="font-normal text-soft">
                        · {SERVICE[r.service].short}, {fmtMonth(localDay(r.at))}
                      </span>
                    </p>
                    {r.body && <p className="pre">{r.body}</p>}
                    <Report type="review" id={r.id} signed={!!me} back={back} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-soft">Profil nou, încă fără recenzii. Apar aici doar cele scrise după o îngrijire finalizată în aplicație.</p>
            )}
          </section>
          {l.others.length > 0 && (
            <section>
              <h2 className="mb-3">Alte servicii oferite de {st.first_name}</h2>
              <ul className="space-y-2">
                {l.others.map((o) => (
                  <li key={o.slug}>
                    <Link className="card flex justify-between gap-4 p-3 hover:border-voronet" href={`/anunt/${o.slug}`}>
                      <span>{SERVICE[o.service].name}</span>
                      <strong className={o.mode === 'GRATUIT' ? 'text-leaf' : ''}>{priceLabel(o)}</strong>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {!l.is_mine && <Report type="listing" id={l.id} userId={l.owner_id} signed={!!me} back={back} label="Raportează anunțul" />}
        </div>
        <BookingPanel
          l={l}
          me={me ? { id: me.id, adult: me.adult } : null}
          pets={pets}
          initial={s}
          rebook={raw.din_nou}
          appName={APP_NAME}
          preselect={raw.pets?.split(',')}
        />
      </div>
    </div>
  );
}
