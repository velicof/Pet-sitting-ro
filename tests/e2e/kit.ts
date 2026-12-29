import { test as base, expect, type Browser, type Page } from '@playwright/test';
import type { Client } from 'pg';
import { db, day, person, type Person } from '../db/helpers';
export { expect, day };
export * from '../db/helpers';
export * from './kit-pagina';
import { cutBySafari } from './kit-pagina';
export const PASS = 'Parola-test-1';
type Fx = { sql: Client; open: (p?: Person | null, path?: string) => Promise<Page>; errors: string[] };
/** `open` pornește un browser separat pentru fiecare persoană și reține orice eroare de consolă. */
export const test = base.extend<Fx>({
  sql: async ({}, run) => {
    const c = await db();
    await run(c);
    // Anunțurile unui test încheiat nu mai ocupă prima pagină de rezultate (24) a celorlalte.
    await c.query(`update public.listings set status = 'archived' where owner_id = any($1::uuid[])`, [made.splice(0)]);
    await c.end();
  },
  errors: async ({}, run) => {
    const e: string[] = [];
    await run(e);
    expect(e, 'erori în consolă').toEqual([]);
  },
  open: async ({ browser, contextOptions, errors, baseURL }, run, info) => {
    const all: { close: () => Promise<void> }[] = [];
    await run(async (p, path = '/panou') => {
      const { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch } = info.project.use;
      const ctx = await (browser as Browser).newContext({
        ...contextOptions,
        baseURL,
        viewport,
        userAgent,
        deviceScaleFactor,
        isMobile,
        hasTouch,
        locale: 'ro-RO',
        timezoneId: 'Europe/Bucharest',
      });
      all.push(ctx);
      const page = await ctx.newPage();
      const cut = (t: string) => info.project.name === 'webkit' && cutBySafari(t);
      page.on('pageerror', (e) => !cut(e.message) && errors.push(e.message));
      page.on('console', (m) => {
        if (cut(m.text())) return;
        if (m.type() === 'error' && !/Failed to load resource|ERR_INTERNET_DISCONNECTED|WebSocket/.test(m.text()))
          errors.push(m.text().slice(0, 400));
      });
      if (p) await login(page, p.email, path);
      else await page.goto(path);
      return page;
    });
    for (const c of all) await c.close();
  },
});
export async function login(page: Page, email: string, path = '/panou', pass = PASS) {
  await page.goto(`/cont?next=${encodeURIComponent(path)}`);
  await page.getByLabel('E-mail', { exact: true }).fill(email);
  await page.getByLabel('Parolă', { exact: true }).fill(pass);
  await page.locator('form').getByRole('button', { name: 'Intră în cont' }).click();
  await page.waitForURL((u) => u.pathname === path.split('?')[0]);
}
const made: string[] = [];
export const people = async (sql: Client, ...names: string[]) => {
  const r: Person[] = [];
  for (const n of names) r.push(await person(sql, n));
  made.push(...r.map((x) => x.id));
  return r;
};
/** Mută rezervarea în timp, ca să putem parcurge predarea și finalul fără să așteptăm zile. */
export const shift = (sql: Client, id: string, startInHours: number, endInHours: number) =>
  sql.query(`update public.bookings set starts_at = now() + make_interval(hours => $2), ends_at = now() + make_interval(hours => $3) where id = $1`, [
    id,
    startInHours,
    endInHours,
  ]);
