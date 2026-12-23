'use client';
import { Ago } from '@/components/ago';
import Link from '@/components/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Alert, Avatar, Badge, Sheet, useAction } from '@/components/ui';
import { publicPhoto } from '@/lib/config';
import { budgetText } from '@/components/request-card';
import { lei, priceLabel, SERVICE, STATUS, type Service } from '@/lib/domain';
import { fmtInstant } from '@/lib/dates';
import { call } from '@/lib/supabase-browser';
import type { Listing } from '@/lib/types';
type Act = { label: string; tone?: 'danger' | 'main'; rpc: string; args: Record<string, unknown>; reasonKey?: string; preset?: string; min?: number };
/** Fiecare decizie cere un motiv scris, care intră în istoric. */
function Actions({ list, onData }: { list: Act[]; onData?: (d: unknown) => void }) {
  const router = useRouter();
  const [a, setA] = useState<Act | null>(null);
  const [why, setWhy] = useState('');
  const act = useAction();
  return (
    <>
      <div className="mt-3 flex flex-wrap gap-2">
        {list.map((x) => (
          <button
            key={x.label}
            type="button"
            className={`btn ${x.tone === 'danger' ? 'btn-danger' : x.tone === 'main' ? 'btn-main' : 'btn-line'}`}
            onClick={() => {
              setA(x);
              setWhy(x.preset ?? '');
              act.setError('');
            }}
          >
            {x.label}
          </button>
        ))}
      </div>
      <Sheet open={!!a} onClose={() => setA(null)} title={a?.label ?? ''}>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            act.run(async () => {
              const d = await call(a!.rpc, { ...a!.args, [a!.reasonKey ?? 'p_reason']: why });
              setA(null);
              onData?.(d);
              router.refresh();
            });
          }}
        >
          <div>
            <label className="label" htmlFor="why">
              Motiv
            </label>
            <textarea id="why" className="field" maxLength={2000} value={why} onChange={(e) => setWhy(e.target.value)} />
            <p className="hint mt-1">Rămâne în istoricul de moderare.</p>
          </div>
          <Alert>{act.error}</Alert>
          <button className="btn btn-main" disabled={act.busy || why.trim().length < (a?.min ?? 3)}>
            Confirmă
          </button>
        </form>
      </Sheet>
    </>
  );
}
const None = () => <p className="text-soft">Nimic de verificat aici.</p>;
export function Listings({ rows }: { rows: (Listing & { needs_review: boolean; owner: string; owner_status: string })[] }) {
  if (!rows.length) return <None />;
  return (
    <ul className="space-y-5">
      {rows.map((l) => (
        <li key={l.id} className="card p-4" data-testid="de-verificat">
          <div className="flex flex-wrap items-center gap-2">
            <h2>{l.title}</h2>
            <Badge tone="wait">{l.status === 'pending' ? 'Anunț nou' : 'Modificat după aprobare'}</Badge>
          </div>
          <p className="text-soft">
            {SERVICE[l.service].name}, {l.owner}, {l.place?.label}, {priceLabel(l)}
          </p>
          <div className="my-3 flex gap-2 overflow-x-auto">
            {l.photos.map((p) => (
              <img
                key={p.path}
                src={publicPhoto(p.path, true)}
                alt={p.alt || 'Fotografie din anunț'}
                className="h-32 w-44 flex-none rounded-lg object-cover"
              />
            ))}
          </div>
          <p className="pre">{l.description}</p>
          {l.rules && <p className="pre mt-2 text-soft">{l.rules}</p>}
          <Actions
            list={[
              { label: 'Aprobă', tone: 'main', rpc: 'mod_listing', args: { p_id: l.id, p_decision: 'approve' }, preset: 'Respectă regulile.' },
              { label: 'Cere modificări', rpc: 'mod_listing', args: { p_id: l.id, p_decision: 'reject' } },
            ]}
          />
          <Link className="link mt-2 inline-block" href={`/anunt/${l.slug}`}>
            Deschide anunțul
          </Link>
        </li>
      ))}
    </ul>
  );
}
export function Profiles({
  rows,
}: {
  rows: { id: string; first_name: string; bio: string; photo: string | null; status: string; approved: boolean; since: string; demo: boolean }[];
}) {
  if (!rows.length) return <None />;
  return (
    <ul className="space-y-4">
      {rows.map((p) => (
        <li key={p.id} className="card p-4">
          <div className="flex items-center gap-3">
            <Avatar name={p.first_name} photo={p.photo} size={56} />
            <div>
              <strong>{p.first_name}</strong> {p.demo && <Badge tone="info">demo</Badge>}{' '}
              {p.status === 'suspended' && <Badge tone="bad">Suspendat</Badge>}
              <p className="text-soft">
                membru <Ago at={p.since} />
              </p>
            </div>
          </div>
          {p.bio && <p className="pre mt-2">{p.bio}</p>}
          <Actions
            list={
              p.status === 'suspended'
                ? [{ label: 'Reactivează contul', tone: 'main', rpc: 'mod_user', args: { p_id: p.id, p_action: 'restore' } }]
                : [
                    {
                      label: 'Aprobă profilul',
                      tone: 'main',
                      rpc: 'mod_user',
                      args: { p_id: p.id, p_action: 'approve_profile' },
                      preset: 'Profil citit, respectă regulile.',
                    },
                    { label: 'Suspendă contul', tone: 'danger', rpc: 'mod_user', args: { p_id: p.id, p_action: 'suspend' } },
                  ]
            }
          />
        </li>
      ))}
    </ul>
  );
}
export function Requests({
  rows,
}: {
  rows: {
    id: string;
    service: Service;
    status: string;
    place: string;
    description: string;
    budget_mode: string;
    budget_bani: number | null;
    created_at: string;
    owner_id: string;
  }[];
}) {
  if (!rows.length) return <None />;
  return (
    <ul className="space-y-4">
      {rows.map((r) => (
        <li key={r.id} className="card p-4">
          <strong>{SERVICE[r.service].name}</strong> {r.status === 'hidden' && <Badge tone="off">Ascunsă</Badge>}
          <p className="text-soft">
            {r.place}, {budgetText(r)}, <Ago at={r.created_at} />
          </p>
          <p className="pre">{r.description || 'Fără descriere'}</p>
          <Actions
            list={[
              r.status === 'hidden'
                ? { label: 'Afișează din nou', rpc: 'mod_content', args: { p_type: 'request', p_id: r.id, p_hide: false } }
                : { label: 'Ascunde cererea', tone: 'danger', rpc: 'mod_content', args: { p_type: 'request', p_id: r.id, p_hide: true } },
              { label: 'Suspendă contul', tone: 'danger', rpc: 'mod_user', args: { p_id: r.owner_id, p_action: 'suspend' } },
            ]}
          />
        </li>
      ))}
    </ul>
  );
}
export function ReviewsQueue({
  rows,
}: {
  rows: { id: string; rating: number; body: string; direction: string; hidden: boolean; published_at: string }[];
}) {
  if (!rows.length) return <None />;
  return (
    <ul className="space-y-4">
      {rows.map((r) => (
        <li key={r.id} className="card p-4">
          <strong>{r.rating} din 5</strong>{' '}
          <span className="text-soft">
            {r.direction === 'owner_to_sitter' ? 'despre îngrijitor' : 'despre proprietar'}, {fmtInstant(r.published_at)}
          </span>{' '}
          {r.hidden && <Badge tone="off">Ascunsă</Badge>}
          <p className="pre">{r.body || 'Fără text'}</p>
          <Actions
            list={[
              r.hidden
                ? { label: 'Afișează din nou', rpc: 'mod_content', args: { p_type: 'review', p_id: r.id, p_hide: false } }
                : { label: 'Ascunde recenzia', tone: 'danger', rpc: 'mod_content', args: { p_type: 'review', p_id: r.id, p_hide: true } },
            ]}
          />
        </li>
      ))}
    </ul>
  );
}
type Case = {
  id: string;
  kind: string;
  reason: string;
  details: string;
  severity: string;
  status: string;
  resolution: string;
  reporter_id: string;
  reporter: string;
  target_type: string;
  target_id: string | null;
  booking_id: string | null;
  created_at: string;
  place: string | null;
};
type Conv = {
  booking: { status: string; service: Service; starts_at: string; ends_at: string; total_bani: number };
  messages: { at: string; body: string; has_image: boolean; from: string }[];
};
export function Cases({ rows }: { rows: Case[] }) {
  const [conv, setConv] = useState<Conv | null>(null);
  const kind: Record<string, string> = { report: 'Raport', incident: 'Incident', appeal: 'Contestație' };
  const target: Record<string, string> = {
    listing: 'anunț',
    profile: 'profil',
    request: 'cerere',
    review: 'recenzie',
    booking: 'rezervare',
    decision: 'decizie de moderare',
  };
  if (!rows.length) return <None />;
  return (
    <>
      <ul className="space-y-4">
        {rows.map((c) => (
          <li key={c.id} className="card p-4" data-testid="caz">
            <div className="flex flex-wrap items-center gap-2">
              <strong>
                {kind[c.kind]}: {c.reason}
              </strong>
              {c.severity === 'urgent' && <Badge tone="bad">Urgent</Badge>}
              <Badge tone={c.status === 'resolved' ? 'good' : 'wait'}>
                {c.status === 'resolved' ? 'Rezolvat' : c.status === 'in_review' ? 'În analiză' : 'Nou'}
              </Badge>
            </div>
            <p className="text-soft">
              despre {target[c.target_type]}
              {c.target_id && ` ${c.target_id.slice(0, 8)}`}, trimis de {c.reporter}, <Ago at={c.created_at} />
              {c.place && `, ${c.place}`}
            </p>
            {c.details && <p className="pre mt-1">{c.details}</p>}
            {c.resolution && <p className="pre mt-2 rounded-lg bg-mist p-3">{c.resolution}</p>}
            {c.status !== 'resolved' && (
              <Actions
                onData={(d) => {
                  if (d && typeof d === 'object' && 'messages' in d) setConv(d as Conv);
                }}
                list={[
                  ...(c.status === 'open'
                    ? [
                        {
                          label: 'Preia cazul',
                          rpc: 'mod_case',
                          args: { p_id: c.id, p_status: 'in_review' },
                          reasonKey: 'p_resolution',
                          preset: 'Preluat pentru analiză.',
                        },
                      ]
                    : []),
                  ...(c.booking_id ? [{ label: 'Citește conversația', rpc: 'mod_open_conversation', args: { p_case: c.id }, min: 15 }] : []),
                  ...(c.target_type === 'review' && c.target_id
                    ? [
                        {
                          label: 'Ascunde recenzia',
                          tone: 'danger' as const,
                          rpc: 'mod_content',
                          args: { p_type: 'review', p_id: c.target_id, p_hide: true },
                        },
                      ]
                    : []),
                  ...(c.target_type === 'request' && c.target_id
                    ? [
                        {
                          label: 'Ascunde cererea',
                          tone: 'danger' as const,
                          rpc: 'mod_content',
                          args: { p_type: 'request', p_id: c.target_id, p_hide: true },
                        },
                      ]
                    : []),
                  ...(c.target_type === 'listing' && c.target_id
                    ? [{ label: 'Retrage anunțul', tone: 'danger' as const, rpc: 'mod_listing', args: { p_id: c.target_id, p_decision: 'reject' } }]
                    : []),
                  ...(c.target_type === 'profile' && c.target_id
                    ? [{ label: 'Suspendă contul', tone: 'danger' as const, rpc: 'mod_user', args: { p_id: c.target_id, p_action: 'suspend' } }]
                    : []),
                  ...(c.kind === 'appeal'
                    ? [{ label: 'Reactivează contul', rpc: 'mod_user', args: { p_id: c.reporter_id, p_action: 'restore' } }]
                    : []),
                  {
                    label: 'Răspunde și închide',
                    tone: 'main' as const,
                    rpc: 'mod_case',
                    args: { p_id: c.id, p_status: 'resolved' },
                    reasonKey: 'p_resolution',
                  },
                ]}
              />
            )}
          </li>
        ))}
      </ul>
      <Sheet open={!!conv} onClose={() => setConv(null)} title="Conversația, acces înregistrat">
        {conv && (
          <>
            <p className="mb-3">
              {SERVICE[conv.booking.service].name}, {STATUS[conv.booking.status].name.toLowerCase()}, {lei(conv.booking.total_bani)}
            </p>
            <ul className="space-y-2">
              {conv.messages.map((m, i) => (
                <li key={i} className="border-t border-line pt-2">
                  <span className="text-soft">
                    {m.from}, {fmtInstant(m.at)}
                  </span>
                  <p className="pre">
                    {m.body}
                    {m.has_image && ' [fotografie]'}
                  </p>
                </li>
              ))}
            </ul>
          </>
        )}
      </Sheet>
    </>
  );
}
