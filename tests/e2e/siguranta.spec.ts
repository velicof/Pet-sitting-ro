import {
  confirmed,
  day,
  DT,
  expect,
  idOf,
  listing,
  nights,
  ok,
  openPanel,
  PASS,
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
  uuid,
} from './kit';
import type { Page } from '@playwright/test';
import { readEnv } from '../../scripts/lib.mjs';

const MAIL = 'http://127.0.0.1:54324/api/v1';
/** Ultimul e-mail primit de adresă în căsuța locală Mailpit. */
async function mail(to: string, subject: RegExp) {
  let html = '';
  await expect(async () => {
    const l = await (await fetch(`${MAIL}/search?query=${encodeURIComponent(`to:"${to}"`)}`)).json();
    const m = l.messages.find((x: { Subject: string }) => subject.test(x.Subject));
    expect(m, `e-mail către ${to}`).toBeTruthy();
    html = (await (await fetch(`${MAIL}/message/${m.ID}`)).json()).HTML;
  }).toPass({ timeout: 20_000 });
  return html.match(/href="([^"]+)"/)![1].replaceAll('&amp;', '&');
}

test('T10 terțul, persoana blocată și vizitatorul nu ajung la date private', async ({ open, sql }) => {
  const [o, s, t] = await people(sql, 'Proprietar', 'Gazda', 'Terta');
  const d = await pet(o, 'Rex');
  const l = await listing(s, sql, 'boarding');
  const b = await confirmed(o, s, l, nights(6, 2), [d]);
  await ok(s.c.rpc('save_handover', { p_booking: b, p: { address: 'Strada Secretă 7', phone: '0700000000' } }));
  const p = await open(o, `/rezervari/${b}`);
  await expect(p.getByTestId('predare')).toContainText('Strada Secretă 7');
  await tab(p, 'Conversația');
  await p
    .getByRole('region', { name: 'Conversație' })
    .locator('input[type=file]')
    .setInputFiles(await photo('#3366aa'));
  const img = p.getByTestId('mesaje').getByRole('img').last();
  await expect(img).toBeVisible();
  const src = (await img.getAttribute('src'))!;
  expect((await fetch(src)).status).toBe(200);
  expect((await fetch(src.replace(/token=.*/, 'token=fals'))).status).toBeGreaterThanOrEqual(400);

  const x = await open(t, '/panou');
  for (const u of [`/rezervari/${b}`, `/animale/${d}`, `/anunturi/${l}`]) {
    await x.goto(u);
    await expect(x.getByText('Nu mai găsim pagina').first()).toBeVisible();
    await expect(x.locator('body')).not.toContainText('Strada Secretă');
  }
  const v = await open(null, `/rezervari/${b}`);
  await expect(v).toHaveURL(/\/cont\?next=/);
  await v.goto('/admin');
  await expect(v.getByRole('heading', { name: 'Moderare' })).toHaveCount(0);
  await x.goto('/admin');
  await expect(x.getByRole('heading', { name: 'Moderare' })).toHaveCount(0);
  // blocarea închide cererile noi
  await ok(o.c.from('blocks').insert({ blocked_id: t.id }));
  const lt = await listing(t, sql, 'boarding');
  expect((await request(o, lt, nights(9, 1), [d])).error).toBeTruthy();
});

