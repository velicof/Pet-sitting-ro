import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { serverClient } from '@/lib/supabase-server';
export const runtime = 'nodejs';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const KINDS = ['listing', 'profile', 'pet', 'chat', 'journal'];
const fail = (error: string, status: number) => Response.json({ error }, { status, headers: { 'Cache-Control': 'no-store' } });
/** Recodifică imaginea: orientarea se aplică, iar metadatele (inclusiv GPS) dispar. Încărcarea folosește drepturile utilizatorului. */
export async function POST(req: Request) {
  const origin = req.headers.get('origin');
  if (origin && new URL(origin).host !== req.headers.get('host')) return fail('Cerere respinsă.', 403);
  if (+(req.headers.get('content-length') ?? 0) > 4_400_000) return fail('Fotografia este prea mare. Alege una sub 4 MB.', 413);
  const sb = await serverClient();
  const { data } = await sb.auth.getUser();
  if (!data.user) return fail('Intră în cont ca să continui.', 401);
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return fail('Fișierul nu a ajuns complet. Încearcă din nou.', 400);
  }
  const file = form.get('file'),
    kind = String(form.get('kind')),
    ref = String(form.get('ref') ?? '');
  if (!(file instanceof File) || !KINDS.includes(kind)) return fail('Fișierul nu poate fi folosit.', 400);
  const isPublic = kind === 'listing' || kind === 'profile';
  if (!isPublic && !UUID.test(ref)) return fail('Fișierul nu poate fi folosit.', 400);
  if (file.size > 4_300_000) return fail('Fotografia este prea mare. Alege una sub 4 MB.', 413);
  let full: Buffer, small: Buffer;
  try {
    const buf = Buffer.from(await file.arrayBuffer());
    const meta = await sharp(buf, { limitInputPixels: 50_000_000 }).metadata();
    if (!['jpeg', 'png', 'webp', 'heif', 'avif'].includes(meta.format ?? '')) return fail('Folosește o fotografie JPG, PNG sau WebP.', 415);
    const img = sharp(buf, { limitInputPixels: 50_000_000 }).rotate();
    [full, small] = await Promise.all([
      img.clone().resize(1600, 1600, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 80 }).toBuffer(),
      img.clone().resize(480, 480, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 72 }).toBuffer(),
    ]);
  } catch {
    return fail('Fișierul nu este o fotografie validă.', 415);
  }
  const path = `${kind}/${isPublic ? data.user.id : ref}/${randomUUID()}.webp`;
  const bucket = sb.storage.from(isPublic ? 'public-media' : 'private-media');
  const opt = { contentType: 'image/webp', cacheControl: isPublic ? '31536000' : '0' };
  const res = await Promise.all([bucket.upload(path, full, opt), bucket.upload(path.replace('.webp', '_t.webp'), small, opt)]);
  if (res.some((r) => r.error)) return fail('Nu ai dreptul să adaugi fotografia aici.', 403);
  return Response.json({ path }, { headers: { 'Cache-Control': 'no-store' } });
}
