import { expect, type Page } from '@playwright/test';
import sharp from 'sharp';
/** Gesturi comune probelor locale și celor online. */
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
export const idOf = (page: Page) => page.url().match(/rezervari\/([0-9a-f-]{36})/)![1];
/** Safari raportează astfel cererile întrerupte de trecerea la altă pagină, nu un defect al paginii. */
export const cutBySafari = (t: string) => /due to access control checks|Failed to fetch RSC payload.*Load failed/.test(t);
