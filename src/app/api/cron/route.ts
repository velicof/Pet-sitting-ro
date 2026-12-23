import { timingSafeEqual } from 'node:crypto';
import nodemailer from 'nodemailer';
import { createClient } from '@supabase/supabase-js';
import { APP_NAME, SITE_URL, SUPABASE_KEY, SUPABASE_URL } from '@/lib/config';
export const runtime = 'nodejs';
export const maxDuration = 60;
const same = (a: string, b: string) => {
  const x = Buffer.from(a),
    y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
type Mail = { id: number; email: string; first_name: string; title: string; body: string; href: string };
/** Întreținere și trimiterea e-mailurilor din coadă. Eșecul unui mesaj îl reprogramează, fără să oprească restul. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET,
    token = process.env.WORKER_TOKEN;
  if (!secret || !token) return Response.json({ error: 'neconfigurat' }, { status: 503 });
  if (!same(req.headers.get('authorization') ?? '', `Bearer ${secret}`)) return Response.json({ error: 'neautorizat' }, { status: 401 });
  const sb = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false } });
  const m = await sb.rpc('worker_maintenance', { p_token: token });
  if (m.error) return Response.json({ error: 'intretinere' }, { status: 500 });
  const out = { intretinere: m.data, trimise: 0, esuate: 0, email: !!process.env.SMTP_URL };
  if (process.env.SMTP_URL) {
    const smtp = nodemailer.createTransport(process.env.SMTP_URL, {
      from: process.env.MAIL_FROM,
      connectionTimeout: 8000,
      socketTimeout: 12000,
    } as never);
    const { data, error } = await sb.rpc('worker_claim_emails', { p_token: token, p_max: 20 });
    if (error) return Response.json({ error: 'coada' }, { status: 500 });
    for (const x of (data ?? []) as Mail[]) {
      let err: string | null = null;
      const url = SITE_URL + x.href;
      try {
        await smtp.sendMail({
          to: x.email,
          subject: x.title,
          messageId: `<notificare-${x.id}@${new URL(SITE_URL).hostname}>`,
          text: `Bună, ${x.first_name}!\n\n${x.body}\n\n${url}\n\nPoți opri aceste mesaje din Setări: ${SITE_URL}/setari`,
          html: `<div style="font-family:Arial,sans-serif;max-width:480px;color:#161c33;font-size:16px;line-height:1.5"><p>Bună, ${esc(x.first_name)}!</p><p>${esc(x.body)}</p><p><a href="${esc(url)}" style="background:#2446a8;color:#fff;padding:12px 18px;border-radius:8px;text-decoration:none;font-weight:bold;display:inline-block">Deschide ${esc(APP_NAME)}</a></p><p style="font-size:13px;color:#525b78">Poți opri aceste mesaje din <a href="${SITE_URL}/setari">Setări</a>.</p></div>`,
        });
        out.trimise++;
      } catch (e) {
        err = (e as { code?: string }).code ?? 'EROARE_SMTP';
        out.esuate++;
      }
      await sb.rpc('worker_email_result', { p_token: token, p_id: x.id, p_ok: !err, p_error: err });
    }
  }
  return Response.json(out, { headers: { 'Cache-Control': 'no-store' } });
}
