'use client';
import Link from '@/components/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { PhotoButton, upload } from '@/components/photos';
import { PlaceInput } from '@/components/place-input';
import { leave } from '@/components/session';
import { Alert, Avatar, useAction } from '@/components/ui';
import { confirmUrl } from '@/lib/domain';
import { call, sb } from '@/lib/supabase-browser';
import type { Me } from '@/lib/types';
import { authError } from '../cont/form';
async function files(bucket: string, dir: string) {
  const { data } = await sb().storage.from(bucket).list(dir, { limit: 1000 });
  return (data ?? []).map((f: { name: string }) => `${dir}/${f.name}`);
}
export function Settings({ me, blocked }: { me: Me; blocked: { id: string; name: string }[] }) {
  const router = useRouter();
  const [f, setF] = useState({
    first_name: me.first_name,
    last_name: me.last_name,
    phone: me.phone,
    bio: me.bio,
    place: me.home_place_id,
    placeLabel: me.home_place ?? '',
  });
  const [mail, setMail] = useState(me.email_notifications);
  const [email, setEmail] = useState('');
  const [ok, setOk] = useState('');
  const [word, setWord] = useState('');
  const act = useAction();
  const del = useAction();
  const mailAct = useAction();
  const save = () =>
    act.run(async () => {
      setOk('');
      const a = await sb().from('profiles').update({ first_name: f.first_name.trim(), bio: f.bio, home_place_id: f.place }).eq('id', me.id);
      if (a.error) throw new Error(a.error.message);
      const b = await sb().from('profile_private').update({ last_name: f.last_name.trim(), phone: f.phone.trim() }).eq('user_id', me.id);
      if (b.error) throw new Error(b.error.message);
      setOk('Datele au fost salvate.');
      router.refresh();
    });
  const out = () =>
    act.run(async () => {
      const d = await call('export_my_data');
      const u = URL.createObjectURL(new Blob([JSON.stringify(d, null, 2)], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = u;
      a.download = 'datele-mele.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(u), 5000);
    });
  const wipe = () =>
    del.run(async () => {
      const { data: busy } = await sb().from('bookings').select('id').in('status', ['confirmed', 'in_progress']).limit(1);
      if (busy?.length) {
        const { AppError } = await import('@/lib/supabase-browser');
        throw new AppError('rezervari_active');
      }
      const pub = [...(await files('public-media', `listing/${me.id}`)), ...(await files('public-media', `profile/${me.id}`))];
      const { data: pets } = await sb().from('pets').select('id').eq('owner_id', me.id);
      const { data: bk } = await sb().from('bookings').select('id');
      const priv: string[] = [];
      for (const p of pets ?? []) priv.push(...(await files('private-media', `pet/${p.id}`)));
      for (const b of bk ?? []) priv.push(...(await files('private-media', `chat/${b.id}`)), ...(await files('private-media', `journal/${b.id}`)));
      if (pub.length) await sb().storage.from('public-media').remove(pub);
      if (priv.length) await sb().storage.from('private-media').remove(priv);
      await call('delete_my_account', { p_confirm: word });
      await leave('/?cont=sters');
    });
  const inp = (k: 'first_name' | 'last_name' | 'phone', l: string, h: string, t = 'text', max = 40) => (
    <div>
      <label className="label" htmlFor={k}>
        {l}
      </label>
      <input id={k} type={t} className="field" maxLength={max} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
      <p className="hint mt-1">{h}</p>
    </div>
  );
  return (
    <div className="wrap-narrow space-y-10 pt-6">
      <h1>Setări cont</h1>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <h2>Profil</h2>
        <div className="flex items-center gap-4">
          <Avatar name={me.first_name} photo={me.photo} size={72} />
          <PhotoButton
            label={me.photo ? 'Schimbă fotografia' : 'Adaugă fotografie'}
            busy={act.busy}
            onFile={(x) =>
              act.run(async () => {
                const p = await upload(x, 'profile');
                const { error } = await sb().from('profiles').update({ photo_path: p }).eq('id', me.id);
                if (error) throw new Error(error.message);
                router.refresh();
              })
            }
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {inp('first_name', 'Prenume', 'Apare pe profil.')}
          {inp('last_name', 'Nume (opțional)', 'Nu este afișat nimănui.', 'text', 60)}
          {inp('phone', 'Telefon (opțional)', 'Nu este public. Îl transmiți tu după confirmare.', 'tel', 30)}
          <PlaceInput
            label="Zona mea (opțional)"
            id={f.place}
            value={f.placeLabel}
            onChange={(place, placeLabel) => setF((c) => ({ ...c, place, placeLabel }))}
          />
        </div>
        <div>
          <label className="label" htmlFor="bio">
            Despre mine
          </label>
          <textarea id="bio" className="field" maxLength={1000} value={f.bio} onChange={(e) => setF({ ...f, bio: e.target.value })} />
        </div>
        {me.approved && <p className="hint">Dacă schimbi prenumele, fotografia sau prezentarea, profilul trece din nou prin verificare.</p>}
        <Alert>{act.error}</Alert>
        <Alert tone="good">{ok}</Alert>
        <button className="btn btn-main" disabled={act.busy || !f.first_name.trim()}>
          Salvează
        </button>
      </form>
      <section className="space-y-3">
        <h2>E-mail și parolă</h2>
        <p>{me.email}</p>
        <p className="hint">E-mail confirmat. Asta nu înseamnă că identitatea a fost verificată.</p>
        <label className="check">
          <input
            type="checkbox"
            checked={mail}
            onChange={(e) => {
              const v = e.target.checked;
              setMail(v);
              mailAct.run(async () => {
                const { error } = await sb().from('profile_private').update({ email_notifications: v }).eq('user_id', me.id);
                if (error) {
                  setMail(!v);
                  throw new Error(error.message);
                }
              });
            }}
          />
          Trimite-mi pe e-mail noutățile despre rezervări
        </label>
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            mailAct.run(async () => {
              const { error } = await sb().auth.updateUser(
                { email: email.trim() },
                { emailRedirectTo: confirmUrl(window.location.origin, 'email_change', '/setari') },
              );
              if (error) throw authError(error);
              setEmail('');
              setOk('Am trimis câte un link la adresa veche și la cea nouă. Schimbarea se face după ce le confirmi pe amândouă.');
            });
          }}
        >
          <div className="min-w-56 flex-1">
            <label className="label" htmlFor="mail-nou">
              Altă adresă de e-mail
            </label>
            <input id="mail-nou" type="email" className="field" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <button className="btn btn-line" disabled={!email || mailAct.busy}>
            Schimbă
          </button>
        </form>
        <Alert>{mailAct.error}</Alert>
        <Link className="link inline-block py-2" href="/cont/recuperare">
          Schimbă parola
        </Link>
      </section>
      {blocked.length > 0 && (
        <section>
          <h2 className="mb-2">Persoane blocate</h2>
          <ul>
            {blocked.map((b) => (
              <li key={b.id} className="flex items-center justify-between border-b border-line py-1">
                <span>{b.name}</span>
                <button
                  type="button"
                  className="link min-h-11"
                  disabled={act.busy}
                  onClick={() =>
                    act.run(async () => {
                      const { error } = await sb().from('blocks').delete().eq('blocked_id', b.id);
                      if (error) throw new Error(error.message);
                      router.refresh();
                    })
                  }
                >
                  Deblochează
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="space-y-3">
        <h2>Datele mele</h2>
        <p>Descarcă profilul, animalele, anunțurile, rezervările și mesajele trimise de tine, într-un fișier JSON.</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-line" disabled={act.busy} onClick={out}>
            Descarcă datele
          </button>
          <Link className="btn btn-line" href="/sesizari">
            Sesizările mele
          </Link>
        </div>
        <button type="button" className="btn btn-line" onClick={() => leave()}>
          Ieși din cont
        </button>
      </section>
      <section className="space-y-3 rounded-card border border-rust p-4">
        <h2>Șterge contul</h2>
        <p>
          Se șterg definitiv profilul, animalele, anunțurile și fotografiile. Mesajele tale devin „mesaj șters”. Rezervările încheiate rămân fără
          numele tău, pentru istoricul celeilalte persoane.
        </p>
        <label className="label" htmlFor="sterge">
          Scrie STERGE ca să confirmi
        </label>
        <input id="sterge" className="field sm:w-60" autoComplete="off" value={word} onChange={(e) => setWord(e.target.value)} />
        <Alert>{del.error}</Alert>
        <button type="button" className="btn btn-danger" disabled={word !== 'STERGE' || del.busy} onClick={wipe}>
          {del.busy ? 'Se șterge…' : 'Șterge contul definitiv'}
        </button>
      </section>
    </div>
  );
}