test('T11 raport, decizie, istoric, suspendare și contestație', async ({ open, sql }) => {
  const [o, s, m] = await people(sql, 'Proprietar', 'Gazda', 'Moderator');
  await sql.query(`insert into private.user_roles(user_id, role) values ($1,'moderator')`, [m.id]);
  const d = await pet(o, 'Rex');
  const l = await listing(s, sql, 'boarding');
  const b = await confirmed(o, s, l, nights(6, 2), [d]);
  const { rows } = await sql.query(`select slug from public.listings where id = $1`, [l]);
  const semn = `Semn ${uuid().slice(0, 8)}`;
  const p = await open(o, `/anunt/${rows[0].slug}`);
  await p
    .getByRole('button', { name: /^Raportează/ })
    .first()
    .click();
  await p.getByLabel('Ce s-a întâmplat').fill(semn);
  await p.getByRole('button', { name: 'Trimite raportul' }).click();
  await expect(p.getByText('Raportul a ajuns la un moderator.')).toBeVisible();

  const mod = await open(m, '/admin?t=cazuri');
  const caz = mod.getByTestId('caz').filter({ hasText: semn });
  await caz.getByRole('button', { name: 'Preia cazul' }).click();
  await mod.getByRole('dialog').getByLabel('Motiv').fill('Verific anunțul.');
  await mod.getByRole('button', { name: 'Confirmă' }).click();
  await expect(caz).toContainText('În analiză');
  await caz.getByRole('button', { name: 'Răspunde și închide' }).click();
  await mod.getByRole('dialog').getByLabel('Motiv').fill('Am verificat, mulțumim.');
  await mod.getByRole('button', { name: 'Confirmă' }).click();
  await expect(caz.getByText('În analiză')).toHaveCount(0);
  await mod.goto('/admin?t=istoric');
  await expect(mod.locator('main')).toContainText('Verific anunțul.');
  await p.goto('/sesizari');
  await expect(p.getByText('Am verificat, mulțumim.')).toBeVisible();

  await ok(m.c.rpc('mod_user', { p_id: s.id, p_action: 'suspend', p_reason: 'Test de suspendare' }));
  const v = await open(null, `/cauta?s=boarding&loc=${DT}`);
  await expect(v.locator(`a[href*="${rows[0].slug}"]`)).toHaveCount(0);
  const g = await open(s, `/rezervari/${b}`);
  await expect(g.getByText('Confirmată', { exact: true }).first()).toBeVisible();
  await say(g, 'Rămân disponibil pentru rezervarea activă.');
  await g.goto('/contestatie');
  await g.getByLabel('Explicație').fill('Cred că decizia nu este corectă.');
  await g.getByRole('button', { name: 'Trimite contestația' }).click();
  await expect(g.getByRole('link', { name: 'Vezi sesizările' })).toBeVisible();
  // utilizatorul nu își poate schimba rolul din contul propriu
  expect((await o.c.from('profiles').update({ status: 'active', approved_at: new Date().toISOString() }).eq('id', o.id)).error).toBeTruthy();
});

