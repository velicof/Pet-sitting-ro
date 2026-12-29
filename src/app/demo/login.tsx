'use client';
import { useState } from 'react';
import { Alert, Boot, useAction } from '@/components/ui';
import { sb } from '@/lib/supabase-browser';
import { authError } from '../cont/form';
const P = [
  ['ana', 'Ana, proprietară', 'Are un câine și o pisică în Drumul Taberei.', '/'],
  ['mihai', 'Mihai, îngrijitor', 'Cazare cu 90 lei pe noapte și plimbări gratuite.', '/panou?rol=ofer'],
  ['ioana', 'Ioana, îngrijitoare', 'Vizite la domiciliu și cazare, în Ghencea.', '/panou?rol=ofer'],
  ['elena', 'Elena, îngrijitoare', 'Vizite gratuite pentru pisici, în Drumul Taberei.', '/panou?rol=ofer'],
  ['simona', 'Simona, îngrijitoare', 'Vizite cu 25 lei, în Drumul Taberei.', '/panou?rol=ofer'],
  ['radu', 'Radu, proprietar', 'Al doilea proprietar, pentru situații concurente.', '/'],
  ['moderator', 'Moderator', 'Aprobă anunțuri și vede statisticile.', '/admin'],
];
export function DemoLogin() {
  const [p, setP] = useState('');
  const act = useAction();
  return (
    <Boot>
      <div>
        <label className="label" htmlFor="dp">
          Parola demo
        </label>
        <input id="dp" type="password" className="field sm:w-72" autoComplete="off" value={p} onChange={(e) => setP(e.target.value)} />
        <p className="hint mt-1">Local, este în fișierul .env.demo. În preview, este în Supabase, la Vault, cu numele parola_demo.</p>
      </div>
      <Alert>{act.error}</Alert>
      <ul className="space-y-2">
        {P.map(([k, n, d, to]) => (
          <li key={k}>
            <button
              type="button"
              disabled={!p || act.busy}
              className="card block w-full p-4 text-left hover:border-voronet disabled:opacity-60"
              onClick={() =>
                act.run(async () => {
                  const { error } = await sb().auth.signInWithPassword({ email: `${k}@demo.invalid`, password: p });
                  if (error) throw authError(error);
                  window.location.assign(to);
                  await new Promise(() => undefined);
                })
              }
            >
              <strong className="block text-lg">{n}</strong>
              <span className="text-soft">{d}</span>
            </button>
          </li>
        ))}
      </ul>
    </Boot>
  );
}
