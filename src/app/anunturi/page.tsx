import Link from '@/components/link';
import { Badge, Icon, SERVICE_ICON } from '@/components/ui';
import { publicPhoto } from '@/lib/config';
import { LISTING_STATUS, priceLabel, SERVICE, type Mode, type Service } from '@/lib/domain';
import { getMe, serverClient } from '@/lib/supabase-server';
import { NewListing } from './new';
export const metadata = { title: 'Ofer îngrijire' };
type Row = {
  id: string;
  service: Service;
  status: string;
  title: string;
  pricing_mode: Mode | null;
  base_price_bani: number | null;
  needs_review: boolean;
  listing_photos: { path: string; position: number }[];
};
export default async function Page() {
  const me = await getMe();
  if (!me)
    return (
      <div className="wrap-narrow pt-8">
        <h1 className="mb-3">Oferă îngrijire în zona ta</h1>
        <p className="mb-5 text-lg">
          Tu alegi serviciile, zilele și dacă ajuți gratuit sau contra cost. Platforma nu oprește nimic, iar banii ajung direct la tine.
        </p>
        <ol className="mb-6 list-decimal space-y-2 pl-5">
          <li>Creezi un cont și un anunț pentru fiecare serviciu.</li>
          <li>Un moderator verifică anunțul.</li>
          <li>Primești cereri doar pentru zilele libere din calendar.</li>
        </ol>
        <Link className="btn btn-main" href="/cont?nou=1&next=/anunturi">
          Creează un cont gratuit
        </Link>
      </div>
    );
  const sb = await serverClient();
  const { data } = await sb
    .from('listings')
    .select('id,service,status,title,pricing_mode,base_price_bani,needs_review,listing_photos(path,position)')
    .eq('owner_id', me.id)
    .order('created_at');
  const all = (data ?? []) as Row[];
  const live = all.filter((l) => l.status !== 'archived'),
    old = all.filter((l) => l.status === 'archived');
  const item = (l: Row) => {
    const st = LISTING_STATUS[l.status];
    const ph = [...l.listing_photos].sort((a, b) => a.position - b.position)[0];
    return (
      <li key={l.id}>
        <Link href={`/anunturi/${l.id}`} className="card flex items-center gap-4 p-3 hover:border-voronet">
          {ph ? (
            <img src={publicPhoto(ph.path, true)} alt="" className="size-20 flex-none rounded-lg object-cover" />
          ) : (
            <span className="grid size-20 flex-none place-items-center rounded-lg bg-haze text-voronet">
              <Icon n={SERVICE_ICON[l.service]} size={28} />
            </span>
          )}
          <span className="min-w-0 flex-1">
            <strong className="line-clamp-2">{l.title || SERVICE[l.service].name}</strong>
            <span className="block text-soft">
              {SERVICE[l.service].short}
              {l.pricing_mode && `, ${priceLabel({ mode: l.pricing_mode, base_price_bani: l.base_price_bani, service: l.service })}`}
            </span>
            <Badge tone={st.tone}>{st.name}</Badge>
          </span>
          <Icon n="right" className="text-soft" />
        </Link>
      </li>
    );
  };
  return (
    <div className="wrap-narrow pt-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h1>Ofer îngrijire</h1>
        {live.length > 0 && (
          <div className="flex flex-wrap gap-2">
            <Link className="btn btn-line" href="/calendar">
              <Icon n="cal" />
              Calendar
            </Link>
            <Link className="btn btn-line" href="/cereri">
              <Icon n="list" />
              Cereri din zonă
            </Link>
          </div>
        )}
      </div>
      {live.length > 0 && <ul className="mb-8 space-y-3">{live.map(item)}</ul>}
      <h2 className="mb-1">{live.length ? 'Adaugă alt serviciu' : 'Ce fel de îngrijire oferi?'}</h2>
      <p className="mb-3 text-soft">Fiecare serviciu are propriul anunț și propriul tarif. Calendarul este comun.</p>
      <NewListing />
      {old.length > 0 && (
        <details className="mt-8">
          <summary className="py-2 font-semibold">Arhivate ({old.length})</summary>
          <ul className="mt-2 space-y-3">{old.map(item)}</ul>
        </details>
      )}
    </div>
  );
}
