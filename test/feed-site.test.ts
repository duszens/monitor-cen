import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { checkAll } from '../src/check.ts';
import { openDb, recentAlerts, storedProducts } from '../src/db.ts';
import { feedAvailability, filterItems, groupKey, itemToProduct, parseCeneoFeed, parseCsv, parseCsvFeed, parseGoogleFeed, slugify } from '../src/feed.ts';
import { bestTimeline, buildSite, collectItems, dealOf, niceName, verdict } from '../src/site.ts';
import type { FeedSource, ProductsFile } from '../src/types.ts';

const storedPrices = (db: ReturnType<typeof openDb>) => (db.prepare('SELECT product_id FROM prices ORDER BY rowid').all() as { product_id: string }[]).map((r) => r.product_id);
const fx = (f: string) => readFileSync(new URL(`fixtures/${f}`, import.meta.url), 'utf8');
const lego: Partial<FeedSource> = { groupPattern: '\\b(\\d{5})\\b', groupPrefix: 'lego-' };

test('feed Google Merchant: cena promocyjna, encje, CDATA, pomija pozycje bez ceny', () => {
  const items = parseGoogleFeed(fx('google-feed.xml'));
  assert.equal(items.length, 3);
  const [a, b] = items;
  assert.equal(a.title, 'LEGO® Icons 10305 Zamek Lwiego Rycerza & smok');
  assert.equal(a.price, 1349.99);
  assert.equal(a.currency, 'PLN');
  assert.equal(a.available, true);
  assert.equal(a.link, 'https://aff.example/c?u=https%3A%2F%2Fsklep.pl%2F10305&id=7');
  assert.equal(a.gtin, '5702017154558');
  assert.equal(b.available, false);
});

test('feed Ceneo: avail, stock=0, EAN i zdjęcie', () => {
  const [a, b, c] = parseCeneoFeed(fx('ceneo-feed.xml'));
  assert.deepEqual([a.id, a.price, a.available, a.gtin, a.brand, a.image], ['777', 1449, true, '5702017154558', 'LEGO', 'https://zabawki.example/img/10305.jpg']);
  assert.equal(b.available, false); // avail=99
  assert.equal(c.available, false); // stock=0
});

test('CSV: cudzysłowy, średnik, mapowanie kolumn', () => {
  assert.deepEqual(parseCsv('a;b\n"x; y";"z ""q"""\n'), [['a', 'b'], ['x; y', 'z "q"']]);
  const src: FeedSource = { id: 's', shop: 'S', url: 'f.csv', format: 'csv',
    csv: { columns: { id: 'ID', title: 'Nazwa', link: 'URL', price: 'Cena', salePrice: 'Promocja', availability: 'Dostępność' } } };
  const items = parseCsvFeed('ID;Nazwa;URL;Cena;Promocja;Dostępność\n1;"LEGO 10305; zamek";https://a.pl/1;1 499,00 zł;1399,00;tak\n2;LEGO 10316;https://a.pl/2;2199;;nie\n', src);
  assert.deepEqual(items.map((i) => [i.id, i.title, i.price, i.available]), [['1', 'LEGO 10305; zamek', 1399, true], ['2', 'LEGO 10316', 2199, false]]);
  assert.throws(() => parseCsvFeed('A;B\n1;2', src), /brak kolumny/);
});

test('dostępność z feedów', () => {
  assert.equal(feedAvailability('in_stock'), true);
  assert.equal(feedAvailability('preorder'), true);
  assert.equal(feedAvailability('out of stock'), false);
  assert.equal(feedAvailability('3'), true);
  assert.equal(feedAvailability('99'), false);
  assert.equal(feedAvailability(''), null);
});

test('filtr, grupa po numerze zestawu, a bez dopasowania po EAN', () => {
  const src = { id: 'k', shop: 'K', url: '', format: 'google', ...lego, filter: { brand: 'lego' } } as FeedSource;
  const items = filterItems(parseGoogleFeed(fx('google-feed.xml')), src);
  assert.deepEqual(items.map((i) => i.id), ['SKU-10305', 'SKU-42143']);
  assert.equal(groupKey(items[0], src), 'lego-10305');
  assert.equal(groupKey({ ...items[0], title: 'Zamek' }, src), 'ean-5702017154558');
  const p = itemToProduct(items[0], src, { 'lego-10305': 1300 });
  assert.deepEqual([p.id, p.group, p.targetPrice, p.shop, p.source], ['k-sku-10305', 'lego-10305', 1300, 'K', 'feed']);
  assert.equal(slugify('Zażółć gęślą jaźń — Łódź'), 'zazolc-gesla-jazn-lodz');
});

