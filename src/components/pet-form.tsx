'use client';
import { useState } from 'react';
import { SPECIES, type Species } from '@/lib/domain';
import { newKey, sb } from '@/lib/supabase-browser';
import type { Pet, PetPrivate } from '@/lib/types';
import { PhotoButton, PrivatePhoto, upload } from './photos';
import { Alert, useAction } from './ui';
type Form = Omit<Pet, 'id' | 'size' | 'private' | 'weight_kg' | 'birth_year'> & { weight_kg: string; birth_year: string } & PetPrivate;
const EMPTY: Form = {
  name: '',
  species: 'caine',
  breed: '',
  birth_year: '',
  weight_kg: '',
  sex: 'necunoscut',
  neutered: 'necunoscut',
  photo_path: null,
  temperament: '',
  ok_dogs: 'necunoscut',
  ok_cats: 'necunoscut',
  ok_kids: 'necunoscut',
  routine: '',
  known_risks: '',
  care_instructions: '',
  restrictions: '',
  allergies: '',
  vet_name: '',
  vet_phone: '',
  emergency_name: '',
  emergency_phone: '',
};
const PRIV = ['care_instructions', 'restrictions', 'allergies', 'vet_name', 'vet_phone', 'emergency_name', 'emergency_phone'] as const;
export function PetForm({ pet, quick = false, onSaved }: { pet?: Pet; quick?: boolean; onSaved: (id: string) => void }) {
  const [f, setF] = useState<Form>(() =>
    pet
      ? {
          ...EMPTY,
          ...pet,
          ...(pet.private ?? {}),
          weight_kg: pet.weight_kg ? String(pet.weight_kg).replace('.', ',') : '',
          birth_year: pet.birth_year ? String(pet.birth_year) : '',
        }
      : EMPTY,
  );
  const [file, setFile] = useState<File | null>(null);
  const act = useAction();
  const [miss, setMiss] = useState(false);
  const [id] = useState(() => pet?.id ?? '');
  const t = (
    k: keyof Form,
    label: string,
    o: { area?: boolean; hint?: string; mode?: 'decimal' | 'numeric' | 'tel'; max?: number; req?: boolean } = {},
  ) => {
    const p = {
      id: `p-${k}`,
      className: 'field',
      value: (f[k] as string) ?? '',
      maxLength: o.max ?? 600,
      'aria-describedby': o.hint ? `h-${k}` : undefined,
      'aria-invalid': (miss && o.req && !(f[k] as string)) || undefined,
      onChange: (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value }),
    };
    return (
      <div>
        <label className="label" htmlFor={p.id}>
          {label}
        </label>
        {o.area ? <textarea {...p} rows={3} /> : <input {...p} inputMode={o.mode} />}
        {o.hint && (
          <p id={`h-${k}`} className="hint mt-1">
            {o.hint}
          </p>
        )}
      </div>
    );
  };
  const yn = (k: 'ok_dogs' | 'ok_cats' | 'ok_kids' | 'neutered', label: string) => (
    <div>
      <label className="label" htmlFor={`p-${k}`}>
        {label}
      </label>
      <select id={`p-${k}`} className="field" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })}>
        <option value="necunoscut">Nu știu</option>
        <option value="da">Da</option>
        <option value="nu">Nu</option>
      </select>
    </div>
  );
  const save = () =>
    act.run(async () => {
      const kg = f.weight_kg ? +f.weight_kg.replace(',', '.') : null;
      if (!f.name.trim() || (f.species === 'caine' && !kg) || (kg !== null && !(kg > 0 && kg < 200))) {
        setMiss(true);
        act.setError('');
        throw Object.assign(new (await import('@/lib/supabase-browser')).AppError(''), {
          message: f.name.trim() ? 'Scrie greutatea în kilograme, de exemplu 12,5.' : 'Scrie numele animalului.',
        });
      }
      const pid = id || newKey();
      const row = {
        name: f.name.trim(),
        species: f.species,
        breed: f.breed,
        birth_year: f.birth_year ? +f.birth_year : null,
        weight_kg: kg,
        sex: f.sex,
        neutered: f.neutered,
        temperament: f.temperament,
        ok_dogs: f.ok_dogs,
        ok_cats: f.ok_cats,
        ok_kids: f.ok_kids,
        routine: f.routine,
        known_risks: f.known_risks,
      };
      const r = id
        ? await sb().from('pets').update(row).eq('id', pid)
        : await sb()
            .from('pets')
            .insert({ id: pid, ...row });
      if (r.error) throw new Error(r.error.message);
      if (!quick) {
        const p = await sb()
          .from('pet_private')
          .upsert({ pet_id: pid, ...Object.fromEntries(PRIV.map((k) => [k, f[k] ?? ''])) });
        if (p.error) throw new Error(p.error.message);
      }
      if (file) {
        const path = await upload(file, 'pet', pid);
        await sb().from('pets').update({ photo_path: path }).eq('id', pid);
      }
      onSaved(pid);
    });
  return (
    <form
      noValidate
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        e.stopPropagation();
        save();
      }}
    >
      {!quick && !pet && <p className="text-soft">Obligatorii sunt numele, specia și, la câini, greutatea. Restul îl poți completa oricând.</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        {t('name', 'Nume', { max: 40, req: true })}
        <div>
          <label className="label" htmlFor="p-species">
            Specie
          </label>
          <select id="p-species" className="field" value={f.species} onChange={(e) => setF({ ...f, species: e.target.value as Species })}>
            {(Object.keys(SPECIES) as Species[]).map((s) => (
              <option key={s} value={s}>
                {SPECIES[s][0]}
              </option>
            ))}
          </select>
        </div>
        {t('weight_kg', f.species === 'caine' ? 'Greutate, kg' : 'Greutate, kg (opțional)', { mode: 'decimal', max: 5, req: f.species === 'caine' })}
        {!quick && t('birth_year', 'Anul nașterii (aproximativ)', { mode: 'numeric', max: 4 })}
      </div>
      {!quick && (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            {t('breed', 'Rasă (opțional)', { max: 60 })}
            <div>
              <label className="label" htmlFor="p-sex">
                Sex
              </label>
              <select id="p-sex" className="field" value={f.sex} onChange={(e) => setF({ ...f, sex: e.target.value })}>
                <option value="necunoscut">Nu precizez</option>
                <option value="femela">Femelă</option>
                <option value="mascul">Mascul</option>
              </select>
            </div>
            {yn('neutered', 'Sterilizat')}
          </div>
          <div className="flex items-center gap-4">
            {f.photo_path && !file && <PrivatePhoto path={f.photo_path} alt={f.name} className="size-20 rounded-lg object-cover" />}
            <PhotoButton label={f.photo_path || file ? 'Schimbă fotografia' : 'Adaugă fotografie'} onFile={setFile} />
            {file && <span className="hint">{file.name}</span>}
          </div>
          <fieldset className="space-y-4">
            <legend className="mb-1 font-display text-xl font-bold">Pentru potrivire</legend>
            <p className="hint">Văzute de îngrijitorii cărora le trimiți o cerere.</p>
            {t('temperament', 'Temperament', { area: true })}
            <div className="grid gap-4 sm:grid-cols-3">
              {yn('ok_dogs', 'Se înțelege cu câini')}
              {yn('ok_cats', 'Se înțelege cu pisici')}
              {yn('ok_kids', 'Se înțelege cu copii')}
            </div>
            {t('routine', 'Rutina zilnică', { area: true, max: 1000 })}
            {t('known_risks', 'Riscuri cunoscute', {
              area: true,
              hint: 'De exemplu: trage în lesă, se teme de artificii, a mușcat când a fost speriat.',
            })}
          </fieldset>
          <fieldset className="space-y-4">
            <legend className="mb-1 font-display text-xl font-bold">Detalii private</legend>
            <p className="hint">
              Se deschid numai îngrijitorului cu rezervare confirmată și se închid la 48 de ore după final sau imediat la anulare.
            </p>
            {t('care_instructions', 'Cum îl îngrijim', { area: true, max: 2000 })}
            {t('restrictions', 'Ce nu are voie', { area: true, max: 1000 })}
            {t('allergies', 'Alergii')}
            <div className="grid gap-4 sm:grid-cols-2">
              {t('vet_name', 'Veterinar sau clinică', { max: 120 })}
              {t('vet_phone', 'Telefon veterinar', { mode: 'tel', max: 30 })}
              {t('emergency_name', 'Contact de urgență', { max: 80 })}
              {t('emergency_phone', 'Telefon de urgență', { mode: 'tel', max: 30 })}
            </div>
          </fieldset>
        </>
      )}
      {quick && <p className="hint">Poți completa mai târziu temperamentul, rutina și contactele de urgență.</p>}
      <Alert>{act.error}</Alert>
      <button className="btn btn-main w-full sm:w-auto" disabled={act.busy}>
        {act.busy ? 'Se salvează…' : 'Salvează animalul'}
      </button>
    </form>
  );
}
