'use client';
import dynamic from 'next/dynamic';
import Link from '@/components/link';
import { useRouter } from 'next/navigation';
import { useState, useSyncExternalStore } from 'react';
import { ListingCard } from '@/components/listing-card';
import { SearchForm } from '@/components/search-form';
import { Alert, Icon, Sheet, useAction } from '@/components/ui';
import { count, lei, petsSummary, SERVICE } from '@/lib/domain';
import { complete, describe } from '@/lib/dates';
import { writeSearch, type Search } from '@/lib/search-params';
import { sb } from '@/lib/supabase-browser';
import type { SearchResult } from '@/lib/types';
const ZoneMap = dynamic(() => import('@/components/map'), { ssr: false, loading: () => <div className="h-full bg-mist" /> });
const WIDE = '(min-width: 64rem)';
/** Harta laterală se montează numai pe ecran mare, ca telefonul să nu descarce o hartă pe care nu o arată. */
const useWide = () =>
  useSyncExternalStore(
    (cb) => {
      const q = matchMedia(WIDE);
      q.addEventListener('change', cb);
      return () => q.removeEventListener('change', cb);
    },
    () => matchMedia(WIDE).matches,
    () => false,
  );

export function Results({ s, r, signed }: { s: Search; r: SearchResult; signed: boolean }) {
  const router = useRouter();
  const [edit, setEdit] = useState(false);
  const [filters, setFilters] = useState(false);
  const wide = useWide();
  const [map, setMap] = useState(false);
  const [active, setActive] = useState<string | null>(null);
  const [cmp, setCmp] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);
  const act = useAction();
  const [f, setF] = useState(s);
  const url = (p: Partial<Search>) => `/cauta?${writeSearch({ ...s, page: 1, ...p })}`;
  const go = (p: Partial<Search>) => router.push(url(p));
  const back = url({ page: s.page });
  const dated = complete(s.service, s.schedule);
  const q = writeSearch({ service: s.service, schedule: s.schedule, pets: s.pets, place: s.place, placeLabel: s.placeLabel });
  const n = [s.max, s.home, s.fenced, s.noPets, s.noKids, s.smokeFree, s.exp, s.radius !== 5].filter(Boolean).length;
  const pages = Math.ceil(r.total / 20);
  const home = s.service === 'boarding' || s.service === 'day_care';
  const save = () =>
    act.run(async () => {
      if (!signed) {
        router.push(`/cont?next=${encodeURIComponent(back)}`);
        return;
      }
      const { error } = await sb()
        .from('saved_searches')
        .insert({
          label: `${SERVICE[s.service].short}, ${s.placeLabel || 'toată țara'}`.slice(0, 160),
          query: writeSearch(s),
          service: s.service,
          place_id: s.place,
          radius_km: s.radius,
        });
      if (error && error.code !== '23505') throw new Error(error.message);
      setSaved(true);
    });
  const mapEl = (cardBelow = false) => (
    <ZoneMap
      cardBelow={cardBelow}
      className="h-full w-full"
      center={r.place!}
      county={r.place!.county}
      zoom={r.place!.kind === 'judet' ? 9 : 12}
      pins={r.items.map((l) => ({
        id: l.id,
        lat: l.lat,
        lon: l.lon,
        text: l.mode === 'GRATUIT' ? 'Gratuit' : lei(l.quote?.total_bani ?? l.base_price_bani ?? 0),
        label: `${l.title}, ${l.place}`,
      }))}
      active={active}
      onPick={(id) => {
        setActive(id);
        document.getElementById(`a-${id}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      }}
    />
  );
  const picked = r.items.find((x) => x.id === active);
  return (
    <div className="wrap max-w-7xl pt-4">
      <h1 className="sr-only">Îngrijitori, {SERVICE[s.service].name}</h1>
      <button type="button" onClick={() => setEdit(true)} className="card flex w-full items-center gap-3 px-4 py-3 text-left hover:border-voronet">
        <span className="sr-only">Modifică căutarea: </span>
        <Icon n="search" className="text-voronet" />
        <span className="min-w-0 flex-1">
          <strong className="block truncate">
            {SERVICE[s.service].short} · {s.placeLabel || 'Toată țara'}
          </strong>
          <span className="block truncate text-[.95rem] text-soft">
            {describe(s.service, s.schedule)} · {s.pets.length ? petsSummary(s.pets) : 'orice animal'}
          </span>
        </span>
        <span className="link hidden sm:inline">Modifică</span>
      </button>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Preț" className="flex w-full gap-1 sm:w-auto">
          {(
            [
              ['all', 'Toate'],
              ['free', 'Doar gratuit'],
              ['paid', 'Contra cost'],
            ] as const
          ).map(([k, t]) => (
            <button
              key={k}
              type="button"
              className="chip flex-1 justify-center whitespace-nowrap px-1.5 sm:flex-none sm:px-3"
              aria-pressed={s.mode === k}
              onClick={() => go({ mode: k, max: k === 'free' ? null : s.max })}
            >
              {t}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="chip"
          data-on={n > 0}
          onClick={() => {
            setF(s);
            setFilters(true);
          }}
        >
          <Icon n="filter" size={18} />
          Filtre{n > 0 && ` (${n})`}
        </button>
        <label className="flex flex-1 items-center gap-2 sm:flex-none">
          <span className="sr-only">Ordonează</span>
          <select className="chip w-full" value={s.sort} onChange={(e) => go({ sort: e.target.value })}>
            <option value="">Recomandate</option>
            <option value="pret">Preț crescător</option>
            <option value="distanta">Cele mai apropiate</option>
            <option value="recenzii">Recenzii</option>
            <option value="disponibilitate">Calendar actualizat recent</option>
          </select>
        </label>
      </div>
      <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]">
        <div>
          <p role="status" className="mb-3 font-semibold">
            {r.total === 0
              ? 'Niciun rezultat pentru filtrele alese'
              : count(r.total, ['îngrijitor potrivit', 'îngrijitori potriviți', 'de îngrijitori potriviți'])}
            {r.total > 0 && !dated && (
              <span className="block font-normal text-soft">Alege datele ca să vezi doar persoanele disponibile și prețul total.</span>
            )}
          </p>
          {r.total > 0 && !s.sort && (
            <details className="mb-3 text-[.95rem]">
              <summary className="py-2 font-semibold text-voronet">Cum sunt ordonate rezultatele</summary>
              <p className="text-soft">
                Contează apropierea de zona ta, recenziile, cât de recent a fost actualizat calendarul și disponibilitatea. Profilurile noi primesc un
                avantaj în primele 60 de zile. Nimeni nu poate plăti pentru o poziție mai bună.
              </p>
            </details>
          )}
          {map && (
            <div data-testid="harta-telefon" className="fixed inset-x-0 bottom-0 top-16 z-[12] isolate bg-paper lg:hidden [&_.leaflet-top]:top-10!">
              {r.place ? mapEl(true) : <p className="p-6">Alege o localitate ca să vezi harta.</p>}
              {picked && (
                <div className="absolute inset-x-3 bottom-36">
                  <ListingCard l={picked} href={`/anunt/${picked.slug}?${q}`} signed={signed} back={back} />
                </div>
              )}
            </div>
          )}
          <ul className="space-y-3">
            {r.items.map((l, i) => (
              <li
                key={l.id}
                id={`a-${l.id}`}
                onMouseEnter={() => setActive(l.id)}
                className={`scroll-mt-24 rounded-card ${active === l.id ? 'ring-2 ring-voronet' : ''}`}
              >
                <ListingCard
                  l={l}
                  href={`/anunt/${l.slug}?${q}`}
                  signed={signed}
                  back={back}
                  eager={i < 3}
                  compare={cmp.includes(l.slug)}
                  onCompare={() => setCmp(cmp.includes(l.slug) ? cmp.filter((x) => x !== l.slug) : [...cmp, l.slug].slice(-3))}
                />
              </li>
            ))}
          </ul>
          {r.total === 0 && (
            <div className="panel space-y-4">
              <p>Nu am schimbat nimic în căutarea ta. Poți încerca una dintre variantele de mai jos.</p>
              <div className="flex flex-wrap gap-2">
                {s.radius < 15 && s.place && (
                  <Link className="btn btn-soft" href={url({ radius: 15 })}>
                    Caută până la 15 km
                  </Link>
                )}
                {(n > 0 || s.mode !== 'all') && (
                  <Link
                    className="btn btn-soft"
                    href={url({ mode: 'all', max: null, home: '', fenced: false, noPets: false, noKids: false, smokeFree: false, exp: null })}
                  >
                    Renunță la filtre
                  </Link>
                )}
                <button type="button" className="btn btn-soft" onClick={() => setEdit(true)}>
                  Schimbă datele
                </button>
                <Link className="btn btn-main" href={`/cereri/nou?${q}`}>
                  Publică o cerere
                </Link>
              </div>
            </div>
          )}
          <div className="mt-5 flex flex-wrap items-center gap-3">
            {pages > 1 && (
              <nav aria-label="Pagini" className="flex items-center gap-3">
                {s.page > 1 && (
                  <Link className="btn btn-line" href={url({ page: s.page - 1 })}>
                    Înapoi
                  </Link>
                )}
                <span className="num">
                  Pagina {s.page} din {pages}
                </span>
                {s.page < pages && (
                  <Link className="btn btn-line" href={url({ page: s.page + 1 })}>
                    Mai departe
                  </Link>
                )}
              </nav>
            )}
            <button type="button" className="btn btn-line" disabled={saved || act.busy} onClick={save}>
              <Icon n="heart" size={18} />
              {saved ? 'Căutare salvată' : 'Salvează căutarea'}
            </button>
          </div>
          <Alert>{act.error}</Alert>
        </div>
        <div className="hidden lg:block">
          <div className="sticky top-20 h-[calc(100dvh-7rem)] overflow-hidden rounded-card border border-line">
            {r.place ? wide && mapEl() : <p className="p-6 text-soft">Alege o localitate ca să vezi harta. Lista funcționează și fără ea.</p>}
          </div>
        </div>
      </div>
      <button
        type="button"
        className="btn btn-main fixed bottom-18 left-1/2 z-20 -translate-x-1/2 shadow-lift lg:hidden"
        onClick={() => setMap(!map)}
      >
        <Icon n={map ? 'list' : 'map'} />
        {map ? 'Listă' : 'Hartă'}
      </button>
      {cmp.length > 0 && (
        <div className="fixed inset-x-0 bottom-32 z-20 mx-auto flex w-fit items-center gap-3 rounded-lg bg-ink py-2 pl-4 pr-2 text-white shadow-lift lg:bottom-6">
          <span>{cmp.length === 1 ? 'Alege încă unul' : `${cmp.length} de comparat`}</span>
          {cmp.length > 1 && (
            <Link className="btn bg-sun text-ink" href={`/compara?a=${cmp.join(',')}&${q}`}>
              Compară
            </Link>
          )}
          <button type="button" aria-label="Golește comparația" className="grid size-11 place-items-center" onClick={() => setCmp([])}>
            <Icon n="x" />
          </button>
        </div>
      )}
      <Sheet open={edit} onClose={() => setEdit(false)} title="Modifică căutarea">
        <SearchForm initial={s} onDone={() => setEdit(false)} />
      </Sheet>
      <Sheet
        open={filters}
        onClose={() => setFilters(false)}
        title="Filtre"
        foot={
          <div className="flex justify-between gap-3">
            <button
              type="button"
              className="btn btn-line"
              onClick={() => setF({ ...s, radius: 5, max: null, home: '', fenced: false, noPets: false, noKids: false, smokeFree: false, exp: null })}
            >
              Golește
            </button>
            <button
              type="button"
              className="btn btn-main"
              onClick={() => {
                setFilters(false);
                go(f);
              }}
            >
              Arată rezultatele
            </button>
          </div>
        }
      >
        <div className="space-y-4">
          <div>
            <label className="label" htmlFor="raza">
              Distanța față de zona aleasă
            </label>
            <select id="raza" className="field" value={f.radius} onChange={(e) => setF({ ...f, radius: +e.target.value })}>
              {[2, 5, 10, 15, 30, 50].map((x) => (
                <option key={x} value={x}>
                  până la {x} km
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="buget">
              Buget total, în lei
            </label>
            <input
              id="buget"
              className="field num"
              inputMode="numeric"
              disabled={!dated || f.mode === 'free'}
              value={f.max ?? ''}
              onChange={(e) => setF({ ...f, max: +e.target.value.replace(/\D/g, '').slice(0, 6) || null })}
            />
            {!dated && <p className="hint">Alege mai întâi datele, ca să putem calcula totalul.</p>}
          </div>
          {home && (
            <div>
              <label className="label" htmlFor="tip">
                Locuința gazdei
              </label>
              <select id="tip" className="field" value={f.home} onChange={(e) => setF({ ...f, home: e.target.value as Search['home'] })}>
                <option value="">Oricare</option>
                <option value="apartament">Apartament</option>
                <option value="casa">Casă</option>
              </select>
            </div>
          )}
          <div>
            <label className="label" htmlFor="exp">
              Experiență
            </label>
            <select id="exp" className="field" value={f.exp ?? ''} onChange={(e) => setF({ ...f, exp: +e.target.value || null })}>
              <option value="">Oricâtă</option>
              <option value="1">cel puțin un an</option>
              <option value="3">cel puțin 3 ani</option>
              <option value="5">cel puțin 5 ani</option>
            </select>
          </div>
          {home && (
            <div>
              {(
                [
                  ['fenced', 'Curte împrejmuită'],
                  ['noPets', 'Fără alte animale în casă'],
                  ['noKids', 'Fără copii în locuință'],
                  ['smokeFree', 'Fără fumat în locuință'],
                ] as const
              ).map(([k, t]) => (
                <label key={k} className="check">
                  <input type="checkbox" checked={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.checked })} />
                  {t}
                </label>
              ))}
            </div>
          )}
        </div>
      </Sheet>
    </div>
  );
}
