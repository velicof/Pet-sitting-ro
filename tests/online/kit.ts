import { expect, test as base, type Page } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import { readEnv } from '../../scripts/lib.mjs';
import { cutBySafari } from '../e2e/kit-pagina';
export { expect };
export * from '../e2e/kit-pagina';
export { day } from '../db/helpers';
// Parola demo online stă separat: refacerea locală de la zero schimbă .env.demo.
const PASS = readEnv(process.env.ONLINE_PAROLA ?? '.env.online').DEMO_PASSWORD;
const url = process.env.ONLINE_SUPABASE_URL!,
  key = process.env.ONLINE_SUPABASE_KEY!;
/** Client obișnuit, cu cheia publicabilă: vede exact ce vede persoana respectivă. */
export const client = async (who?: string) => {
  const c = createClient(url, key, { auth: { persistSession: false } });
  if (who) expect((await c.auth.signInWithPassword({ email: `${who}@demo.invalid`, password: PASS })).error).toBeNull();
  return c;
};
type Fx = { enter: (who: RegExp | null) => Promise<Page>; shot: (p: Page, name: string) => Promise<void> };
/** `enter` deschide un browser separat, intră din /demo și cere ca sesiunea să nu aibă nicio eroare de consolă. */
export const test = base.extend<Fx>({
  enter: async ({ browser }, run, info) => {
    const cut = (t: string) => info.project.name.startsWith('safari') && cutBySafari(t);
    const errors: string[] = [];
    const all: { close: () => Promise<void> }[] = [];
    await run(async (who) => {
      const ctx = await browser.newContext();
      all.push(ctx);
      const p = await ctx.newPage();
      p.on('pageerror', (e) => !cut(e.message) && errors.push(e.message));
      p.on(
        'console',
        (m) => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && !cut(m.text()) && errors.push(m.text().slice(0, 300)),
      );
      await p.goto(process.env.ONLINE_LINK!);
      await p.goto('/demo');
      if (who) {
        await p.getByLabel('Parola demo').fill(PASS);
        await p.getByRole('button', { name: who }).click();
        await p.waitForURL((u) => u.pathname !== '/demo');
      }
      return p;
    });
    for (const c of all) await c.close();
    expect(errors, 'erori în consolă').toEqual([]);
  },
  shot: async ({}, run, info) => {
    await run(async (p, name) => {
      if (process.env.CAPTURI) await p.screenshot({ path: `${process.env.CAPTURI}/${info.project.name}-${name}.png` });
    });
  },
});
/** Ora întreagă, în București, la care un serviciu de mâine începe în mai puțin de 24 de ore. */
export const tomorrowHour = () => {
  const h = +new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Bucharest', hour: '2-digit', hourCycle: 'h23' }).format(new Date());
  if (h < 8) throw new Error('Proba de predare are nevoie de o oră de mâine aflată la mai puțin de 24 de ore. Rulează după 08:00.');
  return `${String(Math.min(h, 19)).padStart(2, '0')}:00`;
};
/** Deschide o adresă chiar dacă pagina își termină încă propria actualizare (WebKit întrerupe altfel navigarea). */
export const visit = (p: Page, url: string) =>
  expect(async () => {
    await p.goto(url);
  }).toPass({ timeout: 60_000 });
