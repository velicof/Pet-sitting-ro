import type { Metadata } from 'next';
import { createHash } from 'node:crypto';
import { headers } from 'next/headers';
import { getMe, rpc } from '@/lib/supabase-server';
import { IS_DEMO } from '@/lib/config';
import { readSearch, toRpc, writeSearch } from '@/lib/search-params';
import type { SearchResult } from '@/lib/types';
import { Results } from './results';
export const metadata: Metadata = { title: 'Caută îngrijitori', robots: { index: false } };
/** Cheie tehnică: aceeași căutare repetată în aceeași oră se numără o singură dată. Adresa IP nu se păstrează. */
async function searchKey(q: string, user: string) {
  const h = await headers();
  const x = createHash('sha256')
    .update([Math.floor(new Date().getTime() / 36e5), user || (h.get('x-forwarded-for') ?? '') + (h.get('user-agent') ?? ''), q].join('|'))
    .digest('hex');
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-4${x.slice(13, 16)}-8${x.slice(17, 20)}-${x.slice(20, 32)}`;
}
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const s = readSearch(await searchParams);
  const me = await getMe();
  const r = await rpc<SearchResult>('search_listings', { p: toRpc(s, { search_key: await searchKey(writeSearch(s), me?.id ?? ''), demo: IS_DEMO }) });
  return <Results key={writeSearch(s)} s={{ ...s, placeLabel: r.place?.label ?? '' }} r={r} signed={!!me} />;
}
