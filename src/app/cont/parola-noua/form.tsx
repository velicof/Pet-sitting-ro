'use client';
import Link from '@/components/link';
import { useState } from 'react';
import { Boot, Alert, useAction } from '@/components/ui';
import { sb } from '@/lib/supabase-browser';
import { authError } from '../form';
export function NewPassword() {
  const [p, setP] = useState('');
  const [done, setDone] = useState(false);
  const act = useAction();
  if (done)
    return (
      <div className="space-y-4">
        <Alert tone="good">Parola a fost schimbată. Celelalte dispozitive au fost deconectate.</Alert>
        <Link className="btn btn-main" href="/panou">
          Mergi la rezervări
        </Link>
      </div>
    );
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        act.run(async () => {
          const { error } = await sb().auth.updateUser({ password: p });
          if (error) throw authError(error);
          await sb().auth.signOut({ scope: 'others' });
          setDone(true);
        });
      }}
    >
      <Boot>
        <div>
          <label className="label" htmlFor="parola">
            Parola nouă
          </label>
          <input
            id="parola"
            type="password"
            className="field"
            autoComplete="new-password"
            minLength={10}
            value={p}
            onChange={(e) => setP(e.target.value)}
          />
          <p className="hint mt-1">Cel puțin 10 caractere.</p>
        </div>
        <Alert>{act.error}</Alert>
        <button className="btn btn-main w-full" disabled={act.busy || p.length < 10}>
          Salvează parola
        </button>
      </Boot>
    </form>
  );
}
