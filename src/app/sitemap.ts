import type { MetadataRoute } from 'next';
import { createClient } from '@supabase/supabase-js';
import { SITE_URL, SUPABASE_KEY, SUPABASE_URL } from '@/lib/config';
export const dynamic = 'force-dynamic';
/** Doar pagini publice și anunțuri aprobate, niciodată cele demo. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (process.env.PUBLIC_INDEXING !== '1') return [];
  const { data } = await createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false } }).rpc('public_listing_urls');
  return [
    ...['', '/siguranta', '/reguli', '/ajutor', '/termeni', '/confidentialitate'].map((p) => ({ url: SITE_URL + p })),
    ...((data ?? []) as { slug: string; updated_at: string }[]).map((l) => ({ url: `${SITE_URL}/anunt/${l.slug}`, lastModified: l.updated_at })),
  ];
}
