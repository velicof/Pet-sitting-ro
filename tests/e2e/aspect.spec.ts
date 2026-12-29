import AxeBuilder from '@axe-core/playwright';
import { mkdirSync } from 'node:fs';
import { day, DT, expect, login, test } from './kit';
import { readEnv } from '../../scripts/lib.mjs';
import type { Page } from '@playwright/test';

const pass = () => readEnv('.env.demo').DEMO_PASSWORD;
const cauta = `/cauta?s=boarding&loc=${DT}&de=${day(18)}&la=${day(21)}&animale=caine:mediu`;
const PUBLIC = [
  '/',
  cauta,
  '/cauta?s=walking&gratuit=1',
  '/anunt/demo-mihai-boarding',
  '/cont',
  '/siguranta',
  '/reguli',
  '/ajutor',
  '/termeni',
  '/confidentialitate',
  '/cookies',
  '/surse-date',
  '/demo',
  '/nu-exista',
];
const ROLES: [string, string[]][] = [
  ['', PUBLIC],
  [
    'ana',
    [
      '/panou',
      '/panou?vechi=1',
      '/animale',
      '/animale/nou',
      '/cereri',
      '/cereri/nou',
      '/notificari',
      '/setari',
      '/favorite',
      '/sesizari',
      '/anunt/demo-carmen-boarding',
      '@cerere',
      '@finalizata',
    ],
  ],
  ['mihai', ['/panou?rol=ofer', '/anunturi', '/calendar', '@anunt', '@activa']],
  [
    'moderator',
    ['/admin', '/admin?t=profiluri', '/admin?t=recenzii', '/admin?t=cazuri', '/admin?t=statistici&demo=1', '/admin?t=istoric', '/admin?t=erori'],
  ],
];
/** Pagină cu id variabil: ajunge la ea ca un om, prin link. */
async function visit(p: Page, u: string) {
  const via: Record<string, [string, RegExp]> = {
    '@cerere': ['/cereri', /^\/cereri\/[0-9a-f-]{36}/],
    '@finalizata': ['/panou?vechi=1', /^\/rezervari\//],
    '@activa': ['/panou?rol=ofer', /^\/rezervari\//],
    '@anunt': ['/anunturi', /^\/anunturi\/[0-9a-f-]{36}/],
  };
  if (!via[u]) return void (await p.goto(u, { waitUntil: 'networkidle' }));
  await p.goto(via[u][0], { waitUntil: 'networkidle' });
  const hrefs = await p.locator('main a').evaluateAll((a) => a.map((x) => x.getAttribute('href') ?? ''));
  const h = hrefs.find((x) => via[u][1].test(x));
  expect(h, `link pentru ${u}`).toBeTruthy();
  await p.goto(h!, { waitUntil: 'networkidle' });
}
const DIR = process.env.CAPTURI;
for (const [who, pages] of ROLES)
  test(`@webkit accesibilitate și încadrare, ${who || 'vizitator'}`, async ({ open }, info) => {
    test.setTimeout(240_000);
    const p = await open(null, '/cont');
    if (who) await login(p, `${who}@demo.invalid`, '/panou', pass());
    for (const u of pages) {
      await visit(p, u);
      const name = `${who || 'vizitator'}-${
        u
          .replace(/\?.*(vechi|t|rol)=(\w+).*/, '-$2')
          .replace(/\?.*/, '')
          .replace(/[^a-z-]+/gi, '_')
          .replace(/^_|_$/g, '') || 'acasa'
      }`;
      for (const w of info.project.name === 'desktop' ? [768, 1440] : [360, 390]) {
        await p.setViewportSize({ width: w, height: w < 500 ? 800 : 900 });
        await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 60))));
        const over = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect.soft(over, `${u} depășește ecranul la ${w}px`).toBeLessThanOrEqual(0);
        if (DIR) {
          mkdirSync(DIR, { recursive: true });
          await p.screenshot({ path: `${DIR}/${info.project.name}-${w}-${name}.png`, fullPage: true });
        }
      }
      const a = await new AxeBuilder({ page: p as never }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
      expect
        .soft(
          a.violations.map(
            (v) =>
              `${v.id}: ${v.nodes
                .map((n) => `${n.target} ${n.failureSummary?.slice(0, 160)}`)
                .slice(0, 3)
                .join(' | ')}`,
          ),
          u,
        )
        .toEqual([]);
    }
  });

