import {
  accept,
  confirmed,
  day,
  DT,
  expect,
  idOf,
  listing,
  nights,
  ok,
  openPanel,
  people,
  pet,
  photo,
  pickDates,
  pickPlace,
  request,
  say,
  sendRequest,
  shift,
  tab,
  test,
} from './kit';

test('T01 anunț nou, moderare, pauză și reactivare', async ({ open, sql }) => {
  const [g, m] = await people(sql, 'Gazda', 'Moderator');
  await sql.query(`insert into private.user_roles(user_id, role) values ($1,'moderator')`, [m.id]);
  const titlu = `Cazare liniștită ${g.id.slice(0, 6)}`;
  const p = await open(g, '/anunturi');
  await p.getByRole('button', { name: /Cazare la gazdă/ }).click();
  await p.waitForURL(/anunturi\/[0-9a-f-]{36}/);
  await p.getByLabel('Titlul anunțului').fill(titlu);
  await p.getByLabel('Descriere', { exact: true }).fill('Stau acasă toată ziua și ieșim în parc de trei ori.');
  const pas = (n: string) => p.getByRole('navigation', { name: 'Pași' }).getByRole('button', { name: n }).click();
  await pas('Animale');
  await p.getByLabel('Câini', { exact: true }).check();
  await pas('Tarif');
  await p.getByText('Contra cost', { exact: true }).click();
  // prețul lipsă nu este afișat ca 0 lei
  await pas('Verificare');
  await expect(p.getByText('Tarif necompletat')).toBeVisible();
  await expect(p.locator('body')).not.toContainText('0 lei/noapte');
  await pas('Tarif');
  await p.getByLabel(/^Tarif pe noapte/).fill('90');
  await pas('Locul și fotografii');
  await pickPlace(p, 'drumul tab', /Drumul Taberei/);
  await p
    .locator('input[type=file]')
    .first()
    .setInputFiles(await photo());
  await expect(p.getByLabel('Descrierea fotografiei 1')).toBeVisible();
  await expect(p.getByText('Salvat', { exact: true })).toBeVisible();
  await pas('Verificare');
  await p.getByRole('button', { name: /Trimite la verificare/ }).click();
  await expect(p.getByText('La verificare').first()).toBeVisible();

  const cauta = `/cauta?s=boarding&loc=${DT}`;
  const v = await open(null, cauta);
  const gasit = v.getByTestId('anunt').filter({ hasText: titlu });
  await expect(gasit).toHaveCount(0);

  const mod = await open(m, '/admin');
  const card = mod.getByTestId('de-verificat').filter({ hasText: titlu });
  await expect(card).toContainText('90 lei');
  await card.getByRole('button', { name: 'Aprobă' }).click();
  await mod.getByRole('button', { name: 'Confirmă' }).click();
  await expect(card).toHaveCount(0);
  await v.reload();
  await expect(gasit).toHaveCount(1);

  await p.reload();
  await p.getByRole('button', { name: 'Pune pauză' }).click();
  await expect(p.getByText('În pauză').first()).toBeVisible();
  await v.reload();
  await expect(gasit).toHaveCount(0);
  await p.getByRole('button', { name: 'Reactivează' }).click();
  await expect(p.getByText('Publicat').first()).toBeVisible();
  await pas('Tarif');
  await p.getByLabel(/^Tarif pe noapte/).fill('95');
  await expect(p.getByText('Salvat', { exact: true })).toBeVisible();
  await v.reload();
  await expect(gasit).toContainText('95 lei/noapte');
});

