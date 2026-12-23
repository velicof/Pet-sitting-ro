'use client';
import Link from '@/components/link';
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
