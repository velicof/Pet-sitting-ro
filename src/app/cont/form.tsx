'use client';
import Link from '@/components/link';
import { useState } from 'react';
import { Boot, Alert, useAction } from '@/components/ui';
import { MAIL_LIMITED, MAIL_NOTE, TERMS_VERSION } from '@/lib/config';
import { confirmUrl } from '@/lib/domain';
import { AppError, sb } from '@/lib/supabase-browser';
/** Mesajele serviciului de autentificare, fără a dezvălui dacă o adresă are deja cont. */
export function authError(e: { code?: string; message: string }) {
  const m: Record<string, string> = {
    invalid_credentials: 'E-mailul sau parola nu sunt corecte.',
    email_not_confirmed: 'Confirmă mai întâi adresa. Ți-am trimis un link pe e-mail.',
    weak_password: 'Alege o parolă de cel puțin 10 caractere.',
    over_email_send_rate_limit: 'Am trimis deja un mesaj. Mai așteaptă puțin înainte să ceri altul.',
    over_request_rate_limit: 'Prea multe încercări. Așteaptă câteva minute.',
    same_password: 'Alege o parolă diferită de cea veche.',
    email_address_invalid: 'Verifică adresa de e-mail.',
    email_address_not_authorized: 'Mediul de test nu poate trimite e-mail la această adresă. Folosește „Conturi demo”.',
    validation_failed: 'Verifică adresa de e-mail.',
    otp_expired: 'Linkul a expirat sau a fost deja folosit.',
    reauthentication_needed: 'Din motive de siguranță, folosește linkul „Ai uitat parola?”.',
  };
  const x = new AppError(e.message);
  if (e.code && m[e.code]) x.message = m[e.code];
  return x;
}
export function AuthForm({ next, google, fresh }: { next: string; google: boolean; fresh: boolean }) {
  const [neu, setNeu] = useState(fresh);
  const [f, setF] = useState({ first_name: '', email: '', password: '' });
  const [adult, setAdult] = useState(false);
  const [terms, setTerms] = useState(false);
  const [sent, setSent] = useState(false);
  const [show, setShow] = useState(false);
  const act = useAction();
  const back = () => confirmUrl(window.location.origin, 'email', next);
  const submit = () =>
    act.run(async () => {
      const email = f.email.trim();
      const bad = (t: string) => Object.assign(new AppError(''), { message: t });
      if (!/^\S+@\S+\.\S+$/.test(email)) throw bad('Verifică adresa de e-mail.');
      if (!neu) {
        const { error } = await sb().auth.signInWithPassword({ email, password: f.password });
        if (error) throw authError(error);
        window.location.assign(next);
        await new Promise(() => undefined);
        return;
      }
      if (!f.first_name.trim()) throw bad('Scrie prenumele.');
      if (f.password.length < 10) throw bad('Alege o parolă de cel puțin 10 caractere.');
      if (!adult) throw bad('Contul poate fi folosit numai de persoane de cel puțin 18 ani.');
      if (!terms) throw bad('Citește și acceptă termenii ca să creezi contul.');
      const { error } = await sb().auth.signUp({
        email,
        password: f.password,
        options: { emailRedirectTo: back(), data: { first_name: f.first_name.trim(), adult: 'da', terms: TERMS_VERSION } },
      });
      if (error) throw authError(error);
      setSent(true);
    });
  if (sent)
    return (
      <div className="wrap-narrow pt-10">
        <h1 className="mb-3">Verifică e-mailul</h1>
        <p className="mb-4">
          Am trimis un link la <strong>{f.email}</strong>. Deschide-l ca să confirmi adresa. Dacă ai deja cont cu această adresă, intră cu parola ta.
        </p>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            className="btn btn-line"
            disabled={act.busy}
            onClick={() =>
              act.run(async () => {
                const { error } = await sb().auth.resend({ type: 'signup', email: f.email.trim(), options: { emailRedirectTo: back() } });
                if (error) throw authError(error);
              })
            }
          >
            Trimite din nou
          </button>
          <button
            type="button"
            className="btn btn-soft"
            onClick={() => {
              setSent(false);
              setNeu(false);
            }}
          >
            Am confirmat, intru în cont
          </button>
        </div>
        <div className="mt-3">
          <Alert>{act.error}</Alert>
        </div>
      </div>
    );
  return (
    <div className="mx-auto w-full max-w-md px-4 pt-8">
      <h1 className="mb-5">{neu ? 'Creează un cont' : 'Intră în cont'}</h1>
      <div role="group" aria-label="Tipul formularului" className="mb-5 grid grid-cols-2 gap-2">
        <button
          type="button"
          className="chip justify-center"
          aria-pressed={!neu}
          onClick={() => {
            setNeu(false);
            act.setError('');
          }}
        >
          Am cont
        </button>
        <button
          type="button"
          className="chip justify-center"
          aria-pressed={neu}
          onClick={() => {
            setNeu(true);
            act.setError('');
          }}
        >
          Cont nou
        </button>
      </div>
      {google && (
        <button
          type="button"
          className="btn btn-line mb-5 w-full"
          onClick={() =>
            act.run(async () => {
              const { error } = await sb().auth.signInWithOAuth({
                provider: 'google',
                options: { redirectTo: `${window.location.origin}/cont/google?next=${encodeURIComponent(next)}` },
              });
              if (error) throw authError(error);
            })
          }
        >
          Continuă cu Google
        </button>
      )}
      <form
        noValidate
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <Boot>
          {neu && (
            <div>
              <label className="label" htmlFor="prenume">
                Prenume
              </label>
              <input
                id="prenume"
                className="field"
                autoComplete="given-name"
                maxLength={40}
                value={f.first_name}
                onChange={(e) => setF({ ...f, first_name: e.target.value })}
              />
              <p className="hint mt-1">Este singurul nume pe care îl văd ceilalți.</p>
            </div>
          )}
          <div>
            <label className="label" htmlFor="email">
              E-mail
            </label>
            <input
              id="email"
              type="email"
              className="field"
              autoComplete="email"
              value={f.email}
              onChange={(e) => setF({ ...f, email: e.target.value })}
            />
          </div>
          <div>
            <label className="label" htmlFor="parola">
              Parolă
            </label>
            <div className="relative">
              <input
                id="parola"
                type={show ? 'text' : 'password'}
                className="field pr-20"
                autoComplete={neu ? 'new-password' : 'current-password'}
                value={f.password}
                onChange={(e) => setF({ ...f, password: e.target.value })}
              />
              <button
                type="button"
                className="absolute right-1 top-0 min-h-11 px-3 text-sm font-semibold text-voronet"
                aria-pressed={show}
                onClick={() => setShow(!show)}
              >
                {show ? 'Ascunde' : 'Arată'}
              </button>
            </div>
            {neu && <p className="hint mt-1">Cel puțin 10 caractere.</p>}
          </div>
          {neu && (
            <div>
              <label className="check">
                <input type="checkbox" checked={adult} onChange={(e) => setAdult(e.target.checked)} />
                Declar că am cel puțin 18 ani
              </label>
              <label className="check">
                <input type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} />
                <span>
                  Accept{' '}
                  <Link className="link" href="/termeni" target="_blank">
                    termenii
                  </Link>{' '}
                  și am citit{' '}
                  <Link className="link" href="/confidentialitate" target="_blank">
                    politica de confidențialitate
                  </Link>
                </span>
              </label>
            </div>
          )}
          <Alert>{act.error}</Alert>
          <button className="btn btn-main w-full" disabled={act.busy}>
            {act.busy ? 'Un moment…' : neu ? 'Creează contul' : 'Intră în cont'}
          </button>
          {!neu && (
            <Link className="link inline-block py-2" href="/cont/recuperare">
              Ai uitat parola?
            </Link>
          )}
          {neu && MAIL_LIMITED && <p className="hint">{MAIL_NOTE}</p>}
          <p className="hint">Contul este gratuit. Același cont poate cere și oferi îngrijire.</p>
        </Boot>
      </form>
    </div>
  );
}
