import Link from '@/components/link';
import { Favorite } from '@/components/favorite';
import { Empty, Icon } from '@/components/ui';
import { publicPhoto } from '@/lib/config';
import { priceLabel, SERVICE, type Mode, type Service } from '@/lib/domain';
import { requireMe, serverClient } from '@/lib/supabase-server';
import { RemoveSearch } from './remove';
export const metadata = { title: 'Favorite și căutări' };
type Fav = {
  listing_id: string;
  listings: {
    id: string;
    slug: string;
    title: string;
    service: Service;
    pricing_mode: Mode;
    base_price_bani: number | null;
    places: { label: string } | null;
    listing_photos: { path: string; position: number }[];
  } | null;
};
export default async function Page() {
  const me = await requireMe('/favorite');
  const sb = await serverClient();
  const [{ data: f }, { data: s }] = await Promise.all([
    sb
      .from('favorites')
      .select('listing_id,listings(id,slug,title,service,pricing_mode,base_price_bani,places(label),listing_photos(path,position))')
      .eq('user_id', me.id)
      .order('created_at', { ascending: false })
      .limit(100),
    sb.from('saved_searches').select('id,label,query').eq('user_id', me.id).order('created_at', { ascending: false }).limit(50),
  ]);
  const favs = (f ?? []) as unknown as Fav[];
  const gone = favs.filter((x) => !x.listings).length;
  return (
    <div className="wrap-narrow pt-6">
      <h1 className="mb-5">Favorite și căutări</h1>
      <section className="mb-8">
        <h2 className="mb-3">Îngrijitori favoriți</h2>
        {!favs.length ? (
          <Empty title="Niciun favorit încă">
            <p>Apasă inima de pe un anunț ca să îl găsești repede aici.</p>
            <Link className="btn btn-main" href="/">
              Caută îngrijitori
            </Link>
          </Empty>
        ) : (
          <ul className="space-y-3">
            {favs.map(({ listings: l }) => {
              if (!l) return null;
              const p = [...l.listing_photos].sort((a, b) => a.position - b.position)[0];
              return (
                <li key={l.id} className="card relative flex items-center gap-4 p-3">
                  {p ? (
                    <img src={publicPhoto(p.path, true)} alt="" className="size-20 flex-none rounded-lg object-cover" />
                  ) : (
                    <span className="grid size-20 flex-none place-items-center rounded-lg bg-haze text-voronet">
                      <Icon n="paw" />
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <Link href={`/anunt/${l.slug}`} className="line-clamp-2 font-semibold after:absolute after:inset-0">
                      {l.title}
                    </Link>
                    <span className="block text-soft">
                      {SERVICE[l.service].short}, {l.places?.label}
                    </span>
                    <strong className={l.pricing_mode === 'GRATUIT' ? 'text-leaf' : ''}>
                      {priceLabel({ mode: l.pricing_mode, base_price_bani: l.base_price_bani, service: l.service })}
                    </strong>
                  </span>
                  <span className="relative z-10">
                    <Favorite id={l.id} on signed name={l.title} back="/favorite" />
                  </span>
                </li>
              );
            })}
          </ul>
        )}
        {gone > 0 && (
          <p className="hint mt-2">
            {gone === 1 ? 'Un anunț favorit nu mai este' : `${gone} anunțuri favorite nu mai sunt`} disponibil{gone > 1 && 'e'}.
          </p>
        )}
      </section>
      <section>
        <h2 className="mb-1">Căutări salvate</h2>
        <p className="hint mb-3">Te anunțăm când apare un anunț nou potrivit.</p>
        {!s?.length ? (
          <p className="text-soft">Nu ai salvat nicio căutare.</p>
        ) : (
          <ul className="space-y-2">
            {s.map((x) => (
              <li key={x.id} className="card flex items-center justify-between gap-3 p-2 pl-4">
                <Link className="link" href={`/cauta?${x.query}`}>
                  {x.label}
                </Link>
                <RemoveSearch id={x.id} label={x.label} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
