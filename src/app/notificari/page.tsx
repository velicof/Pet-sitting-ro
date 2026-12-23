import { Ago } from '@/components/ago';
import Link from '@/components/link';
import { Empty } from '@/components/ui';
import { requireMe, serverClient } from '@/lib/supabase-server';
import { MarkAll } from './mark';
export const metadata = { title: 'Notificări' };
export default async function Page() {
  const me = await requireMe('/notificari');
  const sb = await serverClient();
  const { data } = await sb
    .from('notifications')
    .select('id,title,body,href,read_at,created_at')
    .eq('user_id', me.id)
    .order('id', { ascending: false })
    .limit(60);
  return (
    <div className="wrap-narrow pt-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1>Notificări</h1>
        {data?.some((n) => !n.read_at) && <MarkAll />}
      </div>
      {!data?.length ? (
        <Empty title="Nimic nou">
          <p>Aici apar cererile, mesajele și schimbările din rezervări.</p>
        </Empty>
      ) : (
        <ul className="divide-y divide-line border-y border-line">
          {data.map((n) => (
            <li key={n.id}>
              <Link href={n.href} className={`flex gap-3 px-2 py-3 hover:bg-mist ${n.read_at ? '' : 'bg-haze/60'}`}>
                <span aria-hidden="true" className={`mt-2 size-2.5 flex-none rounded-full ${n.read_at ? '' : 'bg-voronet'}`} />
                <span>
                  <strong className={n.read_at ? 'font-semibold' : 'font-bold'}>
                    {n.title}
                    {!n.read_at && <span className="sr-only"> (necitită)</span>}
                  </strong>
                  <span className="block">{n.body}</span>
                  <span className="hint">
                    <Ago at={n.created_at} />
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-4">
        <Link className="link" href="/setari">
          Setări pentru e-mail
        </Link>
      </p>
    </div>
  );
}