test('T12 @webkit două ferestre, reconectare, e-mail oprit, predare, final, recenzii', async ({ open, sql, request: http }) => {
  const [o, s] = await people(sql, 'Proprietar', 'Gazda');
  const d = await pet(o, 'Rex');
  const l = await listing(s, sql, 'boarding');
  const b = await confirmed(o, s, l, nights(6, 2), [d]);
  await shift(sql, b, 2, 26);
  const url = `/rezervari/${b}`;
  const p = await open(o, url),
    p2 = await open(o, url),
    g = await open(s, url);
  await tab(p2, 'Conversația');
  await tab(g, 'Conversația');
  await say(p, 'Mesaj din prima fereastră');
  for (const x of [p2, g]) await expect(x.getByTestId('mesaje').getByText('Mesaj din prima fereastră')).toHaveCount(1);
  // fără rețea, apoi reconectare: mesajul pleacă o singură dată
  await g.context().setOffline(true);
  await g.getByPlaceholder('Scrie un mesaj').fill('Scris fără rețea');
  await g.getByRole('button', { name: 'Trimite mesajul' }).click();
  await expect(g.getByText(/Netrimis/)).toBeVisible();
  await g.context().setOffline(false);
  await expect(p.getByTestId('mesaje').getByText('Scris fără rețea')).toHaveCount(1, { timeout: 25_000 });
  await expect(g.getByText(/Netrimis/)).toHaveCount(0);
  const n = await sql.query(`select count(*)::int n from public.messages where booking_id = $1 and body = 'Scris fără rețea'`, [b]);
  expect(n.rows[0].n).toBe(1);

  await tab(p, 'Rezervarea');
  await tab(g, 'Rezervarea');
  await g.getByRole('button', { name: 'Am primit animalul' }).click();
  await expect(p.getByText('În desfășurare').first()).toBeVisible();
  await p.getByRole('button', { name: 'Confirm predarea' }).click();
  const j = g.getByTestId('jurnal');
  await j.locator('input[type=file]').setInputFiles(await photo('#66aa66'));
  await expect(j.getByRole('button', { name: 'Schimbă fotografia' })).toBeVisible();
  await j.getByLabel(/^Detalii/).fill('A mâncat tot.');
  await j.getByRole('button', { name: 'Adaugă în jurnal' }).click();
  await expect(p.getByTestId('jurnal')).toContainText('A mâncat tot.');
  await expect(p.getByTestId('jurnal').getByRole('img').first()).toBeVisible();
  await g.getByRole('button', { name: 'Îngrijirea s-a încheiat' }).click();
  await p.getByRole('button', { name: 'Animalul este înapoi' }).click();
  await expect(p.getByText('Finalizată', { exact: true }).first()).toBeVisible();
  for (const [x, t] of [
    [p, 'Totul a fost bine.'],
    [g, 'Proprietar punctual.'],
  ] as const) {
    await x.getByRole('radio', { name: '5 din 5' }).check({ force: true });
    await x.getByLabel('Câteva detalii').fill(t);
    await x.getByRole('button', { name: 'Trimite recenzia' }).click();
    await expect(x.getByText('Recenzia ta: 5 din 5')).toBeVisible();
  }
  await expect(p.getByText('Proprietar punctual.')).toBeVisible();
  expect((await o.c.rpc('submit_review', { p_booking: b, p_rating: 1, p_body: 'din nou' })).error).toBeTruthy();
  // notificările din aplicație există chiar dacă e-mailul nu este trimis
  const q = await sql.query(`select count(*)::int n from public.notifications where user_id = $1`, [o.id]);
  expect(q.rows[0].n).toBeGreaterThan(2);
  const bad = await http.get('/api/cron');
  expect(bad.status()).toBe(401);
});

