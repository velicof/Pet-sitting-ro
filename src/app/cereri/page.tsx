import { Ago } from '@/components/ago';
import Link from '@/components/link';
import { Badge, Empty } from '@/components/ui';
import { RequestInfo } from '@/components/request-card';
import { SERVICE } from '@/lib/domain';
import { getMe, rpc, serverClient } from '@/lib/supabase-server';
import type { RequestBrief } from '@/lib/types';
export const metadata = { title: 'Cereri de îngrijire' };
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const q = await searchParams;
  const me = await getMe();
  const page = Math.max(1, +(q.p ?? 1) || 1);
  const intro = (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <h1>Cereri de îngrijire</h1>
      <Link className="btn btn-main" href="/cereri/nou">
        Publică o cerere
      </Link>
    </div>
  );
  if (!me)
    return (
      <div className="wrap-narrow pt-6">
        {intro}
        <Empty title="Spune ce ai nevoie și primești oferte">
          <p>Cererea ta este văzută doar de îngrijitorii cu anunț aprobat pentru serviciul cerut. Numele și adresa nu apar.</p>
          <Link className="btn btn-line" href="/cont?next=/cereri">
            Intră în cont ca să vezi cererile
          </Link>
        </Empty>
      </div>
    );
  const sb = await serverClient();
  const [r, mine] = await Promise.all([
    rpc<{ eligible: boolean; items: RequestBrief[]; total: number }>('list_care_requests', { p_service: null, p_offset: (page - 1) * 20 }),
    sb
      .from('care_requests')
      .select('id,service,status,created_at,expires_at')
      .eq('owner_id', me.id)
      .order('created_at', { ascending: false })
      .limit(10),
  ]);
  const own = (mine.data ?? []) as { id: string; service: keyof typeof SERVICE; status: string; created_at: string; expires_at: string }[];
  const label: Record<string, string> = {
    open: 'Publicată',
    matched: 'Rezolvată',
    closed: 'Închisă',
    expired: 'Expirată',
    hidden: 'Ascunsă de moderator',
  };
  return (
    <div className="wrap-narrow pt-6">
      {intro}
      {own.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-2">Cererile mele</h2>
          <ul className="space-y-2">
            {own.map((c) => (
              <li key={c.id}>
                <Link href={`/cereri/${c.id}`} className="card flex items-center justify-between gap-3 p-3 hover:border-voronet">
                  <span>
                    <strong className="block">{SERVICE[c.service].name}</strong>
                    <span className="text-soft">
                      publicată <Ago at={c.created_at} />
                    </span>
                  </span>
                  <Badge tone={c.status === 'open' ? 'good' : 'off'}>{label[c.status]}</Badge>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section>
        <h2 className="mb-2">Cereri potrivite pentru mine</h2>
        {!r.eligible ? (
          <div className="panel space-y-3">
            <p>Cererile din zonă le văd numai îngrijitorii cu un anunț publicat, ca să protejăm programul proprietarilor.</p>
            <Link className="btn btn-line" href="/anunturi">
              Creează un anunț
            </Link>
          </div>
        ) : !r.items.length ? (
          <p className="text-soft">Acum nu există cereri potrivite serviciilor și animalelor din anunțurile tale. Te anunțăm când apare una.</p>
        ) : (
          <ul className="space-y-3">
            {r.items.map((x) => (
              <li key={x.id}>
                <Link href={`/cereri/${x.id}`} data-testid="cerere" className="card block p-4 hover:border-voronet">
                  <span className="mb-1 flex flex-wrap items-center gap-2">
                    <strong className="text-lg">{SERVICE[x.service].name}</strong>
                    {x.offered && <Badge tone="info">Ai trimis o ofertă</Badge>}
                    {!x.offered && x.free_calendar && <Badge tone="good">Ești liber</Badge>}
                    {!x.offered && !x.free_calendar && <Badge tone="off">Ai calendarul ocupat</Badge>}
                  </span>
                  <RequestInfo r={x} />
                  <span className="hint">
                    la ~{String(x.km).replace('.', ',')} km, publicată <Ago at={x.created_at} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {r.total > page * 20 && (
          <Link className="btn btn-line mt-4" href={`/cereri?p=${page + 1}`}>
            Mai multe cereri
          </Link>
        )}
      </section>
    </div>
  );
}
