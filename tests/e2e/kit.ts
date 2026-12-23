import { test as base, expect, type Browser, type Page } from '@playwright/test';
import sharp from 'sharp';
import type { Client } from 'pg';
import { db, day, person, type Person } from '../db/helpers';
export { expect, day };
export * from '../db/helpers';
export const PASS = 'Parola-test-1';
type Fx = { sql: Client; open: (p?: Person | null, path?: string) => Promise<Page>; errors: string[] };
/** `open` pornește un browser separat pentru fiecare persoană și reține orice eroare de consolă. */
export const test = base.extend<Fx>({
  sql: async ({}, run) => {
    const c = await db();
    await run(c);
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
      // Safari raportează astfel cererile întrerupte de trecerea la altă pagină, nu un defect al paginii.
      const cut = (t: string) => info.project.name === 'webkit' && /due to access control checks|Failed to fetch RSC payload.*Load failed/.test(t);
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
export const people = async (sql: Client, ...names: string[]) => {
  const r: Person[] = [];
  for (const n of names) r.push(await person(sql, n));
  return r;
};
export const isPhone = (page: Page) => (page.viewportSize()?.width ?? 0) < 1024;
/** Alege zilele în calendar, cu navigare pe luni. */
export async function pickDates(page: Page, from: string, to?: string, label = /^Când/) {
  await page.getByRole('button', { name: label }).filter({ visible: true }).first().click();
  const dlg = page.getByRole('dialog').last();
  for (const d of to ? [from, to] : [from]) {
    const cell = dlg.locator(`#zi-${d}`);
    for (let i = 0; i < 14 && !(await cell.count()); i++) await dlg.getByRole('button', { name: 'Luna următoare' }).click();
    await cell.click();
  }
  if (await dlg.getByRole('button', { name: 'Aplică' }).count()) await dlg.getByRole('button', { name: 'Aplică' }).click();
}
export async function pickPlace(page: Page, q: string, option: RegExp | string) {
  await page.getByRole('combobox', { name: 'Localitate sau cartier' }).filter({ visible: true }).fill(q);
  await page.getByRole('option', { name: option }).first().click();
}
/** Panoul de cerere: pe telefon se deschide dintr-o foaie. */
export async function openPanel(page: Page) {
  if (isPhone(page)) await page.getByRole('button', { name: 'Trimite cererea' }).first().click();
}
export const sendRequest = (page: Page) => page.getByRole('button', { name: 'Trimite cererea' }).filter({ visible: true }).last().click();
export async function tab(page: Page, t: 'Rezervarea' | 'Conversația') {
  if (isPhone(page)) await page.getByRole('button', { name: t, exact: true }).click();
}
export async function say(page: Page, text: string) {
  await tab(page, 'Conversația');
  await page.getByPlaceholder('Scrie un mesaj').fill(text);
  await page.getByRole('button', { name: 'Trimite mesajul' }).click();
  await expect(page.getByTestId('mesaje').getByText(text)).toBeVisible();
}
export const photo = async (color = '#e0a030') => ({
  name: 'poza.jpg',
  mimeType: 'image/jpeg',
  buffer: await sharp({ create: { width: 1600, height: 1200, channels: 3, background: color } })
    .jpeg()
    .toBuffer(),
});
/** Mută rezervarea în timp, ca să putem parcurge predarea și finalul fără să așteptăm zile. */
export const shift = (sql: Client, id: string, startInHours: number, endInHours: number) =>
  sql.query(`update public.bookings set starts_at = now() + make_interval(hours => $2), ends_at = now() + make_interval(hours => $3) where id = $1`, [
    id,
    startInHours,
    endInHours,
  ]);
export const idOf = (page: Page) => page.url().match(/rezervari\/([0-9a-f-]{36})/)![1];
