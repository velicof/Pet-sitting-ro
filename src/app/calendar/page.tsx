import Link from '@/components/link';
import { Empty } from '@/components/ui';
import { addDays, today } from '@/lib/dates';
import { requireMe, rpc, serverClient } from '@/lib/supabase-server';
import { SitterCalendar, type Day, type Week } from './view';
export const metadata = { title: 'Calendarul meu' };
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const q = await searchParams;
  const me = await requireMe('/calendar');
  const sb = await serverClient();
  const now = today();
  const month = /^20\d{2}-(0[1-9]|1[0-2])$/.test(q.luna ?? '') ? q.luna! : now.slice(0, 7);
  const last = addDays(addDays(`${month}-01`, 32).slice(0, 7) + '-01', -1);
  const [{ data: st }, { data: w }, days] = await Promise.all([
    sb.from('sitter_settings').select('calendar_confirmed_at').eq('user_id', me.id).maybeSingle(),
    sb.from('sitter_weekly').select('weekday,start_min,end_min').eq('user_id', me.id).order('weekday'),
    rpc<Day[]>('sitter_calendar', { p_from: `${month}-01`, p_to: last }),
  ]);
  if (!st)
    return (
      <div className="wrap-narrow pt-6">
        <h1 className="mb-4">Calendarul meu</h1>
        <Empty title="Calendarul apare după primul anunț">
          <p>Creează un anunț și alegi apoi zilele în care ești disponibil.</p>
          <Link className="btn btn-main" href="/anunturi">
            Creează un anunț
          </Link>
        </Empty>
      </div>
    );
  return (
    <SitterCalendar
      key={month + JSON.stringify(w)}
      month={month}
      now={now}
      days={days}
      week={(w ?? []) as Week[]}
      confirmed={st.calendar_confirmed_at}
    />
  );
}