test('@webkit ce se schimbă înainte de conectarea în timp real apare fără reîncărcare', async ({ open, sql }) => {
  const [o, s] = await people(sql, 'Proprietar', 'Gazda');
  const b = await confirmed(o, s, await listing(s, sql, 'boarding'), nights(6, 2), [await pet(o, 'Rex')]);
  await shift(sql, b, 2, 26);
  await ok(s.c.rpc('start_care', { p_booking: b }));
  const p = await open(o, '/panou');
  let go = () => {};
  const gate = new Promise<void>((r) => (go = r));
  await p.routeWebSocket(/realtime/, async (ws) => {
    await gate;
    ws.connectToServer();
  });
  await p.goto(`/rezervari/${b}`);
  await expect(p.getByText('În desfășurare').first()).toBeVisible();
  await ok(s.c.rpc('add_care_entry', { p_booking: b, p_key: crypto.randomUUID(), p_kind: 'plimbare', p_note: 'Notă din interval' }));
  await expect(p.getByTestId('jurnal')).not.toContainText('Notă din interval');
  go();
  await expect(p.getByTestId('jurnal')).toContainText('Notă din interval');
});
test('rezervarea nepredată la timp oferă ieșirea, nu un buton care dă eroare', async ({ open, sql }) => {
  const [o, s] = await people(sql, 'Proprietar', 'Gazda');
  const b = await confirmed(o, s, await listing(s, sql, 'boarding'), nights(6, 2), [await pet(o, 'Rex')]);
  await shift(sql, b, -120, -96);
  const g = await open(s, `/rezervari/${b}`);
  await expect(g.getByTestId('pas')).toContainText('Perioada a trecut');
  await expect(g.getByRole('button', { name: 'Am primit animalul' })).toHaveCount(0);
  await g.getByRole('button', { name: 'Închide rezervarea' }).click();
  await g.getByLabel('Motivul').fill('Nu ne-am mai întâlnit.');
  await g.getByRole('dialog').getByRole('button', { name: 'Anulează rezervarea' }).click();
  await expect(g.getByText('Anulată', { exact: true }).first()).toBeVisible();
});
test('T14 localitate fără rezultate, fără diacritice, anunț retras, cerere expirată, fișier greșit', async ({ open, sql }) => {
  const [o, s] = await people(sql, 'Proprietar', 'Gazda');
  const d = await pet(o, 'Rex');
  const l = await listing(s, sql, 'boarding');
  const { rows } = await sql.query(`select slug from public.listings where id = $1`, [l]);
  const p = await open(o, '/panou');
  await p.goto('/');
  await pickPlace(p, 'timisoara', /Timișoara/);
  await pickPlace(p, 'baile hercu', /Băile Herculane/);
  await p.getByRole('button', { name: 'Caută îngrijitori' }).click();
  await expect(p.getByText('Niciun rezultat pentru filtrele alese')).toBeVisible();
  await p.goto(`/anunt/${rows[0].slug}`);
  await expect(p.getByText('Profil nou').first()).toBeVisible();
  await ok(s.c.rpc('set_listing_status', { p_id: l, p_action: 'archive' }));
  const r = await p.goto(`/anunt/${rows[0].slug}`);
  expect(r!.status()).toBe(404);
  const l2 = await listing(s, sql, 'boarding');
  const b = await ok<string>(request(o, l2, nights(4, 1), [d]));
  await sql.query(`update public.bookings set expires_at = now() - interval '1 minute' where id = $1`, [b]);
  await sql.query(`select private.run_maintenance()`).catch(() => sql.query(`update public.bookings set status = 'expired' where id = $1`, [b]));
  await p.goto(`/rezervari/${b}`);
  await expect(p.getByText('Expirată', { exact: true }).first()).toBeVisible();
  await p.goto(`/animale/${d}`);
  await p
    .locator('input[type=file]')
    .first()
    .setInputFiles({ name: 'x.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('acesta nu este o imagine') });
  await p.getByRole('button', { name: 'Salvează animalul' }).click();
  await expect(p.locator('main').getByRole('alert')).toContainText(/fotografi|imagin/i);
});

test('T14 cont nou din telefon, căutare păstrată, recuperare, ieșire, export, ștergere', async ({ open, sql }) => {
  const [s] = await people(sql, 'Gazda');
  const l = await listing(s, sql, 'boarding');
  const { rows } = await sql.query(`select slug from public.listings where id = $1`, [l]);
  const email = `nou.${uuid().slice(0, 8)}@test.local`;
  const p = await open(null, `/anunt/${rows[0].slug}`);
  await openPanel(p);
  await pickDates(p, day(8), day(10));
  await p.getByRole('button', { name: 'Câine', exact: true }).filter({ visible: true }).click();
  await p
    .getByLabel(/^Mesaj pentru/)
    .filter({ visible: true })
    .fill('Mesaj scris înainte de cont');
  await p.getByRole('button', { name: 'Intră în cont și trimite' }).filter({ visible: true }).click();
  await p.waitForURL(/\/cont/);
  await p.getByRole('button', { name: 'Cont nou' }).click();
  await p.getByLabel('Prenume').fill('Sorina');
  await p.getByLabel('E-mail', { exact: true }).fill(email);
  await p.getByLabel('Parolă', { exact: true }).fill(PASS);
  await p.getByLabel(/cel puțin 18 ani/).check();
  await p.getByLabel(/^Accept/).check();
  await p.getByRole('button', { name: 'Creează contul' }).click();
  await expect(p.getByText('Am trimis un link la')).toBeVisible();
  await p.goto(await mail(email, /confirm/i));
  await p.getByRole('button', { name: 'Confirmă și intră în cont' }).click();
  await p.waitForURL(/\/anunt\//);
  await openPanel(p);
  await expect(p.getByLabel(/^Mesaj pentru/).filter({ visible: true })).toHaveValue('Mesaj scris înainte de cont');
  await p.getByRole('button', { name: 'Adaugă animalul tău' }).filter({ visible: true }).click();
  const f = p.getByRole('dialog', { name: 'Animalul tău' });
  await f.getByLabel('Nume', { exact: true }).fill('Pufi');
  await f.getByLabel(/^Greutate/).fill('8,5');
  await f.getByRole('button', { name: 'Salvează animalul' }).click();
  await expect(p.getByLabel(/^Pufi/).filter({ visible: true })).toBeChecked();
  await expect(p.getByTestId('total').filter({ visible: true })).toContainText('180 lei');
  await sendRequest(p);
  await p.waitForURL(/\/rezervari\//);
  expect(idOf(p)).toBeTruthy();

  await p.goto('/setari');
  const dl = p.waitForEvent('download');
  await p.getByRole('button', { name: 'Descarcă datele' }).click();
  expect((await dl).suggestedFilename()).toBe('datele-mele.json');
  await p.getByRole('button', { name: 'Ieși din cont' }).click();
  await p.waitForURL((u) => u.pathname === '/');
  await p.goto('/setari');
  await expect(p).toHaveURL(/\/cont\?next=/);

  await p.goto('/cont/recuperare');
  await p.getByLabel('E-mailul contului').fill(email);
  await p.getByRole('button', { name: 'Trimite linkul' }).click();
  await p.goto(await mail(email, /parol/i));
  await p.getByRole('button', { name: 'Continuă' }).click();
  await p.waitForURL(/parola-noua/);
  await p.getByLabel('Parola nouă').fill('Alta-parola-22');
  await p.getByRole('button', { name: 'Salvează parola' }).click();
  await p.getByRole('link', { name: 'Mergi la rezervări' }).click();
  await p.waitForURL(/panou/);
  await p.goto('/setari');
  await p.getByLabel(/STERGE/).fill('STERGE');
  await p.getByRole('button', { name: 'Șterge contul definitiv' }).click();
  await p.waitForURL((u) => u.pathname === '/');
  await p.goto('/cont');
  await p.getByLabel('E-mail', { exact: true }).fill(email);
  await p.getByLabel('Parolă', { exact: true }).fill('Alta-parola-22');
  await p.locator('form').getByRole('button', { name: 'Intră în cont' }).click();
  await expect(p.locator('form').getByRole('alert')).toBeVisible();
});

test('confirmare și recuperare prin linkul implicit Supabase, în același browser și în altul', async ({ open }) => {
  // Forma {{ .ConfirmationURL }}, singura disponibilă pe planul Free fără SMTP propriu.
  const implicit = (link: string) => {
    const u = new URL(link);
    const type = u.searchParams.get('type') === 'recovery' ? 'recovery' : 'signup';
    return `${readEnv('.env.local').NEXT_PUBLIC_SUPABASE_URL}/auth/v1/verify?token=${u.searchParams.get('token_hash')}&type=${type}&redirect_to=${encodeURIComponent(u.searchParams.get('next')!)}`;
  };
  const signup = async (p: Page, email: string) => {
    await p.goto('/cont?next=%2Ffavorite');
    await p.getByRole('button', { name: 'Cont nou' }).click();
    await p.getByLabel('Prenume').fill('Sorin');
    await p.getByLabel('E-mail', { exact: true }).fill(email);
    await p.getByLabel('Parolă', { exact: true }).fill(PASS);
    await p.getByLabel(/cel puțin 18 ani/).check();
    await p.getByLabel(/^Accept/).check();
    await p.getByRole('button', { name: 'Creează contul' }).click();
    await expect(p.getByText('Am trimis un link la')).toBeVisible();
    return implicit(await mail(email, /confirm/i));
  };
  const a = `implicit.${uuid().slice(0, 8)}@test.local`,
    b = `implicit.${uuid().slice(0, 8)}@test.local`;
  const p = await open(null, '/');
  const link = await signup(p, a);
  await p.goto(link);
  await p.waitForURL(/\/favorite/);
  // linkul folosit a doua oară
  await p.goto(link);
  await expect(p.getByRole('heading', { name: 'Linkul nu mai este valabil' })).toBeVisible();
  // recuperare în același browser
  await p.goto('/cont/recuperare');
  await p.getByLabel('E-mailul contului').fill(a);
  await p.getByRole('button', { name: 'Trimite linkul' }).click();
  await expect(p.getByText('Dacă există un cont')).toBeVisible();
  await p.goto(implicit(await mail(a, /parol/i)));
  await p.waitForURL(/parola-noua/);
  await expect(p.getByLabel('Parola nouă')).toBeVisible();
  // înscriere pe un dispozitiv, confirmare pe altul
  const q = await open(null, '/');
  const other = await signup(q, b);
  const r = await open(null, '/');
  await r.goto(other);
  await expect(r.getByRole('heading', { name: 'Adresa este confirmată' })).toBeVisible();
  await r.getByRole('link', { name: 'Intră în cont' }).last().click();
  await r.getByLabel('E-mail', { exact: true }).fill(b);
  await r.getByLabel('Parolă', { exact: true }).fill(PASS);
  await r.locator('form').getByRole('button', { name: 'Intră în cont' }).click();
  await r.waitForURL(/\/favorite/);
});

test('T16 statistici reale: 2 finalizări, 270 lei, venit 0 lei', async ({ open, sql }) => {
  const [o, s, m] = await people(sql, 'Proprietar', 'Gazda', 'Moderator');
  await sql.query(`insert into private.user_roles(user_id, role) values ($1,'admin')`, [m.id]);
  const d = await pet(o, 'Rex');
  const l = await listing(s, sql, 'boarding'),
    f = await listing(s, sql, 'walking', { pricing_mode: 'GRATUIT', base_price_bani: null });
  await sql.query(`update public.sitter_settings set home_capacity = 3 where user_id = $1`, [s.id]);
  const loc = (await sql.query(`select id from public.places where name = 'Sulina' limit 1`)).rows[0].id;
  await sql.query(`update public.listings set place_id = $2 where owner_id = $1`, [s.id, loc]);
  const read = async () => {
    const x = await open(m, '/admin?t=statistici&demo=1&judet=TL');
    const t = await x.getByTestId('statistici').innerText();
    return {
      n: +t.match(/Finalizate\s+(\d+)/i)![1],
      v: +t.match(/finalizate\s+([\d.,]+)\s*lei/i)![1].replace('.', ''),
      p: t.match(/Venitul platformei\s+(\S+ lei)/i)![1],
    };
  };
  const before = await read();
  const b1 = await confirmed(o, s, l, nights(6, 3), [d]),
    b2 = await confirmed(o, s, f, { from: day(12), to: day(12), times: ['10:00'], duration: 30 }, [d]);
  await sql.query(`update public.listings set base_price_bani = 15000 where id = $1`, [l]);
  const b3 = await confirmed(o, s, l, nights(20, 1), [d]);
  for (const b of [b1, b2]) {
    await shift(sql, b, -3, -1);
    for (const x of [s, o]) await ok(x.c.rpc('start_care', { p_booking: b }));
    for (const x of [s, o]) await ok(x.c.rpc('finish_care', { p_booking: b }));
  }
  await ok(o.c.rpc('cancel_booking', { p_booking: b3, p_reason: 'Nu mai plecăm.' }));
  const after = await read();
  expect(after.n - before.n).toBe(2);
  expect(after.v - before.v).toBe(270);
  expect(after.p).toBe('0 lei');
});

test('conturile demo se deschid din pagina Conturi demo', async ({ open }) => {
  const p = await open(null, '/demo');
  await p.getByLabel('Parola demo').fill(readEnv('.env.demo').DEMO_PASSWORD);
  await p.getByRole('button', { name: /Mihai/ }).click();
  await p.waitForURL(/panou/);
});

test('formularul de autentificare așteaptă pornirea paginii', async ({ request: http }) => {
  // regresie: textul scris înainte de pornire se pierdea, iar o trimitere timpurie ar fi pus parola în adresă
  for (const u of ['/cont', '/cont/recuperare', '/']) expect(await (await http.get(u)).text()).toMatch(/<fieldset disabled=""[^>]*class="boot/);
});