test('tastatură: căutare completă fără mouse, focus vizibil, dialogul se închide cu Escape', async ({ open }) => {
  const p = await open(null, '/');
  await p.keyboard.press('Tab');
  await expect(p.locator(':focus')).toContainText('Sari la conținut');
  await p.getByRole('combobox', { name: 'Localitate sau cartier' }).focus();
  await p.keyboard.type('ghenc');
  await expect(p.getByRole('option', { name: /Ghencea/ }).first()).toBeVisible();
  await p.keyboard.press('Enter');
  await expect(p.getByRole('combobox', { name: 'Localitate sau cartier' })).toHaveValue(/Ghencea/);
  const c = p.getByRole('button', { name: /^Când/ });
  await c.focus();
  await p.keyboard.press('Enter');
  await expect(p.getByRole('dialog')).toBeVisible();
  await p.keyboard.press('Escape');
  await expect(p.getByRole('dialog')).toBeHidden();
  await expect(c).toBeFocused();
  // Închis și redeschis imediat: evenimentul întârziat de închidere nu mai anulează redeschiderea.
  for (let i = 0; i < 5; i++) {
    await p.keyboard.press('Enter');
    await p.keyboard.press('Escape');
  }
  await p.keyboard.press('Enter');
  await p.locator(`#zi-${day(0)}`).focus();
  await p.keyboard.press('ArrowDown');
  await expect(p.locator(`#zi-${day(7)}`)).toBeFocused();
  await p.keyboard.press('Enter');
  await p.keyboard.press('ArrowRight');
  await expect(p.locator(`#zi-${day(8)}`)).toBeFocused();
  await p.keyboard.press('Enter');
  await p.getByRole('button', { name: 'Aplică' }).focus();
  await p.keyboard.press('Enter');
  const go = p.getByRole('button', { name: 'Caută îngrijitori' });
  await go.focus();
  expect(await go.evaluate((e) => getComputedStyle(e).outlineStyle)).not.toBe('none');
  await p.keyboard.press('Enter');
  await p.waitForURL(/\/cauta/);
  await expect(p.getByTestId('anunt').first()).toContainText('lei');
});

test('imagini lente și texte lungi nu mută pagina', async ({ open }) => {
  const p = await open(null, '/reguli');
  await p.route('**/public-media/**', async (r) => {
    await new Promise((x) => setTimeout(x, 1500));
    await r.continue();
  });
  await p.goto(cauta, { waitUntil: 'commit' });
  const card = p.getByTestId('anunt').nth(1);
  await expect(card).toBeVisible();
  const a = await card.boundingBox();
  await p.waitForLoadState('networkidle');
  const b = await card.boundingBox();
  expect(Math.abs(a!.y - b!.y)).toBeLessThan(2);
  const cls = await p.evaluate(
    () =>
      new Promise<number>((r) => {
        let s = 0;
        new PerformanceObserver((l) => {
          for (const e of l.getEntries() as unknown as { value: number; hadRecentInput: boolean }[]) if (!e.hadRecentInput) s += e.value;
        }).observe({ type: 'layout-shift', buffered: true });
        setTimeout(() => r(s), 300);
      }),
  );
  expect(cls).toBeLessThan(0.05);
  await p
    .getByTestId('anunt')
    .first()
    .locator('h2,h3')
    .first()
    .evaluate((e) => (e.textContent = 'Foartelungfărăspații'.repeat(8)));
  expect(await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
});

test('@telefon harta acoperă lista, iar cartela aleasă se poate deschide', async ({ open }) => {
  const p = await open(null, cauta);
  // telefonul nu încarcă harta până nu este cerută
  await expect(p.getByTestId('anunt').first()).toBeVisible();
  await expect(p.locator('.leaflet-container')).toHaveCount(0);
  await p.getByRole('button', { name: 'Hartă' }).click();
  const pin = p.locator('.map-pin[title*="Moghioroș"]');
  await pin.click();
  const box = p.getByRole('region', { name: 'Hartă cu zone aproximative' }).filter({ visible: true });
  const b = (await box.boundingBox())!;
  // regresie: inimile din listă se vedeau peste hartă
  const top = await p.evaluate(
    ([x, y, h]) => [0.15, 0.3, 0.45].every((k) => !!document.elementFromPoint(x, y + h * k)?.closest('[role=region]')),
    [b.x + 36, b.y, b.height],
  );
  expect(top).toBe(true);
  const panel = p.getByTestId('harta-telefon');
  const card = panel.getByRole('link', { name: /Parcul Moghioroș/ });
  await expect(card).toBeVisible();
  // punctul ales rămâne vizibil deasupra cartelei, iar butonul de apropiere nu intră sub antet
  const reachable = (sel: string) =>
    panel.locator(sel).evaluate((e) => {
      const r = e.getBoundingClientRect();
      return e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
    });
  expect(await reachable('.map-pin.on')).toBe(true);
  expect(await reachable('.leaflet-control-zoom-in')).toBe(true);
  if (process.env.CAPTURI) await p.screenshot({ path: `${process.env.CAPTURI}/harta-telefon.png` });
  await card.click();
  await p.waitForURL(/anunt/);
});
