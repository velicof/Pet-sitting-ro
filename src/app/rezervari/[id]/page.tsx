import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { requireMe, rpc, serverClient } from '@/lib/supabase-server';
import type { Booking, Message, Pet } from '@/lib/types';
import { BookingView } from './view';
export const metadata: Metadata = { title: 'Rezervare', referrer: 'no-referrer' };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireMe(`/rezervari/${id}`);
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const sb = await serverClient();
  const [b, msgs] = await Promise.all([
    rpc<Booking | null>('get_booking', { p_id: id }),
    sb.from('messages').select('id,sender_id,kind,body,image_path,created_at').eq('booking_id', id).order('id', { ascending: false }).limit(50),
  ]);
  if (!b) notFound();
  let myPets: Pet[] = [];
  if (b.role === 'owner' && ['requested', 'confirmed', 'in_progress'].includes(b.status))
    myPets = ((await sb.from('pets').select('*').eq('owner_id', me.id).is('archived_at', null).order('name')).data ?? []) as Pet[];
  return <BookingView b={b} me={me.id} adult={me.adult} myPets={myPets} first={((msgs.data ?? []) as Message[]).reverse()} />;
}
