import { readSearch, writeSearch } from '@/lib/search-params';
import { requireMe, serverClient } from '@/lib/supabase-server';
import type { Pet } from '@/lib/types';
import { NewRequest } from './form';
export const metadata = { title: 'Publică o cerere' };
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const raw = await searchParams;
  const s = readSearch(raw);
  const me = await requireMe(`/cereri/nou?${writeSearch(s)}`);
  const sb = await serverClient();
  const { data } = await sb.from('pets').select('*').eq('owner_id', me.id).is('archived_at', null).order('created_at');
  let label = s.placeLabel;
  let place = s.place;
  if (place) {
    const { data: p } = await sb.from('places').select('label,kind').eq('id', place).maybeSingle();
    if (p && p.kind !== 'judet') label = p.label;
    else {
      place = null;
      label = '';
    }
  }
  return <NewRequest initial={{ ...s, place, placeLabel: label }} pets={(data ?? []) as Pet[]} adult={me.adult} />;
}
