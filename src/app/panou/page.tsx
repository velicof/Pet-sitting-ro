import Link from '@/components/link';
import { Avatar, Badge, Empty, Icon } from '@/components/ui';
import { lei, SERVICE, STATUS } from '@/lib/domain';
import { fmtInstantDay } from '@/lib/dates';
import { requireMe, rpc, serverClient } from '@/lib/supabase-server';
import type { BookingRow } from '@/lib/types';
export const metadata = { title: 'Rezervări' };
type Req = { id: string; service: keyof typeof SERVICE; status: string; starts_at: string; expires_at: string };
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const q = await searchParams;
  const me = await requireMe('/panou');
  const role = q.rol === 'ofer' ? 'sitter' : 'owner';
  const old = q.vechi === '1';
  const page = Math.max(1, +(q.p ?? 1) || 1);
  const sb = await serverClient();
  const [r, reqs] = await Promise.all([
    rpc<{ total: number; items: BookingRow[] }>('my_bookings', { p_role: role, p_scope: old ? 'old' : 'active', p_offset: (page - 1) * 20 }),
    role === 'owner' && !old
      ? sb
          .from('care_requests')
          .select('id,service,status,starts_at,expires_at')
          .eq('owner_id', me.id)
          .eq('status', 'open')
          .order('created_at', { ascending: false })
      : { data: [] },
  ]);
  const requests = (reqs.data ?? []) as Req[];
  const url = (p: Record<string, string | number | undefined>) =>
    `/panou?${new URLSearchParams(
      Object.entries({ rol: role === 'sitter' ? 'ofer' : undefined, vechi: old ? 1 : undefined, ...p })
        .filter(([, v]) => v !== undefined)
        .map(([k, v]) => [k, String(v)]),
    )}`;
  const pages = Math.ceil(r.total / 20);
  return (
    <div className="wrap-narrow pt-6">
      <h1 className="mb-4">Rezervări</h1>
      <nav aria-label="Rol" className="mb-3 grid grid-cols-2 gap-2">
        {(
          [
            ['owner', 'Caut îngrijire', undefined],
            ['sitter', 'Ofer îngrijire', 'ofer'],
          ] as const
        ).map(([k, t, v]) => (
          <Link
            key={k}
            href={url({ rol: v, p: undefined, vechi: undefined })}
            aria-current={role === k ? 'page' : undefined}
            data-on={role === k}
            className="chip justify-center"
          >
            {t}
          </Link>
        ))}
      </nav>
      <nav aria-label="Perioadă" className="mb-5 flex gap-5 border-b border-line">
        {(
          [
            [false, 'Active'],
            [true, 'Încheiate'],
          ] as const
        ).map(([o, t]) => (
          <Link
            key={t}
            href={url({ vechi: o ? 1 : undefined, p: undefined })}
            aria-current={old === o ? 'page' : undefined}
            className={`py-2.5 ${old === o ? 'border-b-[3px] border-voronet font-bold' : 'text-soft'}`}
          >
            {t}
          </Link>
        ))}
      </nav>
      {requests.length > 0 && (
        <section className="mb-6">
          <h2 className="mb-2">Cererile tale publicate</h2>
          <ul className="space-y-2">
            {requests.map((c) => (
              <li key={c.id}>
                <Link href={`/cereri/${c.id}`} className="card flex items-center justify-between gap-3 p-3 hover:border-voronet">
                  <span>
                    <strong className="block">{SERVICE[c.service].name}</strong>
                    <span className="text-soft">din {fmtInstantDay(c.starts_at)}</span>
                  </span>
                  <span className="link">Vezi ofertele</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {!r.items.length ? (
        requests.length > 0 ? null : old ? (
          <p className="text-soft">Aici apar rezervările finalizate, refuzate sau anulate.</p>
        ) : role === 'owner' ? (
          <Empty title="Nicio rezervare activă">
            <p>Caută pe cineva din zona ta sau publică o cerere și primești oferte.</p>
            <div className="flex flex-wrap gap-2">
              <Link className="btn btn-main" href="/">
                Caută îngrijitori
              </Link>
              <Link className="btn btn-line" href="/cereri/nou">
                Publică o cerere
              </Link>
            </div>
          </Empty>
        ) : (
          <Empty title="Nicio rezervare activă">
            <p>
              {me.has_listing
                ? 'Verifică dacă ai calendarul actualizat sau răspunde la o cerere din zona ta.'
                : 'Publică un anunț ca să poți primi cereri. Decizi tu dacă ajuți gratuit sau contra cost.'}
            </p>
            <div className="flex flex-wrap gap-2">
              <Link className="btn btn-main" href={me.has_listing ? '/cereri' : '/anunturi'}>
                {me.has_listing ? 'Vezi cererile' : 'Creează un anunț'}
              </Link>
            </div>
          </Empty>
        )
      ) : (
        <ul className="space-y-3">
          {r.items.map((b) => {
            const st = STATUS[b.status];
            return (
              <li key={b.id}>
                <Link href={`/rezervari/${b.id}`} data-testid="rezervare" className="card flex gap-3 p-3 hover:border-voronet sm:p-4">
                  <Avatar name={b.partner.first_name} photo={b.partner.photo} size={52} />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center justify-between gap-2">
                      <strong>{b.partner.first_name}</strong>
                      <Badge tone={st.tone}>{st.name}</Badge>
                    </span>
                    <span className="block">
                      {SERVICE[b.service].short}, {fmtInstantDay(b.starts_at)}
                      {fmtInstantDay(b.starts_at) !== fmtInstantDay(b.ends_at) && ` – ${fmtInstantDay(b.ends_at)}`}
                    </span>
                    <span className="num block text-soft">
                      {b.pets.map((p) => p.name).join(', ')} · {b.mode === 'GRATUIT' ? 'gratuit, 0 lei' : lei(b.total_bani)}
                    </span>
                    {(b.unread > 0 || (b.needs_me && ['requested', 'confirmed', 'in_progress'].includes(b.status))) && (
                      <span className="mt-1 flex flex-wrap gap-2">
                        {b.unread > 0 && (
                          <Badge tone="info">
                            {b.unread} {b.unread === 1 ? 'mesaj nou' : 'mesaje noi'}
                          </Badge>
                        )}
                        {b.needs_me && ['requested', 'confirmed', 'in_progress'].includes(b.status) && (
                          <Badge tone="wait">Se așteaptă confirmarea ta</Badge>
                        )}
                      </span>
                    )}
                  </span>
                  <Icon n="right" className="self-center text-soft" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {pages > 1 && (
        <nav aria-label="Pagini" className="mt-5 flex items-center gap-3">
          {page > 1 && (
            <Link className="btn btn-line" href={url({ p: page - 1 })}>
              Înapoi
            </Link>
          )}
          <span>
            Pagina {page} din {pages}
          </span>
          {page < pages && (
            <Link className="btn btn-line" href={url({ p: page + 1 })}>
              Mai departe
            </Link>
          )}
        </nav>
      )}
    </div>
  );
}
