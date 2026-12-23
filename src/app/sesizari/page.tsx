import Link from '@/components/link';
import { Badge, Empty } from '@/components/ui';
import { fmtInstant } from '@/lib/dates';
import { requireMe, serverClient } from '@/lib/supabase-server';
export const metadata = { title: 'Sesizările mele' };
export default async function Page() {
  const me = await requireMe('/sesizari');
  const sb = await serverClient();
  const { data } = await sb
    .from('cases')
    .select('id,kind,reason,details,status,resolution,created_at')
    .eq('reporter_id', me.id)
    .order('created_at', { ascending: false })
    .limit(50);
  const kind: Record<string, string> = { report: 'Raport', incident: 'Incident', appeal: 'Contestație' };
  return (
    <div className="wrap-narrow pt-6">
      <h1 className="mb-5">Sesizările mele</h1>
      {!data?.length ? (
        <Empty title="Nicio sesizare">
          <p>Raportezi un anunț, o recenzie sau o conversație direct din pagina ei.</p>
        </Empty>
      ) : (
        <ul className="space-y-3">
          {data.map((c) => (
            <li key={c.id} className="card p-4">
              <div className="flex flex-wrap items-center gap-2">
                <strong>
                  {kind[c.kind]}: {c.reason}
                </strong>
                <Badge tone={c.status === 'resolved' ? 'good' : 'wait'}>
                  {c.status === 'resolved' ? 'Rezolvată' : c.status === 'in_review' ? 'În analiză' : 'Primită'}
                </Badge>
              </div>
              <p className="hint">{fmtInstant(c.created_at)}</p>
              {c.details && <p className="pre mt-1">{c.details}</p>}
              {c.resolution && (
                <p className="pre mt-3 rounded-lg bg-mist p-3">
                  <strong>Răspuns:</strong> {c.resolution}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
      <p className="mt-5">
        <Link className="link" href="/contestatie">
          Contestă o decizie de moderare
        </Link>
      </p>
    </div>
  );
}
