import type { Page } from '@playwright/test';
import { day, expect, idOf, isPhone, openPanel, pickDates, pickPlace, say, sendRequest, tab, test } from './kit';
import { readEnv } from '../../scripts/lib.mjs';

const enter = async (p: Page, who: RegExp) => {
  await p.getByRole('link', { name: 'Conturi demo' }).click();
  await p.getByLabel('Parola demo').fill(readEnv('.env.demo').DEMO_PASSWORD);
  await p.getByRole('button', { name: who }).click();
  await p.waitForURL((u) => u.pathname !== '/demo');
};

// Exact pașii din README, cu conturile demo, fără ajustări în bază.
test('cele cinci minute din ghid: 270 lei și gratuit până la final', async ({ open, sql }) => {
  // Conturile demo sunt comune: telefonul și desktopul folosesc alte zile și alte ore, ca să poată rula odată.
  const phone = isPhone(await open(null, '/'));
  const night = phone ? 8 : 40;
  const hour = phone ? '10:00' : '13:00';
  test.setTimeout(120_000);
  const made: string[] = [];
  try {
    const ana = await open(null, '/');
    await enter(ana, /^Ana/);
    await pickPlace(ana, 'Drumul Taberei', /Drumul Taberei/);
    await pickDates(ana, day(night), day(night + 3));
    await ana.getByRole('button', { name: 'Câine', exact: true }).click();
    await ana.getByRole('button', { name: 'Caută îngrijitori' }).click();
    await ana.waitForURL(/\/cauta/);
    const card = ana.getByTestId('anunt').filter({ hasText: 'Parcul Moghioroș' });
    await expect(card).toContainText('270 lei în total');
    await card.getByRole('link').first().click();
    await ana.waitForURL(/\/anunt\//);
    await openPanel(ana);
    await sendRequest(ana);
    await ana.waitForURL(/\/rezervari\//);
    made.push(idOf(ana));

    const mihai = await open(null, '/');
    await enter(mihai, /^Mihai/);
    await mihai.goto(`/rezervari/${made[0]}`);
    await say(mihai, 'Bună, Ana! Sunt liber.');
    await tab(mihai, 'Rezervarea');
    await mihai.getByRole('button', { name: 'Confirmă rezervarea' }).click();
    await ana.getByRole('button', { name: 'Confirmă rezervarea' }).click();
    await expect(ana.getByText('Confirmată', { exact: true }).first()).toBeVisible();
    await expect(ana.getByTestId('total').first()).toContainText('270 lei');

    await ana.goto('/');
    await ana.getByRole('button', { name: /^Plimb/ }).click();
    await pickPlace(ana, 'Drumul Taberei', /Drumul Taberei/);
    await pickDates(ana, day(1), day(1));
    await ana.getByRole('button', { name: 'Câine', exact: true }).click();
    await ana.getByRole('button', { name: 'Caută îngrijitori' }).click();
    await ana.waitForURL(/\/cauta/);
    await ana.getByRole('button', { name: 'Doar gratuit' }).click();
    const free = ana.getByTestId('anunt').filter({ hasText: 'Mihai' });
    await expect(free).toContainText('Gratuit');
    await free.getByRole('link').first().click();
    await ana.waitForURL(/\/anunt\//);
    await openPanel(ana);
    await ana.getByLabel('Ora 1', { exact: true }).filter({ visible: true }).selectOption(hour);
    await sendRequest(ana);
    await ana.waitForURL(/\/rezervari\//);
    made.push(idOf(ana));
    await mihai.goto(`/rezervari/${made[1]}`);
    await mihai.getByRole('button', { name: 'Confirmă rezervarea' }).click();
    await ana.getByRole('button', { name: 'Confirmă rezervarea' }).click();
    await expect(ana.getByTestId('total').first()).toContainText('0 lei');
    const { rows } = await sql.query(`select starts_at < now() + interval '24 hours' ok from public.bookings where id = $1`, [made[1]]);
    if (rows[0].ok) {
      await mihai.getByRole('button', { name: 'Am primit animalul' }).click();
      await mihai.getByRole('button', { name: 'Îngrijirea s-a încheiat' }).click();
      await ana.getByRole('button', { name: 'Animalul este înapoi' }).click();
      await expect(ana.getByText('Finalizată', { exact: true }).first()).toBeVisible();
    }
  } finally {
    await sql.query(`delete from public.bookings where id = any($1::uuid[])`, [made]);
  }
});
