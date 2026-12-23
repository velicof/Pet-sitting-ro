import { lei, SERVICE, type Service } from '@/lib/domain';
type R = { num: number; den: number; incomplete: number };
export type M = {
  sitters_active: number;
  sitters_available_14d: number;
  searches: number;
  searches_empty: number;
  needs: number;
  needs_requests: number;
  needs_direct: number;
  reply_24h: R;
  median_reply_minutes: number | null;
  needs_confirmed: number;
  needs_completed: number;
  confirmed: number;
  cancelled: number;
  no_show: number;
  completed: number;
  completed_free: number;
  completed_paid: number;
  agreed_value_bani: number;
  platform_revenue_bani: number;
  return_60d: R;
  by_service: { service: Service; needs: number; confirmed: number; completed: number }[];
  by_place: { place: string; needs: number; confirmed: number; completed: number }[];
};
const pct = (a: number, b: number) => (b ? `${Math.round((100 * a) / b)}%` : 'fără date');
const S = ({ l, v, h }: { l: string; v: React.ReactNode; h?: string }) => (
  <div className="border-t border-line py-3">
    <dt className="text-soft">{l}</dt>
    <dd className="num text-2xl font-bold">{v}</dd>
    {h && <dd className="hint">{h}</dd>}
  </div>
);
const T = ({ head, rows }: { head: string; rows: [string, number, number, number][] }) => (
  <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={head}>
    <table className="num w-full text-left">
      <thead>
        <tr>
          <th scope="col" className="py-2">
            {head}
          </th>
          <th scope="col">Nevoi</th>
          <th scope="col">Confirmate</th>
          <th scope="col">Finalizate</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r[0]} className="border-t border-line">
            <th scope="row" className="py-2 pr-3 font-normal">
              {r[0]}
            </th>
            <td>{r[1]}</td>
            <td>
              {r[2]} ({pct(r[2], r[1])})
            </td>
            <td>{r[3]}</td>
          </tr>
        ))}
      </tbody>
    </table>
    {!rows.length && <p className="text-soft">Fără date în perioada aleasă.</p>}
  </div>
);
export function Metrics({ m }: { m: M }) {
  return (
    <div className="space-y-10">
      <section>
        <h2 className="mb-2">Rezervări</h2>
        <dl className="grid gap-x-8 sm:grid-cols-3" data-testid="statistici">
          <S l="Finalizate" v={m.completed} h={`${m.completed_paid} cu tarif, ${m.completed_free} gratuite`} />
          <S
            l="Valoare convenită a rezervărilor finalizate"
            v={lei(m.agreed_value_bani)}
            h="Suma ofertelor acceptate. Nu este o încasare și nu a fost verificată."
          />
          <S l="Venitul platformei" v={lei(m.platform_revenue_bani)} h="Comision 0%." />
          <S l="Confirmate" v={m.confirmed} />
          <S l="Anulate" v={m.cancelled} h={`${pct(m.cancelled, m.confirmed)} din confirmate`} />
          <S l="Neprezentări" v={m.no_show} />
        </dl>
      </section>
      <section>
        <h2 className="mb-2">Cerere</h2>
        <dl className="grid gap-x-8 sm:grid-cols-3">
          <S
            l="Nevoi distincte"
            v={m.needs}
            h={`${m.needs_requests} cereri publicate, ${m.needs_direct} contacte directe. Mai multe oferte la aceeași cerere se numără o singură dată.`}
          />
          <S
            l="Cu primul răspuns în 24 h"
            v={pct(m.reply_24h.num, m.reply_24h.den)}
            h={`${m.reply_24h.num} din ${m.reply_24h.den}. Încă în termen: ${m.reply_24h.incomplete}.`}
          />
          <S
            l="Timp median până la răspuns"
            v={
              m.median_reply_minutes === null
                ? 'fără date'
                : m.median_reply_minutes < 60
                  ? `${m.median_reply_minutes} min`
                  : `${(m.median_reply_minutes / 60).toFixed(1).replace('.', ',')} h`
            }
          />
          <S l="Nevoi confirmate" v={`${m.needs_confirmed} din ${m.needs}`} h={pct(m.needs_confirmed, m.needs)} />
          <S l="Căutări fără rezultat" v={`${m.searches_empty} din ${m.searches}`} h={pct(m.searches_empty, m.searches)} />
          <S
            l="Reveniri în 60 de zile"
            v={pct(m.return_60d.num, m.return_60d.den)}
            h={`${m.return_60d.num} din ${m.return_60d.den} proprietari. Cohorte incomplete: ${m.return_60d.incomplete}.`}
          />
        </dl>
      </section>
      <section>
        <h2 className="mb-2">Ofertă</h2>
        <dl className="grid gap-x-8 sm:grid-cols-3">
          <S l="Îngrijitori cu anunț publicat" v={m.sitters_active} />
          <S l="Cu zile libere în următoarele 14 zile" v={`${m.sitters_available_14d} din ${m.sitters_active}`} />
        </dl>
      </section>
      <section className="grid gap-8 lg:grid-cols-2">
        <T head="Serviciu" rows={m.by_service.map((x) => [SERVICE[x.service].name, x.needs, x.confirmed, x.completed])} />
        <T head="Zonă" rows={m.by_place.map((x) => [x.place, x.needs, x.confirmed, x.completed])} />
      </section>
    </div>
  );
}
