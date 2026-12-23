import { rpc } from '@/lib/supabase-server';
export async function GET() {
  try {
    await rpc('search_places', { p_q: 'cluj', p_limit: 1 });
    return Response.json({ ok: true });
  } catch {
    return Response.json({ ok: false }, { status: 503 });
  }
}
