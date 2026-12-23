import { lei, lineLabel, units, type Quote } from '@/lib/domain';
export function QuoteView({ q, final = false, to = 'gazdei' }: { q: Quote; final?: boolean; to?: string }) {
  if (q.mode === 'GRATUIT')
    return (
      <div className="num" data-testid="total">
        <p className="flex justify-between gap-4 text-lg font-bold">
          <span>Ajutor gratuit</span>
          <span>Total 0 lei</span>
        </p>
        <p className="hint">{units(q.service, q.units)}, fără suplimente. Comision platformă 0 lei.</p>
      </div>
    );
  return (
    <dl className="num space-y-1.5" data-testid="total">
      {q.lines.map((l, i) => (
        <div key={i} className="flex justify-between gap-4">
          <dt>{lineLabel(q, l)}</dt>
          <dd className="whitespace-nowrap">{lei(l.total_bani)}</dd>
        </div>
      ))}
      <div className="flex justify-between gap-4 text-soft">
        <dt>Comision platformă</dt>
        <dd>0 lei</dd>
      </div>
      <div className="flex justify-between gap-4 border-t border-line pt-2 text-lg font-bold">
        <dt>{final ? `Total de plătit direct ${to}` : 'Total estimat'}</dt>
        <dd className="whitespace-nowrap">{lei(q.total_bani)}</dd>
      </div>
    </dl>
  );
}
