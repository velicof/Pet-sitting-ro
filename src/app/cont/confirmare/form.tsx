'use client';
import Link from '@/components/link';
import { useEffect, useState } from 'react';
import { Alert, useAction } from '@/components/ui';
import { sb } from '@/lib/supabase-browser';
import { authError } from '../form';
const T = {
  email: ['Confirmă adresa de e-mail', 'Confirmă și intră în cont'],
  recovery: ['Alege o parolă nouă', 'Continuă'],
  email_change: ['Confirmă noua adresă', 'Confirmă schimbarea'],
} as const;
/** Confirmarea cere o apăsare, ca verificările automate ale serverelor de e-mail să nu consume linkul. */
export function ConfirmLink({ token, type, next }: { token: string; type: keyof typeof T; next: string }) {
  const act = useAction();
  return (
    <div className="mx-auto w-full max-w-md px-4 pt-10">
      <h1 className="mb-4">{T[type][0]}</h1>
      {token ? (
        <button
          type="button"
          className="btn btn-main w-full"
          disabled={act.busy}
          onClick={() =>
            act.run(async () => {
              const { error } = await sb().auth.verifyOtp({ token_hash: token, type });
              if (error) throw authError(error);
              window.location.replace(next);
              await new Promise(() => undefined);
            })
          }
        >
          {act.busy ? 'Se confirmă…' : T[type][1]}
        </button>
      ) : (
        <Alert>Linkul este incomplet. Copiază-l întreg din e-mail.</Alert>
      )}
      {act.error && (
        <div className="mt-4 space-y-3">
          <Alert>{act.error}</Alert>
          <Link className="link" href={type === 'recovery' ? '/cont/recuperare' : '/cont'}>
            Cere un link nou
          </Link>
        </div>
      )}
    </div>
  );
}

/** Revenirea de la linkul implicit: codul se schimbă pe o sesiune numai în browserul care a cerut mesajul. */
export function ReturnLink({ type, next, code, failed }: { type: keyof typeof T; next: string; code: boolean; failed: boolean }) {
  const [state, setState] = useState<'wait' | 'other'>('wait');
  useEffect(() => {
    if (failed || !code) return;
    let on = true;
    sb()
      .auth.getSession()
      .then(({ data }: { data: { session: unknown } }) => {
        if (!on) return;
        if (data.session) window.location.replace(next);
        else setState('other');
      });
    return () => {
      on = false;
    };
  }, [code, failed, next]);
  const wrap = (title: string, text: string, href: string, label: string) => (
    <div className="mx-auto w-full max-w-md space-y-4 px-4 pt-10">
      <h1>{title}</h1>
      <p role="status">{text}</p>
      <Link className="btn btn-main w-full" href={href}>
        {label}
      </Link>
    </div>
  );
  if (failed)
    return type === 'recovery'
      ? wrap('Linkul nu mai este valabil', 'A expirat sau a fost deja folosit.', '/cont/recuperare', 'Cere un link nou')
      : wrap(
          'Linkul nu mai este valabil',
          'A expirat sau a fost deja folosit. Dacă ai confirmat deja, intră cu parola ta.',
          '/cont',
          'Intră în cont',
        );
  if (!code && type === 'email_change')
    return wrap('Încă un pas', 'Am înregistrat confirmarea. Deschide și linkul trimis la cealaltă adresă.', '/setari', 'Înapoi la Setări');
  if (!code || state === 'other')
    return type === 'recovery'
      ? wrap(
          'Deschide linkul în același browser',
          'Parola se poate schimba numai în browserul din care ai cerut linkul. Poți cere unul nou de aici.',
          '/cont/recuperare',
          'Cere un link nou',
        )
      : wrap('Adresa este confirmată', 'Intră în cont cu e-mailul și parola ta.', `/cont?next=${encodeURIComponent(next)}`, 'Intră în cont');
  return (
    <div className="wrap-narrow pt-10">
      <p role="status">Se confirmă…</p>
    </div>
  );
}
