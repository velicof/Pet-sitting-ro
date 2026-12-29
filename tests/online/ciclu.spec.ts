import type { Page } from '@playwright/test';
import { client, day, expect, idOf, isPhone, openPanel, photo, pickDates, pickPlace, say, sendRequest, tab, test, tomorrowHour, visit } from './kit';

const TITLU = `Vizite de probă ${Date.now().toString(36).slice(-5)}`;
/** Pe telefon formularul este într-o foaie; în ambele cazuri lucrăm cu elementele vizibile. */
const seen = (p: Page, label: string | RegExp) => p.getByLabel(label).filter({ visible: true });
const saved = (p: Page) => expect(p.getByText('Salvat', { exact: true })).toBeVisible();

test('ciclul complet: anunț, predare, jurnal, final, recenzii, rezervă din nou, anulare', async ({ enter, shot }) => {
  test.setTimeout(420_000);
  const [ana, mihai] = await Promise.all([enter(/^Ana/), enter(/^Mihai/)]);
  const [a, m, radu, anon] = await Promise.all([client('ana'), client('mihai'), client('radu'), client()]);
  const pas = (n: string) => mihai.getByRole('navigation', { name: 'Pași' }).getByRole('button', { name: n }).click();
  let editor = '',
    id = '';

  await test.step('Mihai publică un anunț de probă, moderatorul îl aprobă', async () => {
    await visit(mihai, '/anunturi');
    await mihai.getByRole('button', { name: /^Vizit/ }).click();
    await mihai.waitForURL(/anunturi\/[0-9a-f-]{36}/);
    editor = new URL(mihai.url()).pathname;
    await mihai.getByLabel('Titlul anunțului').fill(TITLU);
    await mihai
      .getByLabel('Descriere', { exact: true })
      .fill('Anunț fictiv pentru proba completă a aplicației. Trec pe la tine, hrănesc și ies la plimbare.');
    await mihai.getByLabel(/^Cu cât timp înainte/).selectOption('0');
    await pas('Animale');
    await mihai.getByLabel('Câini', { exact: true }).check();
    await pas('Tarif');
    await mihai.getByText('Contra cost', { exact: true }).click();
    await mihai.getByLabel('Durata obișnuită').selectOption('30');
    await mihai.getByLabel(/^Tarif pe vizită/).fill('35');
    await pas('Locul și fotografii');
    await pickPlace(mihai, 'drumul tab', /Drumul Taberei/);
    await mihai
      .locator('input[type=file]')
      .first()
      .setInputFiles(await photo('#7fa8b8'));
    await expect(mihai.getByLabel('Descrierea fotografiei 1')).toBeVisible();
    await saved(mihai);
    await pas('Verificare');
    await shot(mihai, '01-publicare');
    await mihai.getByRole('button', { name: /Trimite la verificare/ }).click();
    await expect(mihai.getByText('La verificare').first()).toBeVisible();
    const mod = await enter(/^(Echipa|Moderator)/);
    await visit(mod, '/admin');
    const card = mod.getByTestId('de-verificat').filter({ hasText: TITLU });
    await card.getByRole('button', { name: 'Aprobă' }).click();
    await mod.getByRole('button', { name: 'Confirmă' }).click();
    await expect(card).toHaveCount(0);
  });
  const slug = (await m.from('listings').select('slug').eq('id', editor.split('/')[2]).single()).data!.slug as string;

  await test.step('Ana găsește anunțul, cere o vizită, amândoi confirmă', async () => {
    await visit(ana, '/');
    await ana.getByRole('button', { name: /^Vizit/ }).click();
    await pickPlace(ana, 'Drumul Taberei', /Drumul Taberei/);
    await pickDates(ana, day(1), day(1));
    await ana.getByRole('button', { name: 'Câine', exact: true }).click();
    await ana.getByRole('button', { name: 'Caută îngrijitori' }).click();
    await ana.waitForURL(/\/cauta/);
    await expect(ana.getByTestId('anunt').filter({ hasText: TITLU })).toBeVisible();
    await shot(ana, '02-cautare');
    await ana.getByTestId('anunt').filter({ hasText: TITLU }).getByRole('link').first().click();
    await ana.waitForURL(/\/anunt\//);
    await shot(ana, '03-anunt');
    await openPanel(ana);
    const times = seen(ana, /^Ora \d/);
    await times.first().selectOption(tomorrowHour());
    while ((await times.count()) > 1)
      await ana
        .getByRole('button', { name: /^Șterge ora/ })
        .filter({ visible: true })
        .last()
        .click();
    await expect(ana.getByTestId('total').filter({ visible: true })).toContainText('35 lei');
    await seen(ana, /^Mesaj pentru/).fill('Bună! Bruno are nevoie de o vizită mâine.');
    await shot(ana, '04-cerere');
    await sendRequest(ana);
    await ana.waitForURL(/\/rezervari\//);
    id = idOf(ana);
    await visit(mihai, `/rezervari/${id}`);
    await say(mihai, 'Ajung la timp, îmi place Bruno.');
    await shot(mihai, '05-conversatie');
    await tab(mihai, 'Rezervarea');
    await mihai.getByRole('button', { name: 'Confirmă rezervarea' }).click();
    await expect(ana.getByTestId('pas')).toContainText('Mai este nevoie de acordul tău');
    await ana.getByRole('button', { name: 'Confirmă rezervarea' }).click();
    await expect(ana.getByText('Confirmată', { exact: true }).first()).toBeVisible();
  });

  await test.step('predare: datele proprietarului ajung la îngrijitor, nu la terți', async () => {
    await ana.getByRole('button', { name: 'Completează datele mele' }).click();
    await ana.getByLabel('Adresa', { exact: true }).fill('Strada Exemplului 1 (adresă fictivă)');
    await ana.getByLabel('Telefonul meu').fill('0700 000 001');
    await ana.getByLabel('Plan de urgență').fill('Sună-mă, apoi mergi la cea mai apropiată clinică.');
    await ana.getByRole('button', { name: 'Salvează' }).click();
    await expect(ana.getByRole('dialog')).toHaveCount(0);
    await expect(mihai.getByTestId('predare')).toContainText('Strada Exemplului 1');
    await ana.getByRole('button', { name: 'Am predat animalul' }).click();
    await expect(ana.getByText('Ai confirmat predarea.')).toBeVisible();
    await mihai.getByRole('button', { name: 'Am primit animalul' }).click();
    for (const p of [ana, mihai]) await expect(p.getByText('În desfășurare').first()).toBeVisible();
    await shot(ana, '06-predare');
  });

  await test.step('jurnal: fotografie și note, vizibile proprietarului și după reîncărcare', async () => {
    const j = mihai.getByTestId('jurnal');
    await j.locator('input[type=file]').setInputFiles(await photo('#66aa66'));
    await expect(j.getByRole('button', { name: 'Schimbă fotografia' })).toBeVisible();
    await j.getByLabel(/^Detalii/).fill('A mâncat tot și a băut apă.');
    await j.getByRole('button', { name: 'Adaugă în jurnal' }).click();
    await expect(ana.getByTestId('jurnal')).toContainText('A mâncat tot'); // fără reîncărcare
    await j.getByRole('button', { name: 'Plimbare', exact: true }).click();
    await j.getByLabel(/^Detalii/).fill('O tură scurtă prin parc.');
    await j.getByRole('button', { name: 'Adaugă în jurnal' }).click();
    await expect(j.getByRole('list')).toContainText('O tură scurtă');
    const own = ana.getByTestId('jurnal');
    await expect(own).toContainText('O tură scurtă');
    await ana.reload();
    await expect(own).toContainText('A mâncat tot');
    await expect(own).toContainText('O tură scurtă');
    const img = own.getByRole('img').first();
    await expect(img).toBeVisible();
    await expect.poll(() => img.evaluate((x: HTMLImageElement) => x.naturalWidth)).toBeGreaterThan(0);
    await own.scrollIntoViewIfNeeded();
    await shot(ana, '07-jurnal');
    const e = await a.from('care_entries').select('id,photo_path').eq('booking_id', id);
    const path = e.data!.find((x) => x.photo_path)!.photo_path;
    expect((await a.storage.from('private-media').download(path)).error).toBeNull();
    for (const c of [radu, anon]) {
      expect((await c.from('care_entries').select('id').eq('booking_id', id)).data ?? []).toEqual([]);
      expect((await c.storage.from('private-media').download(path)).error, 'fotografia din jurnal este privată').not.toBeNull();
    }
    expect(
      (await a.rpc('add_care_entry', { p_booking: id, p_key: crypto.randomUUID(), p_kind: 'apa', p_note: 'x' })).error,
      'proprietarul nu scrie',
    ).not.toBeNull();
    expect(
      (await a.rpc('submit_review', { p_booking: id, p_rating: 5, p_body: 'prea devreme' })).error,
      'fără recenzie înainte de final',
    ).not.toBeNull();
  });

  await test.step('final confirmat de amândoi', async () => {
    await mihai.getByRole('button', { name: 'Îngrijirea s-a încheiat' }).click();
    await expect(ana.getByTestId('pas')).toContainText('Mihai a marcat îngrijirea ca încheiată');
    expect((await a.from('bookings').select('status').eq('id', id).single()).data!.status).toBe('in_progress');
    await ana.getByRole('button', { name: 'Animalul este înapoi' }).click();
    for (const p of [ana, mihai]) await expect(p.getByText('Finalizată', { exact: true }).first()).toBeVisible();
    await shot(mihai, '08-final');
  });

  await test.step('recenzii în ambele sensuri, ascunse până răspund amândoi, fără dubluri', async () => {
    const text = `A venit la timp și a trimis fotografii. (${TITLU})`;
    await ana.getByRole('radio', { name: '5 din 5' }).check({ force: true });
    await seen(ana, 'Câteva detalii').fill(text);
    await shot(ana, '09-recenzie');
    await ana.getByRole('button', { name: 'Trimite recenzia' }).click();
    await expect(ana.getByText('Recenzia ta: 5 din 5')).toBeVisible();
    await mihai.reload();
    await expect(mihai.locator('body')).not.toContainText(text);
    expect((await m.rpc('get_booking', { p_id: id })).data.reviews).toEqual([]);
    expect(JSON.stringify((await anon.rpc('get_listing', { p_slug: slug })).data)).not.toContain(text);
    expect((await a.rpc('submit_review', { p_booking: id, p_rating: 1, p_body: 'din nou' })).error!.message).toContain('recenzie_existenta');
    await mihai.getByRole('radio', { name: '4 din 5' }).check({ force: true });
    await seen(mihai, 'Câteva detalii').fill('Proprietar punctual, predare simplă.');
    await mihai.getByRole('button', { name: 'Trimite recenzia' }).click();
    await expect(mihai.getByText(text)).toBeVisible();
    await ana.reload();
    await expect(ana.getByText('Proprietar punctual, predare simplă.')).toBeVisible();
    expect((await a.rpc('get_booking', { p_id: id })).data.reviews).toHaveLength(2);
    expect((await radu.rpc('submit_review', { p_booking: id, p_rating: 1, p_body: 'terț' })).error).not.toBeNull();
    const v = await enter(null);
    await visit(v, `/anunt/${slug}`);
    await expect(v.getByText(text)).toBeVisible();
    await expect(v.getByText('Proprietar punctual, predare simplă.')).toHaveCount(0);
  });

  const closed = day(20),
    next = day(21);
  const calendar = async (action: string) => {
    await visit(mihai, `/calendar?luna=${closed.slice(0, 7)}`);
    await mihai
      .getByRole('region', { name: 'Luna' })
      .getByRole('button', { name: new RegExp(`^\\S+, ${+closed.slice(8)} `) })
      .click();
    await shot(mihai, '10-calendar');
    await mihai.getByRole('button', { name: action }).click();
    await expect(mihai.getByRole('dialog')).toHaveCount(0);
  };
  await test.step('tariful devine 40 lei, o zi devine indisponibilă', async () => {
    await visit(mihai, editor);
    await pas('Tarif');
    await mihai.getByLabel(/^Tarif pe vizită/).fill('40');
    await saved(mihai);
    await calendar('Marchează indisponibil');
  });
  try {
    await test.step('Rezervă din nou: animalul rămâne ales, tariful și calendarul sunt cele noi', async () => {
      await ana.getByRole('link', { name: 'Rezervă din nou' }).click();
      await ana.waitForURL(/din_nou/);
      await openPanel(ana);
      await expect(seen(ana, /^Bruno/)).toBeChecked();
      await pickDates(ana, closed, closed);
      const send = ana.getByRole('button', { name: 'Trimite cererea' }).filter({ visible: true }).last();
      await expect(
        ana
          .getByRole('alert')
          .filter({ hasText: /disponibil/ })
          .filter({ visible: true }),
      ).toBeVisible();
      await expect(send).toBeDisabled();
      await pickDates(ana, next, next);
      const total = ana.getByTestId('total').filter({ visible: true });
      await expect(total).toContainText('40 lei');
      await shot(ana, '11-rezerva-din-nou');
      await sendRequest(ana);
      await ana.waitForURL((u) => u.pathname.startsWith('/rezervari/') && !u.pathname.endsWith(id));
      await expect(ana.locator('body')).not.toContainText('Strada Exemplului');
    });
    await test.step('a doua rezervare confirmată, apoi anulată: locul se eliberează', async () => {
      const second = idOf(ana);
      await visit(mihai, `/rezervari/${second}`);
      await mihai.getByRole('button', { name: 'Confirmă rezervarea' }).click();
      await expect(ana.getByTestId('pas')).toContainText('Mai este nevoie de acordul tău');
      await ana.getByRole('button', { name: 'Confirmă rezervarea' }).click();
      await expect(ana.getByText('Confirmată', { exact: true }).first()).toBeVisible();
      const p = (await a.from('proposals').select('schedule,total_bani').eq('booking_id', second).single()).data!;
      expect(p.total_bani).toBe(4000);
      const quote = async () =>
        (await radu.rpc('quote_listing', { p_listing: editor.split('/')[2], p_schedule: p.schedule, p_pets: [{ species: 'caine', size: 'mic' }] }))
          .data;
      expect((await quote()).issue).toBeTruthy();
      await ana.getByRole('button', { name: 'Ai o problemă?' }).click();
      await ana.getByRole('button', { name: 'Anulează rezervarea' }).click();
      await ana.getByLabel('Motivul').fill('Încheierea probei.');
      await ana.getByRole('dialog').getByRole('button', { name: 'Anulează rezervarea' }).last().click();
      for (const x of [ana, mihai]) await expect(x.getByText('Anulată', { exact: true }).first()).toBeVisible();
      expect((await quote()).issue).toBeNull();
      await shot(ana, '12-anulata');
    });
  } finally {
    await calendar('Revino la programul obișnuit');
    await visit(mihai, editor);
    await mihai.getByRole('button', { name: 'Arhivează' }).click();
    await expect(mihai.getByText('Anunțul este arhivat')).toBeVisible();
  }
  console.log('CICLU', id, isPhone(ana) ? 'telefon' : 'desktop');
});

test('cerere publică: două oferte private, 0 lei și 50 lei, una singură aleasă, apoi anulată', async ({ enter, shot }) => {
  test.setTimeout(240_000);
  const [ana, elena, simona] = await Promise.all([enter(/^Ana/), enter(/^Elena/), enter(/^Simona/)]);
  await visit(ana, '/cereri/nou');
  await ana.getByRole('button', { name: /^Vizit/ }).click();
  await pickPlace(ana, 'Drumul', /Drumul Taberei/);
  const d = isPhone(ana) ? 33 : 36;
  await pickDates(ana, day(d), day(d + 1));
  const times = ana.getByLabel(/^Ora \d/);
  while ((await times.count()) > 1)
    await ana
      .getByRole('button', { name: /^Șterge ora/ })
      .last()
      .click();
  await times.first().selectOption('17:00');
  await ana.getByLabel(/^Miți/).check();
  await ana.getByLabel(/^Buget deschis/).check();
  await ana.getByRole('button', { name: 'Publică cererea' }).click();
  await ana.waitForURL(/cereri\/[0-9a-f-]{36}/);
  const url = new URL(ana.url()).pathname;
  for (const p of [elena, simona]) {
    await visit(p, url);
    await expect(p.locator('body')).not.toContainText('Miți');
    if (p === simona) {
      // cererea are 30 de minute, anunțul Simonei 20: scrie prețul pentru durata cerută
      await expect(p.getByText(/altă durată decât anunțul tău/)).toBeVisible();
      await p.getByText('Alt tarif pe vizită').click();
      await p.getByLabel(/^Lei pe vizită/).fill('25');
    }
    await expect(p.getByTestId('total')).toContainText(p === elena ? '0 lei' : '50 lei');
    await p.getByRole('button', { name: 'Trimite oferta' }).click();
    await p.waitForURL(/rezervari/);
  }
  await visit(simona, url);
  await expect(simona.locator('body')).not.toContainText('Elena');
  await ana.reload();
  const o = ana.getByTestId('oferta');
  await expect(o).toHaveCount(2);
  await expect(o.first()).toContainText('Gratuit, 0 lei');
  await expect(o.nth(1)).toContainText('50 lei');
  await shot(ana, '13-oferte');
  await o.nth(1).getByRole('link', { name: 'Discută și alege' }).click();
  await ana.waitForURL(/rezervari/);
  const id = idOf(ana);
  await ana.getByRole('button', { name: 'Confirmă rezervarea' }).click();
  await expect(ana.getByText('Confirmată', { exact: true }).first()).toBeVisible();
  await expect(ana.getByTestId('total').first()).toContainText('50 lei');
  await elena.reload();
  await expect(elena.getByRole('button', { name: 'Confirmă rezervarea' })).toHaveCount(0);
  const a = await client('ana');
  const all = (await a.from('bookings').select('id,status').eq('request_id', url.split('/')[2])).data!;
  expect(all.filter((x) => x.status === 'confirmed').map((x) => x.id)).toEqual([id]);
  expect(all).toHaveLength(2);
  await ana.getByRole('button', { name: 'Ai o problemă?' }).click();
  await ana.getByRole('button', { name: 'Anulează rezervarea' }).click();
  await ana.getByLabel('Motivul').fill('Încheierea probei.');
  await ana.getByRole('dialog').getByRole('button', { name: 'Anulează rezervarea' }).last().click();
  await expect(ana.getByText('Anulată', { exact: true }).first()).toBeVisible();
  const p = (await a.from('proposals').select('schedule').eq('booking_id', id).limit(1).single()).data!;
  const l = (await a.from('listings').select('id').eq('slug', 'demo-simona-drop-in').single()).data!;
  const q = await a.rpc('quote_listing', { p_listing: l.id, p_schedule: { ...p.schedule, duration: 20 }, p_pets: [{ species: 'pisica' }] });
  expect(q.error).toBeNull();
  expect(q.data.issue, 'locul s-a eliberat').toBeNull();
});
