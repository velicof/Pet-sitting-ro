'use client';
import { useState } from 'react';
import { Boot, Alert, useAction } from '@/components/ui';
import { MAIL_LIMITED, MAIL_NOTE } from '@/lib/config';
import { confirmUrl } from '@/lib/domain';
import { sb } from '@/lib/supabase-browser';
import { authError } from '../form';
export default function Page() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const act = useAction();
  return (
    <div className="mx-auto w-full max-w-md px-4 pt-8">
      <h1 className="mb-4">Recuperează accesul</h1>
      {MAIL_LIMITED && <p className="hint mb-4">{MAIL_NOTE}</p>}
      {sent ? (
        <Alert tone="good">Dacă există un cont cu această adresă, vei primi un link pentru o parolă nouă. Verifică și dosarul Spam.</Alert>
      ) : (
        <form
          noValidate
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            act.run(async () => {
              const { error } = await sb().auth.resetPasswordForEmail(email.trim(), {
                redirectTo: confirmUrl(window.location.origin, 'recovery', '/cont/parola-noua'),
              });
              if (error) throw authError(error);
              setSent(true);
            });
          }}
        >
          <Boot>
            <div>
              <label className="label" htmlFor="email">
                E-mailul contului
              </label>
              <input id="email" type="email" className="field" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <Alert>{act.error}</Alert>
            <button className="btn btn-main w-full" disabled={act.busy || !email}>
              Trimite linkul
            </button>
          </Boot>
        </form>
      )}
    </div>
  );
}
