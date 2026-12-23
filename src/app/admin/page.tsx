import Link from '@/components/link';
import { COUNTIES } from '@/lib/counties';
import { rpc } from '@/lib/supabase-server';
import { Cases, Listings, Profiles, Requests, ReviewsQueue } from './queues';
import { ACTION } from './istoric';
import { Metrics, type M } from './metrics';
import { addDays, today } from '@/lib/dates';
import { fmtInstant } from '@/lib/dates';
import { IS_DEMO } from '@/lib/config';
import { SERVICE, SERVICES } from '@/lib/domain';
const TABS = [
  ['anunturi', 'Anunțuri'],
  ['profiluri', 'Profiluri'],
  ['cereri', 'Cereri'],
  ['recenzii', 'Recenzii'],
  ['cazuri', 'Cazuri'],
  ['statistici', 'Statistici'],
  ['istoric', 'Istoric'],
  ['erori', 'E-mail și erori'],
] as const;
type Audit = { id: number; action: string; entity: string; entity_id: string; reason: string; actor: string | null; created_at: string };
type Err = {
  email_pending: number;
  email_failed: number;
  email_sent: number;
  last_errors: { id: number; attempts: number; last_error: string; next_attempt_at: string }[];
};
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const q = await searchParams;
  const tab = TABS.find(([k]) => k === q.t)?.[0] ?? 'anunturi';
  const county = COUNTIES.some(([c]) => c === q.judet) ? q.judet! : '';
  const to = /^\d{4}-\d{2}-\d{2}$/.test(q.la ?? '') ? q.la! : today();
  const from = /^\d{4}-\d{2}-\d{2}$/.test(q.de ?? '') ? q.de! : addDays(to, -29);
  const service = SERVICES.find((s) => s === q.s) ?? '';
  const demo = q.demo ? q.demo === '1' : false;
  const data =
    tab === 'statistici'
      ? await rpc<M>('admin_metrics', { p_from: from, p_to: to, p_county: county || null, p_service: service || null, p_demo: demo })
      : await rpc<unknown>('mod_queue', { p_tab: tab, p_county: county || null });
  return (
    <div className="wrap pt-6">
      <h1 className="mb-4">Moderare</h1>
      <nav aria-label="Secțiuni moderare" className="mb-4 flex flex-wrap gap-2">
        {TABS.map(([k, t]) => (
          <Link
            key={k}
            href={`/admin?t=${k}${county ? `&judet=${county}` : ''}`}
            data-on={tab === k}
            aria-current={tab === k ? 'page' : undefined}
            className="chip"
          >
            {t}
          </Link>
        ))}
      </nav>
      {!['istoric', 'erori'].includes(tab) && (
        <form className="mb-6 flex flex-wrap items-end gap-3">
          <input type="hidden" name="t" value={tab} />
          <div>
            <label className="label" htmlFor="judet">
              Județ
            </label>
            <select id="judet" name="judet" className="field" defaultValue={county}>
              <option value="">Toate</option>
              {COUNTIES.map(([c, n]) => (
                <option key={c} value={c}>
                  {n}
                </option>
              ))}
            </select>
          </div>
          {tab === 'statistici' && (
            <>
              <div>
                <label className="label" htmlFor="s">
                  Serviciu
                </label>
                <select id="s" name="s" className="field" defaultValue={service}>
                  <option value="">Toate</option>
                  {SERVICES.map((s) => (
                    <option key={s} value={s}>
                      {SERVICE[s].name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="de">
                  De la
                </label>
                <input id="de" type="date" name="de" className="field" defaultValue={from} />
              </div>
              <div>
                <label className="label" htmlFor="la">
                  Până la
                </label>
                <input id="la" type="date" name="la" className="field" defaultValue={to} />
              </div>
              <div>
                <label className="label" htmlFor="demo">
                  Date
                </label>
                <select id="demo" name="demo" className="field" defaultValue={demo ? '1' : '0'}>
                  <option value="0">Doar reale</option>
                  <option value="1">Doar demo</option>
                </select>
              </div>
            </>
          )}
          <button className="btn btn-line">Aplică</button>
        </form>
      )}
      {tab === 'anunturi' && <Listings rows={data as never} />}
      {tab === 'profiluri' && <Profiles rows={data as never} />}
      {tab === 'cereri' && <Requests rows={data as never} />}
      {tab === 'recenzii' && <ReviewsQueue rows={data as never} />}
      {tab === 'cazuri' && <Cases rows={data as never} />}
      {tab === 'statistici' && (
        <>
          {IS_DEMO && !demo && (
            <p className="mb-4 rounded-lg bg-sun-soft px-3 py-2">
              Conturile demo sunt excluse din datele reale. Pentru a le vedea separat, alege „Doar demo”.
            </p>
          )}
          <Metrics m={data as M} />
        </>
      )}
      {tab === 'istoric' && (
        <ul className="divide-y divide-line">
          {(data as Audit[]).map((a) => (
            <li key={a.id} className="py-3">
              <p>
                <strong>{ACTION[a.action] ?? a.action}</strong>{' '}
                <span className="text-soft">
                  nr. {a.entity_id?.slice(0, 8)} · {a.actor ?? 'sistem'} · {fmtInstant(a.created_at)}
                </span>
              </p>
              {a.reason && <p>{a.reason}</p>}
            </li>
          ))}
        </ul>
      )}
      {tab === 'erori' &&
        (() => {
          const e = data as Err;
          return (
            <div>
              <dl className="mb-5 flex flex-wrap gap-8">
                {[
                  ['Trimise', e.email_sent],
                  ['În așteptare', e.email_pending],
                  ['Oprite după 8 încercări', e.email_failed],
                ].map(([l, n]) => (
                  <div key={l}>
                    <dt className="text-soft">{l}</dt>
                    <dd className="num text-2xl font-bold">{n}</dd>
                  </div>
                ))}
              </dl>
              <ul className="divide-y divide-line">
                {e.last_errors.map((x) => (
                  <li key={x.id} className="py-2">
                    Mesaj {x.id}, {x.attempts} încercări: {x.last_error} <span className="text-soft">(din nou {fmtInstant(x.next_attempt_at)})</span>
                  </li>
                ))}
              </ul>
              {!e.last_errors.length && <p className="text-soft">Nu există erori de trimitere.</p>}
            </div>
          );
        })()}
    </div>
  );
}