test('T02 @webkit cazare plătită: căutare, întâlnire, acord comun, 270 lei', async ({ open, sql }) => {
  const [o, s] = await people(sql, 'Proprietar', 'Gazda');
  await pet(o, 'Bruno', { weight_kg: 14 });
  const l = await listing(s, sql, 'boarding');
  const titlu = `Lângă parc ${s.id.slice(0, 6)}`;
  await sql.query(`update public.listings set title = $2 where id = $1`, [l, titlu]);
  const p = await open(o);
  await p.goto('/');
  await pickPlace(p, 'Drumul Taberei', /Drumul Taberei/);
  await pickDates(p, day(20), day(23));
  await p.getByRole('button', { name: 'Câine', exact: true }).click();
  await p.getByRole('button', { name: 'Caută îngrijitori' }).click();
  await p.waitForURL(/\/cauta/);
  const card = p.getByTestId('anunt').filter({ hasText: titlu });
  await expect(card).toContainText('90 lei/noapte');
  await expect(card).toContainText('270 lei în total');
  await card.getByRole('link').first().click();
  await p.waitForURL(/\/anunt\//);
  await openPanel(p);
  const cadru = p.locator('dialog[open], aside').filter({ hasText: 'Animalele tale' }).filter({ visible: true }).last();
  await expect(cadru.getByLabel(/Bruno/)).toBeChecked();
  await expect(cadru).toContainText('Cazare 3 × 90 lei');
  await expect(cadru).toContainText('Comision platformă');
  await cadru.getByLabel(/^Mesaj pentru/).fill('Bună! Bruno este prietenos.');
  await sendRequest(p);
  await p.waitForURL(/\/rezervari\//);
  const id = idOf(p);
  await expect(p.getByTestId('pas')).toContainText('270 lei');

  const g = await open(s, `/rezervari/${id}`);
  await say(g, 'Bună! Ne vedem în parc?');
  await tab(p, 'Conversația');
  await expect(p.getByTestId('mesaje').getByText('Bună! Ne vedem în parc?')).toBeVisible();
  await tab(g, 'Rezervarea');
  await g.getByRole('button', { name: 'Propune o întâlnire' }).click();
  await pickDates(g, day(3), undefined, /^Ziua/);
  await g.getByLabel('Loc public').fill('Intrarea în Parcul Moghioroș');
  await g.getByRole('button', { name: 'Trimite propunerea' }).click();
  await tab(p, 'Rezervarea');
  await p.getByRole('button', { name: 'Accept întâlnirea' }).click();
  await expect(p.getByText('Acceptată', { exact: true })).toBeVisible();
  // întâlnirea nu confirmă rezervarea
  await expect(p.getByText('În discuție').first()).toBeVisible();

  await g.getByRole('button', { name: 'Confirmă rezervarea' }).click();
  await expect(g.getByTestId('pas')).toContainText('Ai confirmat versiunea 1');
  await expect(p.getByTestId('pas')).toContainText('Mai este nevoie de acordul tău');
  await p.getByRole('button', { name: 'Confirmă rezervarea' }).click();
  await expect(p.getByText('Confirmată', { exact: true }).first()).toBeVisible();
  await expect(g.getByText('Confirmată', { exact: true }).first()).toBeVisible();
  const deal = p.locator('section').filter({ hasText: 'Înțelegerea confirmată' });
  await expect(deal).toContainText('Total de plătit direct îngrijitorului');
  await expect(deal.getByTestId('total')).toContainText('270 lei');
  await expect(deal).toContainText('Comision platformă0 lei');
  await expect(p.locator('body')).not.toContainText(/achitat|card bancar|CVV/i);
  const r = await sql.query(`select status, total_bani from public.bookings where id = $1`, [id]);
  expect(r.rows[0]).toEqual({ status: 'confirmed', total_bani: 27000 });
});

test('@webkit butonul de confirmare nu se mută când confirmă cealaltă parte', async ({ open, sql }) => {
  const [o, s] = await people(sql, 'Proprietar', 'Gazda');
  const d = await pet(o, 'Rex');
  const l = await listing(s, sql, 'boarding');
  const b = await ok<string>(request(o, l, nights(20, 3), [d]));
  const p = await open(o, `/rezervari/${b}`);
  const btn = p.getByRole('button', { name: 'Confirmă rezervarea' });
  await expect(btn).toBeVisible();
  await p.waitForTimeout(1500);
  const y = (await btn.boundingBox())!.y;
  const { error } = await s.c.rpc('accept_proposal', { p_booking: b, p_version: 1 });
  expect(error).toBeNull();
  await expect(p.getByTestId('pas')).toContainText('Mai este nevoie de acordul tău');
  // regresie: textul de deasupra se scurta, butonul fugea sub deget și apăsarea se pierdea
  expect(Math.abs((await btn.boundingBox())!.y - y)).toBeLessThan(1);
});

test('T03 @webkit plimbare gratuită până la final, total 0', async ({ open, sql }) => {
  const [o, s] = await people(sql, 'Proprietar', 'Gazda');
  await pet(o, 'Rex');
  const paid = await listing(s, sql, 'boarding'),
    free = await listing(s, sql, 'walking', { pricing_mode: 'GRATUIT', base_price_bani: null });
  const x = s.id.slice(0, 6);
  await sql.query(`update public.listings set title = case when id = $1 then $3 else $4 end where id in ($1,$2)`, [
    paid,
    free,
    `Plătit ${x}`,
    `Gratuit ${x}`,
  ]);
  const p = await open(o, `/cauta?s=walking&loc=${DT}`);
  await p.getByRole('button', { name: 'Doar gratuit' }).click();
  await p.waitForURL(/gratuit|free/);
  await expect(p.getByTestId('anunt').filter({ hasText: `Gratuit ${x}` })).toHaveCount(1);
  await p.goto(`/cauta?s=boarding&loc=${DT}`);
  await expect(p.getByTestId('anunt').filter({ hasText: `Plătit ${x}` })).toHaveCount(1);
  await p.getByRole('button', { name: 'Doar gratuit' }).click();
  await expect(p.getByTestId('anunt').filter({ hasText: `Plătit ${x}` })).toHaveCount(0);

  const { rows } = await sql.query(`select slug from public.listings where id = $1`, [free]);
  await p.goto(`/anunt/${rows[0].slug}`);
  await openPanel(p);
  await pickDates(p, day(1), day(1));
  await expect(p.getByText('Ajutor gratuit').filter({ visible: true }).first()).toBeVisible();
  await sendRequest(p);
  await p.waitForURL(/\/rezervari\//);
  const id = idOf(p);
  const g = await open(s, `/rezervari/${id}`);
  // regresie: la o ofertă gratuită opțiunea era neselectată în formularul de schimbare
  await g.getByRole('button', { name: 'Schimbă oferta' }).click();
  await expect(g.getByRole('dialog').getByLabel(/^Ajutor gratuit/)).toBeChecked();
  await g.keyboard.press('Escape');
  await g.getByRole('button', { name: 'Confirmă rezervarea' }).click();
  await p.getByRole('button', { name: 'Confirmă rezervarea' }).click();
  await expect(p.getByText('Confirmată', { exact: true }).first()).toBeVisible();
  await shift(sql, id, 1, 2);
  await g.reload();
  await g.getByRole('button', { name: 'Am primit animalul' }).click();
  await g.getByRole('button', { name: 'Plimbare', exact: true }).click();
  await g.getByLabel(/^Detalii/).fill('Două ture de parc.');
  await g.getByRole('button', { name: 'Adaugă în jurnal' }).click();
  await expect(p.getByTestId('jurnal')).toContainText('Două ture de parc.');
  await g.getByRole('button', { name: 'Îngrijirea s-a încheiat' }).click();
  await p.getByRole('button', { name: 'Animalul este înapoi' }).click();
  await expect(p.getByText('Finalizată', { exact: true }).first()).toBeVisible();
  await expect(p.getByTestId('total').first()).toContainText('0 lei');
  const r = await sql.query(`select status, total_bani from public.bookings where id = $1`, [id]);
  expect(r.rows[0]).toEqual({ status: 'completed', total_bani: 0 });
});

test('T04 cerere cu buget deschis, două oferte private, o singură rezervare', async ({ open, sql }) => {
  const [o, a, b] = await people(sql, 'Proprietar', 'Andrei', 'Bianca');
  await pet(o, 'Rex');
  await listing(a, sql, 'boarding', { pricing_mode: 'GRATUIT', base_price_bani: null });
  await listing(b, sql, 'boarding', { base_price_bani: 6000 });
  const p = await open(o, '/cereri/nou');
  await p.getByRole('button', { name: 'Cazare la gazdă' }).click();
  await pickPlace(p, 'Drumul', /Drumul Taberei/);
  await pickDates(p, day(12), day(15));
  await p.getByLabel(/^Rex/).check();
  await p.getByLabel(/^Buget deschis/).check();
  await p.getByRole('button', { name: 'Publică cererea' }).click();
  await p.waitForURL(/cereri\/[0-9a-f-]{36}/);
  const url = new URL(p.url()).pathname;
  const pa = await open(a, url),
    pb = await open(b, url);
  await expect(pa.locator('body')).not.toContainText('Rex');
  await pa.getByRole('button', { name: 'Trimite oferta' }).click();
  await pa.waitForURL(/rezervari/);
  await expect(pb.getByTestId('total')).toContainText('180 lei');
  await pb.getByRole('button', { name: 'Trimite oferta' }).click();
  await pb.waitForURL(/rezervari/);
  await pb.goto(url);
  await expect(pb.locator('body')).not.toContainText('Andrei');
  await pb.goBack();
  await p.reload();
  await expect(p.getByTestId('oferta')).toHaveCount(2);
  await expect(p.getByTestId('oferta').first()).toContainText('Gratuit, 0 lei');
  await expect(p.getByTestId('oferta').nth(1)).toContainText('180 lei');
  await p.getByTestId('oferta').nth(1).getByRole('link', { name: 'Discută și alege' }).click();
  await p.getByRole('button', { name: 'Confirmă rezervarea' }).click();
  await expect(p.getByText('Confirmată', { exact: true }).first()).toBeVisible();
  await pa.reload();
  await expect(pa.getByRole('button', { name: 'Confirmă rezervarea' })).toHaveCount(0);
  const r = await sql.query(`select status, count(*)::int n from public.bookings where owner_id = $1 group by 1 order by 1`, [o.id]);
  expect(r.rows.find((x) => x.status === 'confirmed')!.n).toBe(1);
  expect(r.rows.find((x) => x.status === 'requested')).toBeUndefined();
});

test('T05 „Doar gratuit” nu permite tarif', async ({ open, sql }) => {
  const [o, s] = await people(sql, 'Proprietar', 'Gazda');
  const d = await pet(o, 'Rex');
  await listing(s, sql, 'boarding');
  const id = await ok<string>(
    o.c.rpc('create_care_request', {
      p_key: crypto.randomUUID(),
      p: { service: 'boarding', place_id: DT, radius_km: 5, schedule: nights(9, 2), pet_ids: [d], budget_mode: 'DOAR_GRATUIT' },
    }),
  );
  const p = await open(s, `/cereri/${id}`);
  await expect(p.getByText('Proprietarul caută numai ajutor gratuit.')).toBeVisible();
  await expect(p.getByLabel(/Tariful din anunțul meu/)).toHaveCount(0);
  await expect(p.getByTestId('total')).toContainText('0 lei');
  await p.getByRole('button', { name: 'Trimite oferta' }).click();
  await p.waitForURL(/rezervari/);
  await expect(p.getByTestId('total').first()).toContainText('0 lei');
  await p.getByRole('button', { name: 'Schimbă oferta' }).click();
  await expect(p.getByRole('dialog').getByLabel(/Alt tarif|Contra cost/)).toHaveCount(0);
  const { error } = await s.c.rpc('propose', {
    p_booking: idOf(p),
    p_base: 1,
    p_schedule: nights(9, 2),
    p_pets: [d],
    p_override: { mode: 'CU_TARIF', unit_bani: 5000, extra_pet_bani: 0 },
    p_note: '',
    p_key: crypto.randomUUID(),
  });
  expect(error?.message).toBe('doar_gratuit');
});

test('T06 două animale și o noapte specială: 360 lei', async ({ open, sql }) => {
  const [o, s] = await people(sql, 'Proprietar', 'Gazda');
  await pet(o, 'Rex');
  await pet(o, 'Bella');
  const l = await listing(s, sql, 'boarding', { extra_pet_bani: 2000 });
  await sql.query(`update public.sitter_settings set home_capacity = 3 where user_id = $1`, [s.id]);
  await sql.query(`insert into public.listing_special_prices(listing_id,start_date,end_date,price_bani,label) values ($1,$2,$3,12000,'Sărbătoare')`, [
    l,
    day(21),
    day(22),
  ]);
  const { rows } = await sql.query(`select slug from public.listings where id = $1`, [l]);
  const p = await open(o, `/anunt/${rows[0].slug}`);
  await openPanel(p);
  await pickDates(p, day(20), day(23));
  for (const n of [/^Rex/, /^Bella/]) await p.getByLabel(n).filter({ visible: true }).check();
  const t = p.getByTestId('total').filter({ visible: true });
  await expect(t).toContainText('Cazare 2 × 90 lei');
  await expect(t).toContainText('120 lei');
  await expect(t).toContainText('60 lei');
  await expect(t).toContainText('360 lei');
  await expect(t).toContainText('Comision platformă0 lei');
});

test('T07 vizite 210 lei, 175 lei după eliminarea uneia', async ({ open, sql }) => {
  const [o, s] = await people(sql, 'Proprietar', 'Gazda');
  await pet(o, 'Miți', { species: 'pisica' });
  const l = await listing(s, sql, 'drop_in', { base_price_bani: 3500 });
  const { rows } = await sql.query(`select slug from public.listings where id = $1`, [l]);
  const p = await open(o, `/anunt/${rows[0].slug}`);
  await openPanel(p);
  await pickDates(p, day(10), day(12));
  if (
    (await p
      .getByLabel(/^Ora \d/)
      .filter({ visible: true })
      .count()) < 2
  )
    await p.getByRole('button', { name: 'Încă o oră' }).filter({ visible: true }).click();
  await p.getByLabel(/^Miți/).filter({ visible: true }).check();
  const t = p.getByTestId('total').filter({ visible: true });
  await expect(t).toContainText('6 × 35 lei');
  await expect(t).toContainText('210 lei');
  await p
    .getByRole('button', { name: /Vezi sau elimină/ })
    .filter({ visible: true })
    .click();
  await p.locator('li input[type=checkbox]').filter({ visible: true }).nth(3).uncheck();
  await expect(t).toContainText('175 lei');
  await sendRequest(p);
  await p.waitForURL(/rezervari/);
  await expect(p.getByTestId('total').first()).toContainText('175 lei');
});

test('T08 oferta schimbată anulează acordul; modificarea refuzată lasă originalul', async ({ open, sql }) => {
  const [o, s] = await people(sql, 'Proprietar', 'Gazda');
  const d = await pet(o, 'Rex');
  const l = await listing(s, sql, 'boarding');
  const b = await ok<string>(request(o, l, nights(20, 3), [d]));
  await ok(accept(o, b)).catch(() => {});
  const p = await open(o, `/rezervari/${b}`),
    g = await open(s, `/rezervari/${b}`);
  await expect(p.getByTestId('pas')).toContainText('270 lei');
  await g.getByRole('button', { name: 'Schimbă oferta' }).click();
  const dlg = g.getByRole('dialog');
  await dlg.getByLabel(/^Alt tarif/).check();
  await dlg.getByLabel('Lei pe noapte').fill('80');
  await expect(dlg.getByTestId('total')).toContainText('240 lei');
  await dlg.getByRole('button', { name: 'Trimite propunerea' }).click();
  await expect(p.getByTestId('pas')).toContainText('versiunea 2');
  await expect(p.getByTestId('pas')).toContainText('240 lei');
  await expect(p.getByTestId('pas')).toContainText('Versiunea anterioară: 270 lei');
  await p.getByRole('button', { name: 'Confirmă rezervarea' }).click();
  const conf = g.getByRole('button', { name: 'Confirmă rezervarea' });
  if (await conf.count()) await conf.click();
  await expect(p.getByText('Confirmată', { exact: true }).first()).toBeVisible();
  await sql.query(`update public.listings set base_price_bani = 20000 where id = $1`, [l]);
  await p.reload();
  await expect(p.getByTestId('total').first()).toContainText('240 lei');
  await g.getByRole('button', { name: 'Propune o modificare' }).click();
  await g
    .getByRole('dialog')
    .getByLabel(/^Alt tarif/)
    .check();
  await g.getByRole('dialog').getByLabel('Lei pe noapte').fill('100');
  await g.getByRole('dialog').getByRole('button', { name: 'Trimite propunerea' }).click();
  await expect(p.getByTestId('pas')).toContainText('300 lei');
  await p.getByRole('button', { name: 'Refuză modificarea' }).click();
  await expect(p.getByTestId('pas')).toContainText('Ce urmează');
  await expect(p.getByTestId('total').first()).toContainText('240 lei');
  const r = await sql.query(`select status, total_bani from public.bookings where id = $1`, [b]);
  expect(r.rows[0]).toEqual({ status: 'confirmed', total_bani: 24000 });
});

test('T09 ultimul loc: un singur succes, anularea îl eliberează', async ({ open, sql }) => {
  const [o1, o2, s] = await people(sql, 'Paula', 'Petru', 'Gazda');
  const d1 = await pet(o1, 'Rex'),
    d2 = await pet(o2, 'Max');
  const l = await listing(s, sql, 'boarding');
  await sql.query(`update public.sitter_settings set home_capacity = 1 where user_id = $1`, [s.id]);
  const b1 = await ok<string>(request(o1, l, nights(15, 2), [d1])),
    b2 = await ok<string>(request(o2, l, nights(15, 2), [d2]));
  await ok(accept(s, b1));
  await ok(accept(s, b2));
  const p1 = await open(o1, `/rezervari/${b1}`),
    p2 = await open(o2, `/rezervari/${b2}`);
  await Promise.all([p1, p2].map((p) => p.getByRole('button', { name: 'Confirmă rezervarea' }).click()));
  await expect(async () => {
    const r = await sql.query(`select count(*) filter (where status='confirmed')::int n from public.bookings where id in ($1,$2)`, [b1, b2]);
    expect(r.rows[0].n).toBe(1);
  }).toPass();
  const won = (await sql.query(`select id from public.bookings where id in ($1,$2) and status='confirmed'`, [b1, b2])).rows[0].id;
  const [w, z] = won === b1 ? [p1, p2] : [p2, p1];
  await expect(z.getByTestId('pas').getByRole('alert')).toContainText(/loc|disponibil|ocupat/i);
  await w.getByRole('button', { name: 'Ai o problemă?' }).click();
  await w.getByRole('button', { name: 'Anulează rezervarea' }).click();
  await w.getByLabel('Motivul').fill('S-a schimbat planul.');
  await w.getByRole('dialog').getByRole('button', { name: 'Anulează rezervarea' }).last().click();
  await expect(w.getByText('Anulată', { exact: true }).first()).toBeVisible();
  await z.getByRole('button', { name: 'Confirmă rezervarea' }).click();
  await expect(z.getByText('Confirmată', { exact: true }).first()).toBeVisible();
});

test('T13 rezervă din nou, la prețul actual și fără date vechi', async ({ open, sql }) => {
  const [o, s] = await people(sql, 'Proprietar', 'Gazda');
  const d = await pet(o, 'Rex');
  const l = await listing(s, sql, 'boarding');
  const b = await confirmed(o, s, l, nights(5, 3), [d]);
  await ok(s.c.rpc('save_handover', { p_booking: b, p: { address: 'Strada Secretă 7', phone: '0700000000' } }));
  await shift(sql, b, -48, -1);
  for (const x of [s, o]) await ok(x.c.rpc('start_care', { p_booking: b }));
  for (const x of [s, o]) await ok(x.c.rpc('finish_care', { p_booking: b }));
  await sql.query(`update public.listings set base_price_bani = 10000 where id = $1`, [l]);
  const p = await open(o, `/rezervari/${b}`);
  await p.getByRole('link', { name: 'Rezervă din nou' }).click();
  await p.waitForURL(/din_nou/);
  await openPanel(p);
  await expect(p.getByLabel(/^Rex/).filter({ visible: true })).toBeChecked();
  await pickDates(p, day(30), day(33));
  await expect(p.getByTestId('total').filter({ visible: true })).toContainText('300 lei');
  await sendRequest(p);
  await p.waitForURL((u) => u.pathname.startsWith('/rezervari/') && !u.pathname.endsWith(b));
  expect(idOf(p)).not.toBe(b);
  await expect(p.locator('body')).not.toContainText('Strada Secretă');
  await tab(p, 'Conversația');
  await expect(p.getByTestId('mesaje')).not.toContainText('Bună ziua!');
});
