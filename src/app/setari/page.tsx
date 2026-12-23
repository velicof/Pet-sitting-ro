import { requireMe, serverClient } from '@/lib/supabase-server';
import { Settings } from './form';
export const metadata = { title: 'Setări cont' };
export default async function Page() {
  const me = await requireMe('/setari');
  const sb = await serverClient();
  const { data } = await sb.from('blocks').select('blocked_id,created_at').order('created_at');
  const ids = (data ?? []).map((b) => b.blocked_id as string);
  const names = ids.length ? ((await sb.from('profiles').select('id,first_name').in('id', ids)).data ?? []) : [];
  return <Settings me={me} blocked={ids.map((id) => ({ id, name: (names.find((n) => n.id === id)?.first_name as string) ?? 'Membru' }))} />;
}
