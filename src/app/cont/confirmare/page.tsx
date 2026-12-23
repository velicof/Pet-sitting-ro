import type { Metadata } from 'next';
import { safeNext } from '@/lib/domain';
import { ConfirmLink } from './form';
export const metadata: Metadata = { title: 'Confirmare', referrer: 'no-referrer' };
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const q = await searchParams;
  const type = q.type === 'recovery' || q.type === 'email_change' ? q.type : 'email';
  return <ConfirmLink token={q.token_hash ?? ''} type={type} next={type === 'recovery' ? '/cont/parola-noua' : safeNext(q.next, '/panou')} />;
}
