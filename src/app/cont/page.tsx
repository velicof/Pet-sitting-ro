import { redirect } from 'next/navigation';
import { GOOGLE_AUTH } from '@/lib/config';
import { safeNext } from '@/lib/domain';
import { getMe } from '@/lib/supabase-server';
import { AuthForm } from './form';
export const metadata = { title: 'Intră în cont' };
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const q = await searchParams;
  const next = safeNext(q.next);
  if (await getMe()) redirect(next);
  return <AuthForm next={next} google={GOOGLE_AUTH} fresh={q.nou === '1'} />;
}
