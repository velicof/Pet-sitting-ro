// npm run capturi: refă imaginile din docs/capturi pe datele demo, cu aplicația pornită pe portul 3000.
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { readEnv } from './lib.mjs';

const base = 'http://localhost:3000';
const dir = 'docs/capturi';
const password = readEnv('.env.demo').DEMO_PASSWORD;
const day = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch();

async function session(who, phone) {
  const ctx = await browser.newContext({
    baseURL: base,
    locale: 'ro-RO',
    timezoneId: 'Europe/Bucharest',
    deviceScaleFactor: 2,
    viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 800 },
    isMobile: phone,
    hasTouch: phone,
  });
  const p = await ctx.newPage();
  if (who) {
    await p.goto('/demo', { waitUntil: 'networkidle' });
    await p.getByLabel('Parola demo').fill(password);
    await p.getByRole('button', { name: new RegExp(`^${who}`) }).click();
    await p.waitForURL((u) => u.pathname !== '/demo');
  }
  return p;
}
const shot = async (p, name) => {
  await p.waitForLoadState('networkidle');
  await p.waitForTimeout(400);
  await p.screenshot({ path: `${dir}/${name}.jpg`, type: 'jpeg', quality: 72 });
  console.log(name);
};
const follow = async (p, from, re) => {
  await p.goto(from, { waitUntil: 'networkidle' });
  const hrefs = await p.locator('main a').evaluateAll((a) => a.map((x) => x.getAttribute('href') ?? ''));
  await p.goto(
    hrefs.find((h) => re.test(h)),
    { waitUntil: 'networkidle' },
  );
};

for (const phone of [true, false]) {
  const k = phone ? 'telefon' : 'desktop';
  const v = await session(null, phone);
  await v.goto('/');
  await shot(v, `${k}-01-acasa`);
  // Căutarea pornește din formular, ca la un utilizator.
  await v.getByRole('combobox', { name: 'Localitate sau cartier' }).fill('Drumul Taberei');
  await v
    .getByRole('option', { name: /Drumul Taberei/ })
    .first()
    .click();
  await v.getByRole('button', { name: 'Câine', exact: true }).click();
  await v.getByRole('button', { name: 'Caută îngrijitori' }).click();
  await v.waitForURL(/\/cauta/);
  const u = new URL(v.url());
  u.searchParams.set('de', day(18));
  u.searchParams.set('la', day(21));
  await v.goto(u.href);
  await shot(v, `${k}-02-cautare`);
  if (phone) {
    await v.getByRole('button', { name: 'Hartă' }).click();
    await shot(v, `${k}-03-harta`);
  }
  await v.goto('/anunt/demo-mihai-boarding');
  await shot(v, `${k}-04-anunt`);

  const ana = await session('Ana', phone);
  await follow(ana, '/panou?vechi=1', /^\/rezervari\//);
  await shot(ana, `${k}-05-proprietar-rezervare`);
  const mihai = await session('Mihai', phone);
  await mihai.goto('/anunturi');
  await shot(mihai, `${k}-06-ingrijitor-anunturi`);
  await mihai.goto('/calendar');
  await shot(mihai, `${k}-07-ingrijitor-calendar`);
  await follow(mihai, '/panou?rol=ofer', /^\/rezervari\//);
  await shot(mihai, `${k}-08-ingrijitor-cerere`);
  const mod = await session('Moderator', phone);
  await mod.goto(phone ? '/admin' : '/admin?t=statistici&demo=1');
  await shot(mod, `${k}-09-moderator`);
}
await browser.close();