const file = (): ProductsFile => ({
  rules: { dropPercent: 10, lowestDays: 90, minHistory: 3 },
  feeds: [
    { id: 'a', shop: 'Sklep A', url: 'A', format: 'google', ...lego },
    { id: 'b', shop: 'Sklep B', url: 'B', format: 'google', ...lego },
  ],
  products: [],
});
const feedXml = (price: number, avail = 'in_stock') =>
  `<rss><channel><item><g:id>1</g:id><g:title>LEGO 10305 Zamek</g:title><g:link>https://x.pl/1</g:link><g:price>${price} PLN</g:price><g:availability>${avail}</g:availability></item></channel></rss>`;

async function run(prices: [number, number][]) {
  const db = openDb(':memory:');
  const sent = [];
  for (let d = 0; d < prices.length; d++) {
    const at = new Date(Date.UTC(2026, 10, 1 + d)).toISOString();
    const [pa, pb] = prices[d];
    sent.push(await checkAll(db, file(), { page: async () => '', feed: async (u) => feedXml(u === 'A' ? pa : pb) }, () => at));
  }
  return { db, sent };
}

test('w grupie alert dostaje tylko najtańsza oferta, i tylko jeden', async () => {
  // oba sklepy tanieją o >10% tego samego dnia → jeden alert, ze sklepu B (taniej)
  const r1 = await run([[1500, 1500], [1300, 1250]]);
  assert.equal(r1.sent[1].length, 1);
  assert.equal(r1.sent[1][0].product.id, 'b-1');
  // A tanieje o 10%, ale B i tak jest tańszy → brak alertu
  const r2 = await run([[1500, 1000], [1350, 1000]]);
  assert.deepEqual(r2.sent[1], []);
  assert.equal(recentAlerts(r1.db).length, 1);
  assert.equal(storedProducts(r1.db, 'feed').length, 2);
});

test('błąd jednego feedu nie zatrzymuje reszty', async () => {
  const db = openDb(':memory:');
  await checkAll(db, file(), { page: async () => '', feed: async (u) => { if (u === 'A') throw new Error('HTTP 500'); return feedXml(1000); } });
  assert.deepEqual(storedProducts(db).map((p) => p.id), ['b-1']);
});

test('strona: podstrona grupy, ceny.json, RSS, sitemap, escapowanie', async () => {
  const { db } = await run([[1500, 1600], [1450, 1600], [1400, 1600], [1200, 1590]]);
  const items = collectItems(db, file());
  assert.equal(items.length, 1);
  assert.equal(items[0].slug, 'lego-10305');
  assert.equal(items[0].best.shop, 'Sklep A');
  assert.equal(verdict(items[0]).cls, 'good');

  const site = buildSite(db, file(), { title: 'Okazje <LEGO>', url: 'https://okazje.example', now: new Date(Date.UTC(2026, 10, 5)) });
  const page = site.get('p/lego-10305.html')!;
  assert.match(page, /<svg class="chart"/);
  assert.match(page, /"@type":"AggregateOffer".*"offerCount":2/);
  assert.match(page, /rel="sponsored noopener"/);
  assert.match(site.get('index.html')!, /Okazje &lt;LEGO&gt;/);
  assert.doesNotMatch(site.get('index.html')!, /Okazje <LEGO>/);
  const data = JSON.parse(site.get('data/ceny.json')!);
  assert.equal(data.products['lego-10305'].price, 1200);
  assert.match(site.get('okazje.xml')!, /<item><title>🔥|<item><title>📉/);
  assert.match(site.get('sitemap.xml')!, /https:\/\/okazje\.example\/p\/lego-10305\.html/);
  assert.ok(site.has('robots.txt') && site.has('assets/app.js'));
  assert.ok(!buildSite(db, file(), { title: 'x' }).has('sitemap.xml'));
});

test('oferta bez świeżych danych (zniknęła z feedu) nie jest „najtańsza”', async () => {
  const db = openDb(':memory:');
  const f = file();
  await checkAll(db, f, { page: async () => '', feed: async (u) => feedXml(u === 'A' ? 900 : 1500) }, () => '2026-11-01T00:00:00.000Z');
  await checkAll(db, { ...f, feeds: [f.feeds![1]] }, { page: async () => '', feed: async () => feedXml(1500) }, () => '2026-11-20T00:00:00.000Z');
  const [it] = collectItems(db, f);
  assert.equal(it.best.shop, 'Sklep B');
  assert.equal(it.offers.find((o) => o.shop === 'Sklep A')!.stale, true);
});

