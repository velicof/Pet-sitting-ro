'use client';
import Link from '@/components/link';
import { useState } from 'react';
import { Alert, useAction } from '@/components/ui';
import { call } from '@/lib/supabase-browser';
export function Appeal() {
  const [r, setR] = useState('Cont suspendat');
  const [d, setD] = useState('');
  const [ok, setOk] = useState(false);
  const act = useAction();
  if (ok)
    return (
      <div className="space-y-4">
        <Alert tone="good">Contestația a fost trimisă.</Alert>
        <Link className="btn btn-main" href="/sesizari">
          Vezi sesizările
        </Link>
      </div>
    );
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        act.run(async () => {
          await call('open_case', { p: { kind: 'appeal', reason: r, details: d } });
          setOk(true);
        });
      }}
    >
      <div>
        <label className="label" htmlFor="dec">
          Decizia
        </label>
        <select id="dec" className="field" value={r} onChange={(e) => setR(e.target.value)}>
          {['Cont suspendat', 'Anunț respins', 'Cerere ascunsă', 'Recenzie ascunsă', 'Altă decizie'].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="det">
          Explicație
        </label>
        <textarea id="det" className="field" maxLength={3000} rows={6} value={d} onChange={(e) => setD(e.target.value)} />
      </div>
      <Alert>{act.error}</Alert>
      <button className="btn btn-main" disabled={d.trim().length < 10 || act.busy}>
        Trimite contestația
      </button>
    </form>
  );
}
