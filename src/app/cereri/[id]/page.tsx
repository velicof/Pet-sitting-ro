import { notFound } from 'next/navigation';
import { requireMe, rpc } from '@/lib/supabase-server';
import type { RequestPage } from '@/lib/types';
import { OwnerRequest, SitterRequest } from './view';
export const metadata = { title: 'Cerere de îngrijire' };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireMe(`/cereri/${id}`);
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const r = await rpc<RequestPage | null>('get_care_request', { p_id: id });
  if (!r) notFound();
  return r.role === 'owner' ? <OwnerRequest r={r} /> : <SitterRequest r={r} adult={me.adult} id={id} />;
}