test('cleanUrls (Cloudflare Pages): linki, canonical i sitemap bez .html; demo nie jest indeksowane', async () => {
  const { db } = await run([[1500, 1600], [1200, 1600]]);
  const site = buildSite(db, file(), { title: 'x', url: 'https://o.example', cleanUrls: true });
  assert.match(site.get('index.html')!, /href="p\/lego-10305"/);
  assert.match(site.get('p/lego-10305.html')!, /<link rel="canonical" href="https:\/\/o\.example\/p\/lego-10305">/);
  assert.match(site.get('p/lego-10305.html')!, /data-ext=""/);
  assert.match(site.get('sitemap.xml')!, /<loc>https:\/\/o\.example\/p\/lego-10305<\/loc>/);
  assert.match(site.get('_headers')!, /\/data\/\*\n {2}Cache-Control: no-cache/);
  const demo = buildSite(db, file(), { title: 'x', url: 'https://o.example', demo: true });
  assert.match(demo.get('index.html')!, /Wersja demonstracyjna/);
  assert.equal(demo.get('robots.txt'), 'User-agent: *\nDisallow: /\n');
  assert.ok(!demo.has('sitemap.xml'));
  // bez cleanUrls (FTP) zostaje .html
  assert.match(buildSite(db, file(), { title: 'x' }).get('index.html')!, /href="p\/lego-10305\.html"/);
});

test('indeks okazji: historia najlepszej ceny i inne sklepy jako osobne powody', async () => {
  // A: 1500 przez 4 dni, potem 1200; B stale 1600
  const { db } = await run([[1500, 1600], [1500, 1600], [1500, 1600], [1500, 1600], [1200, 1600]]);
  const now = Date.UTC(2026, 10, 6);
  const [it] = collectItems(db, file());
  assert.deepEqual(bestTimeline(it.offers).map((p) => p.price), [1500, 1500, 1500, 1500, 1200]);
  const d = dealOf(it, now, 4)!;
  const hist = d.reasons.find((r) => r.kind === 'history')!, shops = d.reasons.find((r) => r.kind === 'shops')!;
  assert.deepEqual([hist.ref, Math.round(hist.pct)], [1500, 20]);
  assert.deepEqual([shops.ref, Math.round(shops.pct), shops.label], [1600, 25, 'w Sklep B']);
  assert.equal(d.kind, 'shops'); // główny powód = największa obniżka
  assert.equal(d.gem, true);
  assert.equal(d.lowest90, true);
  assert.equal(d.score, Math.min(100, Math.round(25 * 3 + 20 + 8)));
  assert.equal(d.since, new Date(Date.UTC(2026, 10, 5)).toISOString());
  const page = buildSite(db, file(), { title: 'x', now: new Date(now) }).get('index.html')!;
  assert.match(page, /class="deal c-[a-z-]+ is-gem" data-score="\d+"/);
  assert.match(page, /w Sklep B: 1600,00 zł/);   // inny sklep: porównanie, bez przekreślenia
  assert.doesNotMatch(page, /w Sklep B: <s>/);
});

test('za krótka historia: brak powodu „historia”; sama różnica sklepów to osobny rodzaj okazji', async () => {
  const short = await run([[1500, 1600], [1200, 1600]]);
  const d1 = dealOf(collectItems(short.db, file())[0], Date.UTC(2026, 10, 3), 4)!;
  assert.ok(!d1.reasons.some((r) => r.kind === 'history'));
  const flat = await run([[1000, 1060], [1000, 1060], [1000, 1060], [1000, 1060], [1000, 1060]]);
  const [it] = collectItems(flat.db, file());
  assert.equal(dealOf(it, Date.UTC(2026, 10, 6), 4), null); // różnica 5,7% < 8% → bez okazji
  assert.match(buildSite(flat.db, file(), { title: 'x' }).get('index.html')!, /Jeszcze nic nie potaniało/);
});

test('strony kategorii i brak zdjęć ze stron sklepów', async () => {
  const db = openDb(':memory:');
  const f: ProductsFile = { rules: file().rules, products: [
    { id: 'e1', name: 'Słuchawki', category: 'Elektronika', url: 'https://s.pl/1' },
    { id: 'l1', name: 'Zestaw', category: 'LEGO', url: 'https://s.pl/2' },
  ] };
  const html = '<script type="application/ld+json">{"@type":"Product","image":"https://s.pl/foto.jpg","offers":{"price":100}}</script>';
  await checkAll(db, f, { page: async () => html, feed: async () => '' });
  const site = buildSite(db, f, { title: 'x', url: 'https://o.example' });
  assert.ok(site.has('k/elektronika.html') && site.has('k/lego.html'));
  assert.match(site.get('k/lego.html')!, /Zestaw/);
  assert.doesNotMatch(site.get('k/lego.html')!, /Słuchawki<\/a>/);
  assert.doesNotMatch(site.get('index.html')!, /foto\.jpg/);
  assert.match(site.get('sitemap.xml')!, /k\/lego\.html/);
});

