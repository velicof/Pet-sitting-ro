import Link from '@/components/link';
import { SearchForm } from '@/components/search-form';
import { Icon } from '@/components/ui';
import { readSearch } from '@/lib/search-params';
export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const s = readSearch(await searchParams);
  return (
    <>
      <section className="bg-haze">
        <div className="wrap grid gap-6 py-6 sm:py-10 lg:grid-cols-[1fr_17rem] lg:gap-10">
          <div>
            <h1 className="mb-4">De ce ai nevoie?</h1>
            <div className="card p-4 shadow-lift sm:p-6">
              <SearchForm initial={s} />
            </div>
          </div>
          <aside className="flex flex-col gap-3 sm:flex-row lg:flex-col lg:pt-14">
            <Link href="/cereri/nou" className="card flex-1 p-4 hover:border-voronet lg:flex-none">
              <Icon n="list" className="mb-2 text-voronet" />
              <strong className="block">Public o cerere</strong>
              <span className="hint">Descrii ce ai nevoie și primești oferte private.</span>
            </Link>
            <Link href="/anunturi" className="card flex-1 p-4 hover:border-voronet lg:flex-none">
              <Icon n="paw" className="mb-2 text-voronet" />
              <strong className="block">Ofer îngrijire</strong>
              <span className="hint">Gratuit sau la tariful tău, pentru fiecare serviciu.</span>
            </Link>
          </aside>
        </div>
      </section>
      <section className="wrap grid gap-8 py-10 md:grid-cols-[1.1fr_1fr] md:py-14">
        <div>
          <h2 className="mb-4 text-2xl">Cum decurge</h2>
          <ol className="space-y-5">
            {[
              ['Trimiți o cerere', 'Alegi îngrijitorul, datele și animalul. Cererea nu te obligă la nimic.'],
              ['Vă cunoașteți', 'Vorbiți în conversația privată și stabiliți o întâlnire într-un loc public.'],
              ['Confirmați amândoi', 'Prețul și programul devin valabile abia când le acceptați amândoi.'],
              ['Primești noutăți', 'Vezi în jurnal mesele, plimbările și fotografiile. La final, lăsați recenzii.'],
            ].map(([t, d], i) => (
              <li key={t} className="flex gap-4">
                <span className="num grid size-9 flex-none place-items-center rounded-full bg-sun font-display font-bold">{i + 1}</span>
                <div>
                  <h3>{t}</h3>
                  <p className="text-soft">{d}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
        <div className="panel h-fit">
          <h2 className="mb-3">Cum circulă banii</h2>
          <dl className="num space-y-2">
            <div className="flex justify-between gap-4">
              <dt>Cazare 3 × 90 lei</dt>
              <dd>270 lei</dd>
            </div>
            <div className="flex justify-between gap-4 text-soft">
              <dt>Comision platformă</dt>
              <dd>0 lei</dd>
            </div>
            <div className="flex justify-between gap-4 border-t border-line pt-2 font-bold">
              <dt>Total de plătit direct gazdei</dt>
              <dd>270 lei</dd>
            </div>
          </dl>
          <p className="hint mt-3">
            Exemplu. Îngrijitorul alege tariful sau oferă ajutorul gratuit. Plătiți direct între voi, iar aplicația păstrează doar acordul.
          </p>
          <p className="mt-3">
            <Link className="link" href="/siguranta">
              Cum rămâneți în siguranță
            </Link>
          </p>
        </div>
      </section>
    </>
  );
}
