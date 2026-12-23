'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { call, sb } from '@/lib/supabase-browser';
import { Alert, Icon, Sheet, useAction } from './ui';
const REASONS = [
  'Informații false sau înșelătoare',
  'Comportament nepotrivit',
  'Risc pentru animal',
  'Cerere de bani în avans suspectă',
  'Fotografii copiate',
  'Altceva',
];
export function Report({
  type,
  id,
  signed,
  back,
  userId,
  label = 'Raportează',
}: {
  type: 'listing' | 'profile' | 'request' | 'review' | 'booking';
  id: string;
  signed: boolean;
  back: string;
  userId?: string;
  label?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState(REASONS[0]);
  const [details, setDetails] = useState('');
  const [done, setDone] = useState(false);
  const [block, setBlock] = useState(false);
  const act = useAction();
  return (
    <>
      <button
        type="button"
        className="inline-flex min-h-11 items-center gap-1.5 text-[.95rem] text-soft underline"
        onClick={() => (signed ? setOpen(true) : router.push(`/cont?next=${encodeURIComponent(back)}`))}
      >
        <Icon n="flag" size={17} />
        {label}
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Raportează">
        {done ? (
          <div className="space-y-4">
            <p>Raportul a ajuns la un moderator. Vezi răspunsul în pagina Sesizări.</p>
            <button
              type="button"
              className="btn btn-main"
              onClick={() => {
                setOpen(false);
                router.refresh();
              }}
            >
              Închide
            </button>
          </div>
        ) : (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              act.run(async () => {
                await call('open_case', { p: { kind: 'report', target_type: type, target_id: id, reason, details } });
                if (block && userId) await sb().from('blocks').insert({ blocked_id: userId });
                setDone(true);
              });
            }}
          >
            <div>
              <label className="label" htmlFor="r-motiv">
                Motivul
              </label>
              <select id="r-motiv" className="field" value={reason} onChange={(e) => setReason(e.target.value)}>
                {REASONS.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="r-det">
                Ce s-a întâmplat
              </label>
              <textarea id="r-det" className="field" value={details} maxLength={3000} onChange={(e) => setDetails(e.target.value)} />
            </div>
            {userId && (
              <label className="check">
                <input type="checkbox" checked={block} onChange={(e) => setBlock(e.target.checked)} />
                Blochează și persoana
              </label>
            )}
            <p className="hint">Dacă un animal sau o persoană este în pericol, sună la 112. Moderatorii nu răspund în timp real.</p>
            <Alert>{act.error}</Alert>
            <button className="btn btn-main" disabled={act.busy}>
              Trimite raportul
            </button>
          </form>
        )}
      </Sheet>
    </>
  );
}