test('różnica cen między sklepami pierwszego dnia: okazja „taniej niż gdzie indziej”, nie „spadek” ani „najniższa”', async () => {
  const { db } = await run([[669, 1058]]);
  const html = buildSite(db, file(), { title: 'x' }).get('index.html')!;
  const d = dealOf(collectItems(db, file())[0], Date.UTC(2026, 10, 2), 4)!;
  assert.deepEqual(d.reasons.map((r) => r.kind), ['shops']);
  assert.doesNotMatch(html, /badge low">najniższa/);
  assert.doesNotMatch(html, /zwykle: /);
  assert.match(html, /Taniej niż gdzie indziej −37%/);
  assert.match(html, /2 sklepy, do 1058,00 zł/);
  assert.match(verdict(collectItems(db, file())[0]).text, /Za mało pomiarów/);
});

test('jeden przebieg = jeden znacznik czasu dla wszystkich ofert', async () => {
  const db = openDb(':memory:');
  let n = 0;
  await checkAll(db, file(), { page: async () => '', feed: async (u) => feedXml(u === 'A' ? 1265 : 1106) }, () => new Date(Date.UTC(2026, 10, 1, 0, 0, n++)).toISOString());
  const [it] = collectItems(db, file());
  assert.equal(it.timeline.length, 1);
  const d = dealOf(it, Date.UTC(2026, 10, 2), 4)!;
  assert.ok(!d.reasons.some((r) => r.kind === 'history')); // jeden pomiar to nie spadek ceny
});

test('sklepy są sprawdzane równolegle, kolejność zapisu zgodna z plikiem', async () => {
  const db = openDb(':memory:');
  const f: ProductsFile = { rules: file().rules, products: [
    { id: 'a1', name: 'A1', url: 'https://a.pl/1' }, { id: 'b1', name: 'B1', url: 'https://b.pl/1' },
    { id: 'a2', name: 'A2', url: 'https://a.pl/2' }, { id: 'b2', name: 'B2', url: 'https://b.pl/2' },
  ] };
  const log: string[] = [];
  let active = 0, maxActive = 0;
  const page = async (u: string) => {
    active++; maxActive = Math.max(maxActive, active); log.push(u);
    await new Promise((r) => setTimeout(r, 20)); active--;
    return '<script type="application/ld+json">{"@type":"Product","offers":{"price":10}}</script>';
  };
  await checkAll(db, f, { page, feed: async () => '' });
  assert.equal(maxActive, 2); // dwa sklepy naraz, nigdy dwa zapytania do jednego sklepu
  assert.deepEqual(log.filter((u) => u.includes('a.pl')), ['https://a.pl/1', 'https://a.pl/2']);
  assert.deepEqual(storedPrices(db), ['a1', 'b1', 'a2', 'b2']);
});

test('nazwy ze sklepów: wersaliki tylko dla skrótów i kodów', () => {
  assert.equal(niceName('Słuchawki SONY WH-1000XM5 ANC Czarny'), 'Słuchawki Sony WH-1000XM5 ANC Czarny');
  assert.equal(niceName('Klocki LEGO 10989 DUPLO PARK WODNY'), 'Klocki LEGO 10989 Duplo Park Wodny');
  assert.equal(niceName('Telewizor PHILIPS 4K OLED 55OLED911'), 'Telewizor Philips 4K OLED 55OLED911');
  assert.equal(niceName('Ekspres DeLonghi ECAM 22.110.B'), 'Ekspres DeLonghi ECAM 22.110.B');
});

test('sklep, który przestał odpowiadać, jest pomijany po kilku błędach z rzędu', async () => {
  const db = openDb(':memory:');
  const products = Array.from({ length: 20 }, (_, i) => ({ id: `z${i}`, name: `Z${i}`, url: `https://zly.pl/${i}` }))
    .concat([{ id: 'ok', name: 'OK', url: 'https://dobry.pl/1' }]);
  let calls = 0;
  await checkAll(db, { rules: file().rules, products }, { feed: async () => '', page: async (u) => {
    if (u.includes('zly.pl')) { calls++; throw new TypeError('fetch failed'); }
    return '<script type="application/ld+json">{"@type":"Product","offers":{"price":10}}</script>';
  } });
  assert.equal(calls, 5); // HOST_GIVE_UP
  assert.deepEqual(storedPrices(db), ['ok']);
  const meta = db.prepare("SELECT last_error FROM meta WHERE product_id = 'z19'").get() as { last_error: string };
  assert.match(meta.last_error, /pominięto/);
});

test('strony sklepów, „jak liczymy”, 404, okazje.json, PWA', async () => {
  const { db } = await run([[669, 1058]]);
  const site = buildSite(db, file(), { title: 'x', url: 'https://o.example', cleanUrls: true });
  const shopA = site.get('s/sklep-a.html')!, shopB = site.get('s/sklep-b.html')!;
  assert.match(shopA, /tu najtaniej/);
  assert.match(shopB, /taniej w Sklep A: 669 zł/);
  assert.match(site.get('p/lego-10305.html')!, /<a href="\.\.\/s\/sklep-a">Sklep A<\/a>/);
  assert.match(site.get('jak-liczymy.html')!, /Promocja w sklepie/);
  assert.ok(site.has('404.html'));
  const okazje = JSON.parse(site.get('data/okazje.json')!);
  assert.equal(okazje.deals[0].reasons[0].kind, 'shops');
  assert.equal(JSON.parse(site.get('manifest.webmanifest')!).display, 'standalone');
  assert.match(site.get('sw.js')!, /const V = 'mc-\d+'/);
  assert.match(site.get('sitemap.xml')!, /\/s\/sklep-a</);
  assert.match(site.get('index.html')!, /<a href="s\/sklep-b">Sklep B<\/a>/); // stopka
});

test('oferta zewnętrznego sprzedawcy nie jest odniesieniem dla „taniej niż gdzie indziej”', async () => {
  const db = openDb(':memory:');
  const f: ProductsFile = { rules: file().rules, products: [
    { id: 'a', name: 'X', group: 'g', shop: 'Sklep A', url: 'https://a.pl/1' },
    { id: 'm', name: 'X', group: 'g', shop: 'MediaMarkt', url: 'https://mediamarkt.pl/pl/product/_x-555.html' },
  ] };
  const pages: Record<string, string> = {
    'https://a.pl/1': '<script type="application/ld+json">{"@type":"Product","offers":{"price":1000}}</script>',
    'https://mediamarkt.pl/pl/product/_x-555.html': '<script type="application/ld+json">{"@type":"Product","offers":{"price":2000}}</script>"__typename":"CofrPriceFeature","id":"Media:pl:555","isProductOfTypeMarketplace":true,"marketplaceSeller":{"sellerName":"DROGO"},"vatRate":1',
  };
  await checkAll(db, f, { feed: async () => '', page: async (u) => pages[u] });
  const [it] = collectItems(db, f);
  assert.equal(it.offers.find((o) => o.shop === 'MediaMarkt')!.now.seller, 'DROGO');
  assert.equal(dealOf(it, Date.now(), 4), null); // 50% „taniej” niż zawyżona oferta zewnętrzna — to nie okazja
  assert.match(buildSite(db, f, { title: 'x' }).get('p/g.html')!, /sprzedawca: DROGO/);
});

test('Omnibus od zewnętrznego sprzedawcy nie tworzy okazji', async () => {
  const db = openDb(':memory:');
  const f: ProductsFile = { rules: file().rules, products: [{ id: 'm', name: 'TV', shop: 'MediaMarkt', url: 'https://mediamarkt.pl/pl/product/_tv-777.html' }] };
  const mm = (market: boolean) => `<script type="application/ld+json">{"@type":"Product","offers":{"price":1799}}</script>"__typename":"CofrPriceFeature","id":"Media:pl:777","isProductOfTypeMarketplace":${market},"marketplaceSeller":{"sellerName":"Action"},"strikePrice":{"__typename":"S","amount":6496,"shouldBeStruck":true,"type":"LOP"},"vatRate":1`;
  await checkAll(db, f, { feed: async () => '', page: async () => mm(true) });
  assert.equal(dealOf(collectItems(db, f)[0], Date.now(), 4), null);
  const db2 = openDb(':memory:');
  await checkAll(db2, f, { feed: async () => '', page: async () => mm(false) });
  assert.equal(dealOf(collectItems(db2, f)[0], Date.now(), 4)!.kind, 'omnibus'); // od samego sklepu — tak
});

test('perełka wymaga też kwoty: −30% z 40 zł to okazja, ale nie perełka', async () => {
  const { db } = await run([[28, 40]]);
  const d = dealOf(collectItems(db, file())[0], Date.UTC(2026, 10, 2), 4)!;
  assert.equal(Math.round(d.pct), 30);
  assert.equal(d.gem, false);
});
