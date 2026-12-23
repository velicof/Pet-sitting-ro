import Link from '@/components/link';
import { PrivatePhoto } from '@/components/photos';
import { Empty, Icon } from '@/components/ui';
import { SPECIES } from '@/lib/domain';
import { requireMe, serverClient } from '@/lib/supabase-server';
import type { Pet } from '@/lib/types';
export const metadata = { title: 'Animalele mele' };
export default async function Page() {
  const me = await requireMe('/animale');
  const sb = await serverClient();
  const { data } = await sb.from('pets').select('*').eq('owner_id', me.id).is('archived_at', null).order('created_at');
  const list = (data ?? []) as Pet[];
  return (
    <div className="wrap-narrow pt-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h1>Animalele mele</h1>
        {list.length > 0 && (
          <Link className="btn btn-main" href="/animale/nou">
            <Icon n="plus" />
            Adaugă
          </Link>
        )}
      </div>
      {!list.length ? (
        <Empty title="Adaugă primul animal">
          <p>Fișa lui ajută îngrijitorul să știe dacă se potrivesc. Poți începe doar cu numele și greutatea.</p>
          <Link className="btn btn-main" href="/animale/nou">
            Adaugă un animal
          </Link>
        </Empty>
      ) : (
        <ul className="space-y-3">
          {list.map((p) => (
            <li key={p.id}>
              <Link href={`/animale/${p.id}`} className="card flex items-center gap-4 p-3 hover:border-voronet">
                {p.photo_path ? (
                  <PrivatePhoto path={p.photo_path} alt="" className="size-16 rounded-lg object-cover" />
                ) : (
                  <span className="grid size-16 place-items-center rounded-lg bg-haze text-voronet">
                    <Icon n="paw" size={28} />
                  </span>
                )}
                <span>
                  <strong className="block text-lg">{p.name}</strong>
                  <span className="text-soft">
                    {SPECIES[p.species][0]}
                    {p.weight_kg ? `, ${String(p.weight_kg).replace('.', ',')} kg` : ''}
                    {p.breed && `, ${p.breed}`}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
