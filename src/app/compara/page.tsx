import Link from '@/components/link';
import { Avatar, Empty, Icon, Rating } from '@/components/ui';
import { publicPhoto } from '@/lib/config';
import { CANCEL, lei, priceLabel, SERVICE, SIZE_SHORT, SPECIES, type Quote } from '@/lib/domain';
import { ago, complete, replyTime } from '@/lib/dates';
import { errorText } from '@/lib/errors';
import { readSearch, writeSearch } from '@/lib/search-params';
import { rpc } from '@/lib/supabase-server';
import type { ListingPage } from '@/lib/types';
export const metadata = { title: 'Compară îngrijitori', robots: { index: false } };
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const raw = await searchParams;
  const s = readSearch(raw);
  const slugs = (raw.a ?? '')
    .split(',')
    .filter((x) => /^[\w-]{4,40}$/.test(x))
    .slice(0, 3);
  const q = writeSearch(s);
  const all = (await Promise.all(slugs.map((x) => rpc<ListingPage | null>('get_listing', { p_slug: x })))).filter(
    (l): l is ListingPage => !!l?.place,
  );
  const quotes = await Promise.all(
    all.map(async (l) => {
      if (!complete(s.service, s.schedule) || l.service !== s.service) return null;
      try {
        return await rpc<{ quote: Quote; issue: string | null }>('quote_listing', {
          p_listing: l.id,
          p_schedule: s.schedule,
          p_pets: s.pets.length ? s.pets : [{ species: l.species[0], size: l.dog_sizes[0] ?? null }],
        });
      } catch {
        return null;
      }
    }),
  );
  if (!all.length)
    return (
      <div className="wrap-narrow pt-6">
        <h1 className="mb-4">Compară</h1>
        <Empty title="Alege cel puțin doi îngrijitori">
          <Link className="btn btn-main" href={`/cauta?${q}`}>
            Înapoi la rezultate
          </Link>
        </Empty>
      </div>
    );
  const home = s.service === 'boarding' || s.service === 'day_care';
  const rows: [string, (l: ListingPage, i: number) => React.ReactNode][] = [
    ['Tarif', (l) => <strong className={l.mode === 'GRATUIT' ? 'text-leaf' : ''}>{priceLabel(l)}</strong>],
    [
      'Total pentru datele tale',
      (l, i) => {
        const x = quotes[i];
        return x ? (
          <>
            <strong>{lei(x.quote.total_bani)}</strong>
            {x.issue && <span className="block text-rust">{errorText(x.issue)}</span>}
          </>
        ) : (
          'Alege datele'
        );
      },
    ],
    ['Zonă', (l) => l.place!.label],
    ['Recenzii', (l) => <Rating rating={l.sitter.rating} reviews={l.sitter.reviews} />],
    ['Răspuns', (l) => replyTime(l.sitter.reply_minutes)?.replace('răspunde de obicei ', '') ?? 'fără date încă'],
    ['Calendar', (l) => `actualizat ${ago(l.sitter.calendar_confirmed_at)}`],
    ['Experiență declarată', (l) => (l.sitter.experience_years ? `${l.sitter.experience_years} ani` : 'nu a precizat')],
    [
      'Animale',
      (l) => l.species.map((x) => (x === 'caine' ? `câini (${l.dog_sizes.map((z) => SIZE_SHORT[z]).join(', ')})` : SPECIES[x][1])).join(', '),
    ],
    ...(home
      ? ([
          [
            'Locuință',
            (l) =>
              [
                l.home_type,
                l.fenced_yard && 'curte împrejmuită',
                l.has_own_pets ? 'are animale' : 'fără alte animale',
                l.has_children && 'copii în casă',
              ]
                .filter(Boolean)
                .join(', '),
          ],
        ] as [string, (l: ListingPage) => React.ReactNode][])
      : []),
    ['Anulare', (l) => CANCEL[l.cancel_policy].name],
  ];
  return (
    <div className="wrap pt-4">
      <Link href={`/cauta?${q}`} className="link mb-2 inline-flex min-h-11 items-center gap-1">
        <Icon n="left" size={18} />
        Înapoi la rezultate
      </Link>
      <h1 className="mb-4">Compară îngrijitori</h1>
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Tabel de comparație">
        <table className="num w-full min-w-150 border-collapse text-left align-top">
          <caption className="sr-only">Comparație pentru {SERVICE[s.service].name}</caption>
          <thead>
            <tr>
              <td className="w-36" />
              {all.map((l) => (
                <th key={l.id} scope="col" className="min-w-48 p-2 align-top font-normal">
                  {l.photos[0] && <img src={publicPhoto(l.photos[0].path, true)} alt="" className="mb-2 h-28 w-full rounded-lg object-cover" />}
                  <span className="flex items-center gap-2">
                    <Avatar name={l.sitter.first_name} photo={l.sitter.photo} size={34} />
                    <strong>{l.sitter.first_name}</strong>
                  </span>
                  <Link className="link" href={`/anunt/${l.slug}?${q}`}>
                    {l.title}
                  </Link>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(([t, f]) => (
              <tr key={t} className="border-t border-line">
                <th scope="row" className="py-3 pr-3 align-top font-semibold">
                  {t}
                </th>
                {all.map((l, i) => (
                  <td key={l.id} className="p-2 py-3 align-top">
                    {f(l, i)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
