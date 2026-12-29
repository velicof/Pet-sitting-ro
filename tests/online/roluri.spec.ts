import type { Page } from '@playwright/test';
import { client, day, expect, idOf, openPanel, pickDates, pickPlace, say, sendRequest, tab, test } from './kit';

async function search(p: Page, service: RegExp, from: string, to: string) {
  await p.goto('/');
  await p.getByRole('button', { name: service }).click();
  await pickPlace(p, 'Drumul Taberei', /Drumul Taberei/);
  await pickDates(p, from, to);
  await p.getByRole('button', { name: 'Câine', exact: true }).click();
  await p.getByRole('button', { name: 'Caută îngrijitori' }).click();
  await p.waitForURL(/\/cauta/);
}
/** Trimite cererea, discută și confirmă în ambele ferestre. Întoarce rezervarea. */
async function agree(ana: Page, mihai: Page, total: string, talk: string) {
  await openPanel(ana);
  await sendRequest(ana);
  await ana.waitForURL(/\/rezervari\//);
  const id = idOf(ana);
  await mihai.goto(`/rezervari/${id}`);
  await say(mihai, talk);
  await tab(ana, 'Conversația');
  // mesajul ajunge la Ana fără reîncărcare
  await expect(ana.getByTestId('mesaje').getByText(talk)).toBeVisible();
  await tab(ana, 'Rezervarea');
  await tab(mihai, 'Rezervarea');
  await mihai.getByRole('button', { name: 'Confirmă rezervarea' }).click();
  await expect(ana.getByTestId('pas')).toContainText('Mai este nevoie de acordul tău');
  await ana.getByRole('button', { name: 'Confirmă rezervarea' }).click();
  for (const p of [ana, mihai]) {
    await expect(p.getByText('Confirmată', { exact: true }).first()).toBeVisible();
    await expect(p.getByTestId('total').first()).toContainText(total);
    await expect(p.getByText(/Comision platformă/).first()).toBeVisible();
  }
  return id;
}

test('roluri online: 270 lei, gratuit, mesaje, izolare', async ({ enter }) => {
  const [ana, mihai] = await Promise.all([enter(/^Ana/), enter(/^Mihai/)]);
  await search(ana, /^Cazare/, day(+(process.env.ZI ?? 30)), day(+(process.env.ZI ?? 30) + 3));
  const card = ana.getByTestId('anunt').filter({ hasText: 'Parcul Moghioroș' });
  await expect(card).toContainText('270 lei în total');
  await card.getByRole('link').first().click();
  await ana.waitForURL(/\/anunt\//);
  const paid = await agree(ana, mihai, '270 lei', 'Bună, Ana! Sunt liber în acele zile.');

  await search(ana, /^Plimb/, day(1), day(1));
  await ana.getByRole('button', { name: 'Doar gratuit' }).click();
  const free = ana.getByTestId('anunt').filter({ hasText: 'Mihai' });
  await expect(free).toContainText('Gratuit');
  await free.getByRole('link').first().click();
  await ana.waitForURL(/\/anunt\//);
  const zero = await agree(ana, mihai, '0 lei', 'Ne vedem mâine în parc.');

  // Izolarea, cu cheia publicabilă și conturi obișnuite
  const [a, radu, anon] = [await client('ana'), await client('radu'), await client()];
  for (const id of [paid, zero]) {
    const mine = await a.from('proposals').select('total_bani').eq('booking_id', id);
    expect(mine.data).toEqual([{ total_bani: id === paid ? 27000 : 0 }]);
    expect((await a.from('messages').select('id').eq('booking_id', id)).data!.length).toBeGreaterThan(0);
    for (const c of [radu, anon])
      for (const t of ['bookings', 'proposals', 'messages', 'booking_handover', 'care_entries']) {
        const r = await c
          .from(t)
          .select('*')
          .eq(t === 'bookings' ? 'id' : 'booking_id', id);
        expect(r.error ? [] : r.data, t).toEqual([]);
      }
    expect((await radu.rpc('accept_proposal', { p_booking: id, p_version: 1 })).error, 'terțul nu poate accepta').not.toBeNull();
  }
  const pets = (await a.from('pets').select('photo_path')).data!.map((x) => x.photo_path).filter(Boolean);
  expect(pets.length).toBeGreaterThan(0);
  expect((await a.storage.from('private-media').download(pets[0])).error).toBeNull();
  for (const c of [radu, anon]) expect((await c.storage.from('private-media').download(pets[0])).error, 'fotografie privată').not.toBeNull();
  const third = await enter(/^Radu/);
  await third.goto(`/rezervari/${paid}`);
  await expect(third.getByText('Bună, Ana! Sunt liber în acele zile.')).toHaveCount(0);
  await expect(third.getByText('270 lei')).toHaveCount(0);
  const guest = await enter(null);
  await guest.goto(`/rezervari/${paid}`);
  await expect(guest).toHaveURL(/\/cont/);
  if (process.env.CAPTURI)
    for (const [p, n] of [
      [ana, 'proprietar'],
      [mihai, 'ingrijitor'],
      [third, 'tert'],
    ] as const)
      await p.screenshot({ path: `${process.env.CAPTURI}/${n}.png` });
  // Eliberăm intervalele: contul Anei anulează, cu motiv, ce a rezervat proba.
  for (const id of [paid, zero])
    expect((await a.rpc('cancel_booking', { p_booking: id, p_reason: 'Încheierea probei automate.' })).data).toBe('cancelled');
  console.log('REZERVARI', paid, zero);
});
