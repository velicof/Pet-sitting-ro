import { BUDGET, count, lei, petsSummary, SERVICE, SPECIES, units } from '@/lib/domain';
import { describe, fmtMonth } from '@/lib/dates';
import type { RequestBrief } from '@/lib/types';
export const budgetText = (r: { budget_mode: string; budget_bani: number | null }) =>
  r.budget_mode === 'BUGET' ? `Buget până la ${lei(r.budget_bani ?? 0)}` : BUDGET[r.budget_mode];
export function RequestInfo({ r }: { r: RequestBrief }) {
  const yn: Record<string, string> = { da: 'da', nu: 'nu', necunoscut: 'nu se știe' };
  return (
    <div className="space-y-2">
      <p className="font-semibold">{r.schedule ? describe(r.service, r.schedule) : `${fmtMonth(`${r.month}-01`)}, ${units(r.service, r.units)}`}</p>
      <p className="text-soft">{r.place}, zonă aproximativă</p>
      <p>{petsSummary(r.pets)}</p>
      {r.schedule && (
        <ul className="space-y-1 text-[.95rem]">
          {r.pets.map((p, i) => (
            <li key={i}>
              <strong>{SPECIES[p.species][0]}</strong>
              {p.age !== null && `, ${count(p.age, ['an', 'ani', 'de ani'])}`}. Câini: {yn[p.ok_dogs]}, pisici: {yn[p.ok_cats]}, copii:{' '}
              {yn[p.ok_kids]}.{p.temperament && ` ${p.temperament}`}
              {p.known_risks && (
                <span className="block">
                  <strong>Atenție:</strong> {p.known_risks}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      <p className={`font-semibold ${r.budget_mode === 'DOAR_GRATUIT' ? 'text-leaf' : ''}`}>{budgetText(r)}</p>
    </div>
  );
}
export const RequestTitle = ({ r }: { r: RequestBrief }) => <>{SERVICE[r.service].name}</>;
