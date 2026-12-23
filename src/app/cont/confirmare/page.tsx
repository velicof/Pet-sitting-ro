import type { Metadata } from 'next';
import { finalNext } from '@/lib/domain';
import { ConfirmLink, ReturnLink } from './form';
export const metadata: Metadata = { title: 'Confirmare', referrer: 'no-referrer' };
/**
 * Două forme de link: șablonul nostru trimite token_hash, iar șablonul implicit Supabase
 * (singurul permis pe planul Free fără SMTP propriu) confirmă întâi la el și revine cu un cod.
 */
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const q = await searchParams;
  const t = q.token_hash ? q.type : q.tip;
  const type = t === 'recovery' || t === 'email_change' ? t : 'email';
  const next = type === 'recovery' ? '/cont/parola-noua' : finalNext(q.next, type === 'email_change' ? '/setari' : '/panou');
  if (q.token_hash || !q.tip) return <ConfirmLink token={q.token_hash ?? ''} type={type} next={next} />;
  return <ReturnLink type={type} next={next} code={!!q.code} failed={!!q.error || !!q.error_code} />;
}
