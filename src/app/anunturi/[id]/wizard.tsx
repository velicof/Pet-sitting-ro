'use client';
import Link from '@/components/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { DateField } from '@/components/calendar';
import { PhotoButton, upload } from '@/components/photos';
import { PlaceInput } from '@/components/place-input';
import { Alert, Avatar, Badge, Icon, useAction } from '@/components/ui';
import { publicPhoto } from '@/lib/config';
import {
  CANCEL,
  lei,
  LISTING_STATUS,
  parseLei,
  priceLabel,
  SERVICE,
  SIZES,
  SPECIES,
  isOvernight,
  isSession,
  type DogSize,
  type Mode,
  type Service,
  type Species,
} from '@/lib/domain';
import { addDays, fmtShort, TIMES } from '@/lib/dates';
import { call, message, sb } from '@/lib/supabase-browser';
export type Draft = {
  id: string;
  slug: string;
  service: Service;
  status: string;
  needs_review: boolean;
  title: string;
  description: string;
  rules: string;
  pricing_mode: Mode | null;
  base_price_bani: number | null;
  extra_pet_bani: number;
  late_pickup_after: string | null;
  late_pickup_bani: number;
  duration_min: number | null;
  long_duration_min: number | null;
  long_price_bani: number | null;
  place_id: number | null;
  radius_km: number;
  species: Species[];
  dog_sizes: DogSize[];
  max_pets: number;
  home_type: string | null;
  fenced_yard: boolean;
  has_own_pets: boolean;
  has_children: boolean;
  smoke_free: boolean;
  min_notice_hours: number;
  cancel_policy: string;
  places: { label: string; kind: string } | null;
  listing_photos: { id: string; path: string; position: number; alt: string }[];
  listing_special_prices: { id: string; start_date: string; end_date: string; price_bani: number; label: string }[];
};
export type Sitter = { provider_type: string; home_capacity: number; experience_years: number; experience_text: string };
const STEPS = ['Serviciul', 'Animale', 'Tarif', 'Locul și fotografii', 'Despre tine', 'Verificare'];
const toText = (b: number | null) => (b ? String(b / 100).replace('.', ',') : '');
export function Wizard({
  l: init,
  sitter,
  me,
  days,
  note,
}: {
  l: Draft;
  sitter: Sitter;
  me: { id: string; bio: string; photo: string | null; name: string; adult: boolean };
  days: number;
  note: string;
}) {
  const router = useRouter();
  const [l, setL] = useState(init);
  const [st, setSt] = useState(sitter ?? { provider_type: 'particular', home_capacity: 1, experience_years: 0, experience_text: '' });
  const [bio, setBio] = useState(me.bio);
  const [photo, setPhoto] = useState(me.photo);
  const [adult, setAdult] = useState(me.adult);
  const [step, setStep] = useState(init.status === 'draft' ? 0 : 5);
  const [saved, setSaved] = useState<'' | 'wait' | 'ok' | 'err'>('');
  const [err, setErr] = useState('');
  const act = useAction();
  const [money, setMoney] = useState({
    base: toText(init.base_price_bani),
    extra: toText(init.extra_pet_bani),
    late: toText(init.late_pickup_bani),
    long: toText(init.long_price_bani),
  });
  const [sp, setSp] = useState({ a: '', b: '', price: '', label: '' });
  const queue = useRef<Record<string, Record<string, unknown>>>({});
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const chain = useRef<Promise<void>>(Promise.resolve());
  const flush = useCallback(() => {
    clearTimeout(timer.current);
    const q = queue.current;
    queue.current = {};
    if (!Object.keys(q).length) return chain.current;
    chain.current = chain.current.then(async () => {
      try {
        for (const [t, p] of Object.entries(q)) {
          const [k, v] = t === 'listings' ? ['id', init.id] : t === 'profiles' ? ['id', me.id] : ['user_id', me.id];
          const { error } = await sb().from(t).update(p).eq(k, v);
          if (error) throw new Error(error.message);
        }
        if (!Object.keys(queue.current).length) setSaved('ok');
        setErr('');
      } catch (e) {
        for (const [t, p] of Object.entries(q)) queue.current[t] = { ...p, ...queue.current[t] };
        setSaved('err');
        setErr(message(e));
      }
    });
    return chain.current;
  }, [init.id, me.id]);
  const later = (table: string, p: Record<string, unknown>) => {
    queue.current[table] = { ...queue.current[table], ...p };
    setSaved('wait');
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, 700);
  };
  useEffect(() => {
    const h = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    document.addEventListener('visibilitychange', h);
    return () => {
      document.removeEventListener('visibilitychange', h);
      flush();
    };
  }, [flush]);
  const set = (p: Partial<Draft>) => {
    setL((c) => ({ ...c, ...p }));
    later('listings', p);
  };
  const setS = (p: Partial<Sitter>) => {
    setSt((c) => ({ ...c, ...p }));
    later('sitter_settings', p);
  };
  const cash = (k: keyof typeof money, col: keyof Draft, v: string) => {
    setMoney((m) => ({ ...m, [k]: v }));
    const n = parseLei(v);
    if (!v.trim()) set({ [col]: col === 'base_price_bani' || col === 'long_price_bani' ? null : 0 } as Partial<Draft>);
    else if (n !== null && (n >= 100 || n === 0) && n <= 1000000)
      set({ [col]: n === 0 && (col === 'base_price_bani' || col === 'long_price_bani') ? null : n } as Partial<Draft>);
  };
  const sv = SERVICE[l.service],
    home = l.service === 'boarding' || l.service === 'day_care',
    free = l.pricing_mode === 'GRATUIT',
    paid = l.pricing_mode === 'CU_TARIF';
  const archived = l.status === 'archived';
  const unit = sv.unit;
  const missing = [
    !l.title.trim() && 'titlul',
    !l.description.trim() && 'descrierea',
    !l.species.length && 'animalele acceptate',
    l.species.includes('caine') && !l.dog_sizes.length && 'taliile câinilor',
    !l.pricing_mode && 'tipul tarifului',
    paid && !l.base_price_bani && 'tariful',
    isSession(l.service) && !l.duration_min && 'durata',
    !l.place_id && 'zona',
    !l.listing_photos.length && 'o fotografie',
    !days && 'calendarul săptămânal',
  ].filter(Boolean) as string[];
  const status = (action: string) =>
    act.run(async () => {
      await flush();
      if (!me.adult && adult) await call('declare_adult');
      await call('set_listing_status', { p_id: l.id, p_action: action });
      router.refresh();
      window.scrollTo(0, 0);
    });
  const field = (k: 'title' | 'description' | 'rules', label: string, max: number, hint: string, area = true) => (
    <div>
      <label className="label" htmlFor={k}>
        {label}
      </label>
      {area ? (
        <textarea
          id={k}
          className="field"
          rows={k === 'description' ? 7 : 3}
          maxLength={max}
          value={l[k]}
          onChange={(e) => set({ [k]: e.target.value })}
        />
      ) : (
        <input id={k} className="field" maxLength={max} value={l[k]} onChange={(e) => set({ [k]: e.target.value })} />
      )}
      <p className="hint mt-1">{hint}</p>
    </div>
  );
  const cashField = (k: keyof typeof money, col: keyof Draft, label: string, hint?: string) => (
    <div>
      <label className="label" htmlFor={`b-${k}`}>
        {label}
      </label>
      <input
        id={`b-${k}`}
        className="field num"
        inputMode="decimal"
        aria-invalid={(!!money[k].trim() && (parseLei(money[k]) === null || (parseLei(money[k])! > 0 && parseLei(money[k])! < 100))) || undefined}
        value={money[k]}
        onChange={(e) => cash(k, col, e.target.value)}
      />
      {money[k].trim() && parseLei(money[k]) === null && <p className="text-rust">Scrie o sumă în lei, de exemplu 90 sau 90,50.</p>}
      {hint && <p className="hint mt-1">{hint}</p>}
    </div>
  );
  const check = (k: 'fenced_yard' | 'has_own_pets' | 'has_children' | 'smoke_free', t: string) => (
    <label className="check">
      <input type="checkbox" checked={l[k]} onChange={(e) => set({ [k]: e.target.checked })} />
      {t}
    </label>
  );
  const addPhoto = (f: File) =>
    act.run(async () => {
      const path = await upload(f, 'listing');
      const { data, error } = await sb()
        .from('listing_photos')
        .insert({ listing_id: l.id, path, position: l.listing_photos.length })
        .select('id,path,position,alt')
        .single();
      if (error) throw new Error(error.message);
      setL((c) => ({ ...c, listing_photos: [...c.listing_photos, data as Draft['listing_photos'][0]] }));
    });
  const order = (i: number, d: number) =>
    act.run(async () => {
      const a = [...l.listing_photos];
      [a[i], a[i + d]] = [a[i + d], a[i]];
      const r = await Promise.all(a.map((p, position) => sb().from('listing_photos').update({ position }).eq('id', p.id)));
      const e = r.find((x) => x.error);
      if (e?.error) throw new Error(e.error.message);
      setL((c) => ({ ...c, listing_photos: a.map((p, position) => ({ ...p, position })) }));
    });
  const stl = LISTING_STATUS[l.status];
  return (
    <div className="wrap-narrow pt-4">
      <Link href="/anunturi" className="link inline-flex min-h-11 items-center gap-1">
        <Icon n="left" size={18} />
        Anunțurile mele
      </Link>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <h1 className="!text-2xl">{sv.name}</h1>
        <Badge tone={stl.tone}>{stl.name}</Badge>
        <span role="status" className={`text-sm ${saved === 'err' ? 'text-rust' : 'text-soft'}`}>
          {saved === 'wait' ? 'Se salvează…' : saved === 'ok' ? 'Salvat' : saved === 'err' ? 'Nesalvat' : ''}
        </span>
      </div>
      {note && l.status === 'rejected' && (
        <div className="mb-4">
          <Alert>
            <strong>De modificat:</strong> {note}
          </Alert>
        </div>
      )}
      {saved === 'err' && (
        <div className="mb-4">
          <Alert>
            {err}{' '}
            <button type="button" className="font-semibold underline" onClick={() => flush()}>
              Salvează din nou
            </button>
          </Alert>
        </div>
      )}
      {archived ? (
        <div className="panel space-y-3">
          <p>Anunțul este arhivat și nu apare în căutări. Îl poți readuce ca ciornă.</p>
          <button type="button" className="btn btn-main" disabled={act.busy} onClick={() => status('restore')}>
            Readu anunțul
          </button>
          <Alert>{act.error}</Alert>
        </div>
      ) : (
        <>
          <nav aria-label="Pași" className="mb-6 flex flex-wrap gap-1.5">
            {STEPS.map((t, i) => (
              <button
                key={t}
                type="button"
                aria-current={i === step ? 'step' : undefined}
                data-on={i === step}
                className="chip px-2.5 text-[.9rem]"
                onClick={() => {
                  flush();
                  setStep(i);
                }}
              >
                {t}
              </button>
            ))}
          </nav>
          <div className="space-y-6">
            {step === 0 && (
              <>
                <h2>Ce oferi</h2>
                {field('title', 'Titlul anunțului', 90, 'De exemplu: Apartament liniștit lângă parc, pentru câini mici', false)}
                {field('description', 'Descriere', 3000, 'Cum arată o zi, unde doarme animalul, cât timp ești acasă. Nu scrie telefonul sau adresa.')}
                {field('rules', 'Reguli (opțional)', 1500, 'De exemplu: carnet de vaccinare la zi, hrana adusă de acasă.')}
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="preaviz">
                      Cu cât timp înainte ceri să fii anunțat
                    </label>
                    <select id="preaviz" className="field" value={l.min_notice_hours} onChange={(e) => set({ min_notice_hours: +e.target.value })}>
                      {[
                        [0, 'Accept și în ultimul moment'],
                        [2, '2 ore'],
                        [12, '12 ore'],
                        [24, 'o zi'],
                        [48, '2 zile'],
                        [72, '3 zile'],
                        [168, 'o săptămână'],
                      ].map(([v, t]) => (
                        <option key={v} value={v}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="anulare">
                      Anulare
                    </label>
                    <select id="anulare" className="field" value={l.cancel_policy} onChange={(e) => set({ cancel_policy: e.target.value })}>
                      {Object.entries(CANCEL).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <p className="hint">{CANCEL[l.cancel_policy].text}</p>
              </>
            )}
            {step === 1 && (
              <>
                <h2>Ce animale primești</h2>
                <fieldset>
                  <legend className="label">Specii</legend>
                  {(Object.keys(SPECIES) as Species[])
                    .filter((s) => l.service !== 'walking' || s === 'caine')
                    .map((s) => (
                      <label key={s} className="check">
                        <input
                          type="checkbox"
                          checked={l.species.includes(s)}
                          onChange={(e) =>
                            set({
                              species: e.target.checked ? [...l.species, s] : l.species.filter((x) => x !== s),
                              ...(s === 'caine' && e.target.checked && !l.dog_sizes.length ? { dog_sizes: ['mic', 'mediu'] as DogSize[] } : {}),
                            })
                          }
                        />
                        {SPECIES[s][1][0].toUpperCase() + SPECIES[s][1].slice(1)}
                      </label>
                    ))}
                </fieldset>
                {l.species.includes('caine') && (
                  <fieldset>
                    <legend className="label">Talia câinilor</legend>
                    {(Object.keys(SIZES) as DogSize[]).map((s) => (
                      <label key={s} className="check">
                        <input
                          type="checkbox"
                          checked={l.dog_sizes.includes(s)}
                          onChange={(e) => set({ dog_sizes: e.target.checked ? [...l.dog_sizes, s] : l.dog_sizes.filter((x) => x !== s) })}
                        />
                        {SIZES[s][0].toUpperCase() + SIZES[s].slice(1)}
                      </label>
                    ))}
                  </fieldset>
                )}
                <div>
                  <label className="label" htmlFor="maxp">
                    Câte animale la o rezervare
                  </label>
                  <select id="maxp" className="field sm:w-40" value={l.max_pets} onChange={(e) => set({ max_pets: +e.target.value })}>
                    {[1, 2, 3, 4, 5, 6].map((n) => (
                      <option key={n}>{n}</option>
                    ))}
                  </select>
                </div>
                {home && (
                  <div>
                    <label className="label" htmlFor="cap">
                      Câte animale poți găzdui în același timp, în total
                    </label>
                    <select id="cap" className="field sm:w-40" value={st.home_capacity} onChange={(e) => setS({ home_capacity: +e.target.value })}>
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                        <option key={n}>{n}</option>
                      ))}
                    </select>
                    <p className="hint mt-1">Se aplică împreună pentru cazare și îngrijire de zi.</p>
                  </div>
                )}
              </>
            )}
            {step === 2 && (
              <>
                <h2>Gratuit sau contra cost</h2>
                <fieldset className="grid gap-2 sm:grid-cols-2">
                  <legend className="sr-only">Tipul tarifului</legend>
                  {(
                    [
                      ['GRATUIT', 'Ajut gratuit', 'Total 0 lei, fără niciun supliment.'],
                      ['CU_TARIF', 'Contra cost', 'Tu stabilești tariful. Banii ajung direct la tine.'],
                    ] as const
                  ).map(([k, t, h]) => (
                    <label key={k} className={`card flex cursor-pointer gap-3 p-4 ${l.pricing_mode === k ? '!border-voronet bg-haze' : ''}`}>
                      <input
                        type="radio"
                        name="mod"
                        className="mt-1 size-5 accent-voronet"
                        checked={l.pricing_mode === k}
                        onChange={() => {
                          if (k === 'GRATUIT') {
                            setMoney({ base: '', extra: '', late: '', long: '' });
                            set({
                              pricing_mode: k,
                              base_price_bani: null,
                              extra_pet_bani: 0,
                              late_pickup_bani: 0,
                              late_pickup_after: null,
                              long_price_bani: null,
                            });
                            setL((c) => ({ ...c, listing_special_prices: [] }));
                          } else set({ pricing_mode: k });
                        }}
                      />
                      <span>
                        <strong className="block">{t}</strong>
                        <span className="text-soft">{h}</span>
                      </span>
                    </label>
                  ))}
                </fieldset>
                {isSession(l.service) && (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="label" htmlFor="dur">
                        Durata obișnuită
                      </label>
                      <select
                        id="dur"
                        className="field"
                        value={l.duration_min ?? ''}
                        onChange={(e) => {
                          const v = +e.target.value || null;
                          set({
                            duration_min: v,
                            ...(l.long_duration_min && v && l.long_duration_min <= v ? { long_duration_min: null, long_price_bani: null } : {}),
                          });
                        }}
                      >
                        <option value="">Alege</option>
                        {[15, 20, 30, 45, 60, 90, 120].map((n) => (
                          <option key={n} value={n}>
                            {n} de minute
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="label" htmlFor="dur2">
                        A doua durată (opțional)
                      </label>
                      <select
                        id="dur2"
                        className="field"
                        disabled={!l.duration_min}
                        value={l.long_duration_min ?? ''}
                        onChange={(e) => {
                          const v = +e.target.value || null;
                          set({ long_duration_min: v, ...(v ? {} : { long_price_bani: null }) });
                        }}
                      >
                        <option value="">Nu ofer</option>
                        {[30, 45, 60, 90, 120, 180]
                          .filter((n) => n > (l.duration_min ?? 0))
                          .map((n) => (
                            <option key={n} value={n}>
                              {n} de minute
                            </option>
                          ))}
                      </select>
                    </div>
                  </div>
                )}
                {paid && (
                  <>
                    <div className="grid gap-4 sm:grid-cols-2">
                      {cashField('base', 'base_price_bani', `Tarif pe ${unit}, în lei`)}
                      {l.long_duration_min && cashField('long', 'long_price_bani', `Tarif pentru ${l.long_duration_min} de minute`)}
                      {cashField('extra', 'extra_pet_bani', 'Pentru fiecare animal în plus', `Se adaugă la fiecare ${unit}. Lasă gol dacă nu ceri.`)}
                      {home && (
                        <>
                          <div>
                            <label className="label" htmlFor="tarziu">
                              Preluare târzie după ora
                            </label>
                            <select
                              id="tarziu"
                              className="field num"
                              value={l.late_pickup_after?.slice(0, 5) ?? ''}
                              onChange={(e) => {
                                const v = e.target.value || null;
                                if (!v) setMoney((m) => ({ ...m, late: '' }));
                                set({ late_pickup_after: v, ...(v ? {} : { late_pickup_bani: 0 }) });
                              }}
                            >
                              <option value="">Fără supliment</option>
                              {TIMES.slice(20, 47).map((t) => (
                                <option key={t}>{t}</option>
                              ))}
                            </select>
                          </div>
                          {l.late_pickup_after && cashField('late', 'late_pickup_bani', 'Supliment pentru preluare târzie')}
                        </>
                      )}
                    </div>
                    <section className="panel space-y-3">
                      <h3>Tarife speciale pe perioade</h3>
                      <p className="hint">
                        Înlocuiesc tariful obișnuit doar pentru {isOvernight(l.service) ? 'nopțile' : 'zilele'} din interval, de exemplu de sărbători.
                      </p>
                      {l.listing_special_prices.map((x) => (
                        <div key={x.id} className="num flex items-center justify-between gap-3 border-b border-line pb-2">
                          <span>
                            {x.label || 'Tarif special'}, {fmtShort(x.start_date)} – {fmtShort(addDays(x.end_date, -1))}:{' '}
                            <strong>{lei(x.price_bani)}</strong>
                          </span>
                          <button
                            type="button"
                            className="grid size-11 place-items-center"
                            aria-label={`Șterge tariful special ${x.label}`}
                            onClick={() =>
                              act.run(async () => {
                                const { error } = await sb().from('listing_special_prices').delete().eq('id', x.id);
                                if (error) throw new Error(error.message);
                                setL((c) => ({ ...c, listing_special_prices: c.listing_special_prices.filter((y) => y.id !== x.id) }));
                              })
                            }
                          >
                            <Icon n="x" size={18} />
                          </button>
                        </div>
                      ))}
                      <div className="grid gap-3 sm:grid-cols-2">
                        <DateField
                          label={isOvernight(l.service) ? 'Prima și ultima noapte' : 'Prima și ultima zi'}
                          from={sp.a || undefined}
                          to={sp.b || undefined}
                          onChange={(a, b) => setSp({ ...sp, a, b })}
                        />
                        <div>
                          <label className="label" htmlFor="sp-p">
                            Lei pe {unit}
                          </label>
                          <input
                            id="sp-p"
                            className="field num"
                            inputMode="decimal"
                            value={sp.price}
                            onChange={(e) => setSp({ ...sp, price: e.target.value })}
                          />
                        </div>
                        <div>
                          <label className="label" htmlFor="sp-l">
                            Denumire (opțional)
                          </label>
                          <input
                            id="sp-l"
                            className="field"
                            maxLength={60}
                            placeholder="ex. Revelion"
                            value={sp.label}
                            onChange={(e) => setSp({ ...sp, label: e.target.value })}
                          />
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn btn-line"
                        disabled={!sp.a || (parseLei(sp.price) ?? 0) < 100 || act.busy}
                        onClick={() =>
                          act.run(async () => {
                            await flush();
                            const { data, error } = await sb()
                              .from('listing_special_prices')
                              .insert({
                                listing_id: l.id,
                                start_date: sp.a,
                                end_date: addDays(sp.b, 1),
                                price_bani: parseLei(sp.price),
                                label: sp.label.trim(),
                              })
                              .select('id,start_date,end_date,price_bani,label')
                              .single();
                            if (error) throw new Error(error.message);
                            setL((c) => ({
                              ...c,
                              listing_special_prices: [...c.listing_special_prices, data as Draft['listing_special_prices'][0]].sort((a, b) =>
                                a.start_date.localeCompare(b.start_date),
                              ),
                            }));
                            setSp({ a: '', b: '', price: '', label: '' });
                          })
                        }
                      >
                        Adaugă tariful special
                      </button>
                    </section>
                  </>
                )}
                {free && <Alert tone="good">Ajutor gratuit. Proprietarul va vedea „Total 0 lei”.</Alert>}
              </>
            )}
            {step === 3 && (
              <>
                <h2>{home ? 'Locul' : 'Zona'}</h2>
                <PlaceInput
                  label="Localitate sau cartier"
                  id={l.place_id}
                  value={l.places?.label ?? ''}
                  hint="Pe hartă apare doar o zonă aproximativă. Adresa o dai tu, după confirmare."
                  onChange={(id, label, kind) => {
                    setL((c) => ({ ...c, places: id ? { label, kind: kind ?? '' } : null }));
                    if (id) set({ place_id: id });
                    else setL((c) => ({ ...c, place_id: null }));
                  }}
                />
                {l.places?.kind === 'judet' && <Alert tone="wait">Alege o localitate, nu un județ întreg.</Alert>}
                <div>
                  <label className="label" htmlFor="raza">
                    {home ? 'Cât de departe te poți deplasa pentru predare' : 'Cât de departe te deplasezi'}
                  </label>
                  <select id="raza" className="field sm:w-56" value={l.radius_km} onChange={(e) => set({ radius_km: +e.target.value })}>
                    {[1, 2, 3, 5, 8, 10, 15, 20, 30, 50].map((n) => (
                      <option key={n} value={n}>
                        {n} km
                      </option>
                    ))}
                  </select>
                </div>
                {home && (
                  <>
                    <div>
                      <label className="label" htmlFor="tip">
                        Locuința
                      </label>
                      <select
                        id="tip"
                        className="field sm:w-56"
                        value={l.home_type ?? ''}
                        onChange={(e) => set({ home_type: e.target.value || null })}
                      >
                        <option value="">Alege</option>
                        <option value="apartament">Apartament</option>
                        <option value="casa">Casă</option>
                      </select>
                    </div>
                    <div>
                      {check('fenced_yard', 'Curte împrejmuită')}
                      {check('has_own_pets', 'Am animalele mele')}
                      {check('has_children', 'În locuință stau și copii')}
                      {check('smoke_free', 'Nu se fumează în locuință')}
                    </div>
                  </>
                )}
                <section>
                  <h3 className="mb-1">Fotografii</h3>
                  <p className="hint mb-3">
                    Prima este coperta.{' '}
                    {home ? 'Arată locul în care stă animalul.' : 'Poți folosi o fotografie cu tine sau cu un animal de care ai avut grijă.'} Fără
                    numărul casei sau alte detalii care arată adresa.
                  </p>
                  <ul className="mb-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {l.listing_photos.map((p, i) => (
                      <li key={p.id} className="card overflow-hidden">
                        <img src={publicPhoto(p.path, true)} alt={p.alt || `Fotografia ${i + 1}`} className="aspect-4/3 w-full object-cover" />
                        <input
                          aria-label={`Descrierea fotografiei ${i + 1}`}
                          className="w-full border-b border-line px-2 py-2 text-sm"
                          placeholder="Ce se vede"
                          maxLength={120}
                          defaultValue={p.alt}
                          onBlur={(e) => {
                            const alt = e.target.value;
                            if (alt !== p.alt)
                              act.run(async () => {
                                const { error } = await sb().from('listing_photos').update({ alt }).eq('id', p.id);
                                if (error) throw new Error(error.message);
                                setL((c) => ({ ...c, listing_photos: c.listing_photos.map((x) => (x.id === p.id ? { ...x, alt } : x)) }));
                              });
                          }}
                        />
                        <div className="flex justify-between">
                          <button
                            type="button"
                            className="grid size-11 place-items-center disabled:opacity-30"
                            disabled={i === 0 || act.busy}
                            aria-label={`Mută fotografia ${i + 1} mai în față`}
                            onClick={() => order(i, -1)}
                          >
                            <Icon n="left" />
                          </button>
                          <button
                            type="button"
                            className="grid size-11 place-items-center text-rust"
                            disabled={act.busy}
                            aria-label={`Șterge fotografia ${i + 1}`}
                            onClick={() =>
                              act.run(async () => {
                                const { error } = await sb().from('listing_photos').delete().eq('id', p.id);
                                if (error) throw new Error(error.message);
                                await sb()
                                  .storage.from('public-media')
                                  .remove([p.path, p.path.replace('.webp', '_t.webp')]);
                                setL((c) => ({ ...c, listing_photos: c.listing_photos.filter((x) => x.id !== p.id) }));
                              })
                            }
                          >
                            <Icon n="x" />
                          </button>
                          <button
                            type="button"
                            className="grid size-11 place-items-center disabled:opacity-30"
                            disabled={i === l.listing_photos.length - 1 || act.busy}
                            aria-label={`Mută fotografia ${i + 1} mai în spate`}
                            onClick={() => order(i, 1)}
                          >
                            <Icon n="right" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                  {l.listing_photos.length < 12 && <PhotoButton onFile={addPhoto} busy={act.busy} />}
                </section>
              </>
            )}
            {step === 4 && (
              <>
                <h2>Despre tine</h2>
                <p className="hint -mt-4">Aceste date sunt comune pentru toate anunțurile tale.</p>
                <div className="flex items-center gap-4">
                  <Avatar name={me.name} photo={photo} size={72} />
                  <PhotoButton
                    label={photo ? 'Schimbă fotografia de profil' : 'Fotografie de profil'}
                    busy={act.busy}
                    onFile={(f) =>
                      act.run(async () => {
                        const p = await upload(f, 'profile');
                        const { error } = await sb().from('profiles').update({ photo_path: p }).eq('id', me.id);
                        if (error) throw new Error(error.message);
                        setPhoto(p);
                        router.refresh();
                      })
                    }
                  />
                </div>
                <div>
                  <label className="label" htmlFor="bio">
                    Prezentare
                  </label>
                  <textarea
                    id="bio"
                    className="field"
                    maxLength={1000}
                    value={bio}
                    onChange={(e) => {
                      setBio(e.target.value);
                      later('profiles', { bio: e.target.value });
                    }}
                  />
                </div>
                <div>
                  <label className="label" htmlFor="exp-a">
                    Ani de experiență cu animale
                  </label>
                  <input
                    id="exp-a"
                    className="field num sm:w-40"
                    inputMode="numeric"
                    maxLength={2}
                    value={st.experience_years || ''}
                    onChange={(e) => setS({ experience_years: Math.min(70, +e.target.value.replace(/\D/g, '') || 0) })}
                  />
                </div>
                <div>
                  <label className="label" htmlFor="exp-t">
                    Experiența ta
                  </label>
                  <textarea
                    id="exp-t"
                    className="field"
                    maxLength={1000}
                    value={st.experience_text}
                    onChange={(e) => setS({ experience_text: e.target.value })}
                  />
                </div>
                <fieldset>
                  <legend className="label">Oferi serviciul ca</legend>
                  {[
                    ['particular', 'Persoană particulară'],
                    ['profesionist', 'Profesionist, în cadrul unei activități înregistrate'],
                  ].map(([k, t]) => (
                    <label key={k} className="check">
                      <input type="radio" name="prestator" checked={st.provider_type === k} onChange={() => setS({ provider_type: k })} />
                      {t}
                    </label>
                  ))}
                  <p className="hint">Este declarația ta și apare pe anunț. Aplicația nu o verifică.</p>
                </fieldset>
              </>
            )}
            {step === 5 && (
              <>
                <h2>{l.status === 'draft' || l.status === 'rejected' ? 'Verifică și trimite' : 'Starea anunțului'}</h2>
                <div className="card overflow-hidden">
                  {l.listing_photos[0] && <img src={publicPhoto(l.listing_photos[0].path)} alt="" className="h-52 w-full object-cover" />}
                  <div className="p-4">
                    <h3>{l.title || 'Fără titlu'}</h3>
                    <p className="text-soft">{l.places?.label ?? 'Zonă necompletată'}</p>
                    <p className={`num text-lg font-bold ${free ? 'text-leaf' : ''}`}>
                      {l.pricing_mode
                        ? priceLabel({ mode: l.pricing_mode, base_price_bani: l.base_price_bani, service: l.service })
                        : 'Tarif necompletat'}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link
                    className="btn btn-line"
                    href={`/anunt/${l.slug}`}
                    onClick={() => {
                      flush();
                    }}
                  >
                    Previzualizează anunțul
                  </Link>
                  <Link className="btn btn-line" href="/calendar">
                    Calendarul meu
                  </Link>
                </div>
                {['draft', 'rejected'].includes(l.status) && (
                  <>
                    {missing.length > 0 ? (
                      <Alert tone="wait">Mai ai de completat: {missing.join(', ')}.</Alert>
                    ) : (
                      <p>Un moderator verifică anunțul înainte să apară în căutări. Primești un mesaj când este publicat.</p>
                    )}
                    {!me.adult && (
                      <label className="check">
                        <input type="checkbox" checked={adult} onChange={(e) => setAdult(e.target.checked)} />
                        Declar că am cel puțin 18 ani
                      </label>
                    )}
                    <button
                      type="button"
                      className="btn btn-main w-full sm:w-auto"
                      disabled={missing.length > 0 || act.busy || !adult || saved === 'wait'}
                      onClick={() => status('submit')}
                    >
                      Trimite la verificare
                    </button>
                  </>
                )}
                {l.status === 'pending' && <Alert tone="wait">Anunțul așteaptă verificarea. Îl poți edita între timp.</Alert>}
                {l.status === 'approved' && (
                  <Alert tone="good">Anunțul este public.{l.needs_review && ' Ultimele modificări vor fi recitite de un moderator.'}</Alert>
                )}
                {l.status === 'paused' && (
                  <Alert tone="wait">Anunțul este în pauză și nu apare în căutări. Rezervările existente rămân valabile.</Alert>
                )}
                <div className="flex flex-wrap gap-2">
                  {l.status === 'approved' && (
                    <button type="button" className="btn btn-line" disabled={act.busy} onClick={() => status('pause')}>
                      Pune pauză
                    </button>
                  )}
                  {l.status === 'paused' && (
                    <button type="button" className="btn btn-main" disabled={act.busy} onClick={() => status('resume')}>
                      Reactivează
                    </button>
                  )}
                  <button type="button" className="btn btn-danger" disabled={act.busy} onClick={() => status('archive')}>
                    Arhivează
                  </button>
                </div>
              </>
            )}
            <Alert>{act.error}</Alert>
            {step < 5 && (
              <div className="flex justify-between gap-3 border-t border-line pt-4">
                {step > 0 ? (
                  <button
                    type="button"
                    className="btn btn-line"
                    onClick={() => {
                      flush();
                      setStep(step - 1);
                      window.scrollTo(0, 0);
                    }}
                  >
                    Înapoi
                  </button>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  className="btn btn-main"
                  onClick={() => {
                    flush();
                    setStep(step + 1);
                    window.scrollTo(0, 0);
                  }}
                >
                  Continuă
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
