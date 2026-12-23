// Construiește migrația cu locuri din pachetele @nspot/geo-pack-romania* (date SIRUTA/ANCPI/OSM).
// Folosire: node scripts/geo-build.mjs <director-cu-pachetele>
import fs from 'node:fs';
import path from 'node:path';
const src = process.argv[2];
if (!src) {
  console.error('Lipsește directorul sursă');
  process.exit(1);
}
const rd = (p) => JSON.parse(fs.readFileSync(path.join(src, p, 'package/pack.json'), 'utf8'));
const ro = rd('geo-pack-romania'),
  uat = rd('geo-pack-romania-uat'),
  loc = rd('geo-pack-romania-localities');
const fold = (s) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
const q = (s) => (s === null || s === undefined ? 'null' : typeof s === 'number' ? String(s) : `'${s.replace(/'/g, "''")}'`);
const judete = ro.regions.features.map((f) => f.properties).filter((p) => p.tags.includes('judet') || p.slug === 'bucuresti');
const jBySlug = new Map(judete.map((j) => [j.slug, { id: j.properties.siruta, name: j.name, code: j.code.replace('RO-', '') }]));
const feats = Array.isArray(loc.localities) ? loc.localities : (loc.localities.features ?? Object.values(loc.localities).find(Array.isArray));
const P = (f) => (f.properties && f.type === 'Feature' ? { ...f.properties, geometry: f.geometry } : f);
const localities = feats.map(P);
const pt = (l) => {
  const g = l.geometry ?? l.point;
  if (!g) return null;
  return Array.isArray(g) ? g : Array.isArray(g.coordinates) ? g.coordinates : null;
};
const seat = new Map();
for (const l of localities) if (l.tags.includes('resedinta')) seat.set(l.parent, l);
const uats = uat.regions.features.map((f) => f.properties);
const uBySlug = new Map(uats.map((u) => [u.slug, u]));
const bbox = (f) => {
  let a = [180, 90, -180, -90];
  const w = (c) =>
    typeof c[0] === 'number' ? (a = [Math.min(a[0], c[0]), Math.min(a[1], c[1]), Math.max(a[2], c[0]), Math.max(a[3], c[1])]) : c.forEach(w);
  w(f.geometry.coordinates);
  return a;
};
const ctr = (slug) => {
  const f = uat.regions.features.find((x) => x.properties.slug === slug);
  const b = bbox(f);
  return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
};
const rows = [];
const r4 = (n) => Math.round(n * 1e4) / 1e4;
const add = (id, kind, name, parent, j, c, pop, label) =>
  rows.push([id, kind, name, fold(name), parent, j.code, j.name, r4(c[1]), r4(c[0]), pop ?? 0, label]);
for (const j of jBySlug.values()) {
  if (j.code === 'B') continue;
  const us = uats.filter((u) => u.level === 2 && jBySlug.get(u.parent)?.code === j.code);
  const s = us.find((u) => u.tags.includes('resedinta-judet')) ?? us[0];
  add(j.id, 'judet', j.name, null, j, pt(seat.get(s.slug) ?? {}) ?? ctr(s.slug), 0, `Județul ${j.name}`);
}
const B = jBySlug.get('bucuresti');
for (const u of uats) {
  if (u.slug === 'bucuresti-b') {
    add(+u.code, 'uat', 'București', null, B, [26.1025, 44.4323], u.properties.population_2021, 'București');
    continue;
  }
  if (u.level === 3) {
    add(+u.code, 'sector', u.name, 179132, B, ctr(u.slug), 250000, `${u.name}, București`);
    continue;
  }
  const j = jBySlug.get(u.parent);
  const s = seat.get(u.slug);
  add(+u.code, 'uat', u.name, j.id, j, (s && pt(s)) ?? ctr(u.slug), u.properties.population_2021, `${u.name}, jud. ${j.name}`);
}
for (const l of localities) {
  const u = uBySlug.get(l.parent);
  if (!u || u.slug === 'bucuresti-b' || u.level === 3) continue;
  if (l.name === u.name && l.tags.includes('resedinta')) continue;
  const j = jBySlug.get(u.parent);
  const s = seat.get(u.slug);
  add(
    +l.code,
    'localitate',
    l.name,
    +u.code,
    j,
    pt(l) ?? (s && pt(s)) ?? ctr(u.slug),
    0,
    l.name === u.name ? `${l.name}, jud. ${j.name}` : `${l.name} (${u.name}), jud. ${j.name}`,
  );
}
const sectorId = new Map(uats.filter((u) => u.level === 3).map((u) => [+u.name.slice(-1), +u.code]));
JSON.parse(fs.readFileSync(new URL('./cartiere-bucuresti.json', import.meta.url), 'utf8')).forEach(([n, s, la, lo], i) =>
  add(900001 + i, 'cartier', n, sectorId.get(s), B, [lo, la], n === 'Drumul Taberei' ? 60000 : 30000, `${n}, Sectorul ${s}, București`),
);
const ids = new Set();
for (const r of rows) {
  if (ids.has(r[0])) throw new Error('id dublu ' + r[0] + r[2]);
  ids.add(r[0]);
}
let sql =
  '-- Generat de scripts/geo-build.mjs. SIRUTA © INS (CC BY 4.0), limite © ANCPI (CC BY 4.0), puncte © contribuitorii OpenStreetMap (ODbL 1.0).\n';
const rank = { judet: 0, uat: 1, sector: 2, localitate: 3, cartier: 3 };
rows.sort((a, b) => rank[a[1]] - rank[b[1]] || a[0] - b[0]);
for (let i = 0; i < rows.length; i += 500)
  sql +=
    'insert into public.places(id,kind,name,name_search,parent_id,county_code,county_name,lat,lon,population,label) values\n' +
    rows
      .slice(i, i + 500)
      .map((r) => '(' + r.map(q).join(',') + ')')
      .join(',\n') +
    ';\n';
fs.writeFileSync('supabase/migrations/20261223000200_places_data.sql', sql);
console.log(
  rows.length,
  'locuri',
  Object.groupBy ? Object.fromEntries(Object.entries(Object.groupBy(rows, (r) => r[1])).map(([k, v]) => [k, v.length])) : '',
);
