import { notFound } from 'next/navigation';
import { requireMe, serverClient } from '@/lib/supabase-server';
import { Wizard, type Draft, type Sitter } from './wizard';
export const metadata = { title: 'Editează anunțul' };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireMe(`/anunturi/${id}`);
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const sb = await serverClient();
  const [{ data: l }, { data: s }, { data: w }, { data: n }] = await Promise.all([
    sb
      .from('listings')
      .select('*,places(label,kind),listing_photos(id,path,position,alt),listing_special_prices(id,start_date,end_date,price_bani,label)')
      .eq('id', id)
      .eq('owner_id', me.id)
      .maybeSingle(),
    sb.from('sitter_settings').select('*').eq('user_id', me.id).maybeSingle(),
    sb.from('sitter_weekly').select('weekday').eq('user_id', me.id),
    sb.from('listing_moderation').select('note').eq('listing_id', id).maybeSingle(),
  ]);
  if (!l) notFound();
  const d = l as unknown as Draft;
  d.listing_photos.sort((a, b) => a.position - b.position);
  d.listing_special_prices.sort((a, b) => a.start_date.localeCompare(b.start_date));
  return (
    <Wizard
      key={d.id + d.status}
      l={d}
      sitter={s as Sitter}
      me={{ id: me.id, bio: me.bio, photo: me.photo, name: me.first_name, adult: me.adult }}
      days={w?.length ?? 0}
      note={n?.note ?? ''}
    />
  );
}
