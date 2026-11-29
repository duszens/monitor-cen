import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { affiliateLink, evaluate, strongest } from '../src/alerts.ts';
import { extractOffer, parsePrice } from '../src/extract.ts';
import { isAllowed, parseRobots } from '../src/robots.ts';
import type { PricePoint, Product, Rules } from '../src/types.ts';

const fx = (f: string) => readFileSync(new URL(`fixtures/${f}`, import.meta.url), 'utf8');

test('parsePrice rozumie polskie i angielskie formaty', () => {
  assert.equal(parsePrice('1 349,99 zł'), 1349.99);
  assert.equal(parsePrice('1.299,00'), 1299);
  assert.equal(parsePrice('1,299.50'), 1299.5);
  assert.equal(parsePrice('1 299'), 1299);
  assert.equal(parsePrice('39.9'), 39.9);
  assert.equal(parsePrice(129), 129);
  assert.equal(parsePrice('brak'), null);
});

test('JSON-LD z @graph i tablicą @type', () => {
  const o = extractOffer(fx('jsonld.html'))!;
  assert.equal(o.source, 'json-ld');
  assert.equal(o.price, 1349.99);
  assert.equal(o.available, true);
  assert.equal(o.image, 'https://img.example/10305.jpg');
});

test('microdata + brak w magazynie', () => {
  const o = extractOffer(fx('microdata.html'))!;
  assert.equal(o.source, 'microdata');
  assert.equal(o.price, 1599);
  assert.equal(o.available, false);
});

test('meta product:price', () => {
  const o = extractOffer(fx('meta.html'))!;
  assert.deepEqual([o.source, o.price, o.available], ['meta', 3299, true]);
});

test('brak danych o cenie → null', () => {
  assert.equal(extractOffer('<html><body>Cena: 99 zł</body></html>'), null);
});

const rules: Rules = { dropPercent: 10, lowestDays: 90, minHistory: 3 };
const p: Product = { id: 'x', name: 'Zestaw', url: 'https://sklep.pl/x', targetPrice: 100 };
const pt = (day: number, price: number, available: boolean | null = true): PricePoint =>
  ({ at: new Date(Date.UTC(2026, 10, day)).toISOString(), price, available });

test('pierwszy pomiar nie daje alertu', () => {
  assert.deepEqual(evaluate(p, [], pt(1, 120), rules), []);
});

test('spadek o ≥10% → drop; mały spadek → nic', () => {
  assert.equal(evaluate(p, [pt(1, 150)], pt(2, 130), rules)[0].kind, 'drop');
  assert.deepEqual(evaluate(p, [pt(1, 150)], pt(2, 145), rules), []);
});

test('cena docelowa ma pierwszeństwo przed resztą', () => {
  const a = evaluate(p, [pt(1, 150), pt(2, 140), pt(3, 130)], pt(4, 99), rules);
  assert.deepEqual(a.map((x) => x.kind).sort(), ['drop', 'lowest', 'target']);
  assert.equal(strongest(a)!.kind, 'target');
});

test('najniższa cena wymaga minimalnej historii', () => {
  assert.equal(evaluate(p, [pt(1, 150), pt(2, 149)], pt(3, 148), rules).some((a) => a.kind === 'lowest'), false);
  assert.equal(evaluate(p, [pt(1, 150), pt(2, 149), pt(3, 150)], pt(4, 148), rules).some((a) => a.kind === 'lowest'), true);
});

test('powrót do sprzedaży', () => {
  assert.equal(evaluate(p, [pt(1, 150, false)], pt(2, 150, true), rules)[0].kind, 'back-in-stock');
});

test('link partnerski', () => {
  assert.equal(affiliateLink({ ...p, affiliateUrl: 'https://aff.pl/?u={url}' }), 'https://aff.pl/?u=https%3A%2F%2Fsklep.pl%2Fx');
  assert.equal(affiliateLink(p), 'https://sklep.pl/x');
});

test('robots.txt: najdłuższa reguła wygrywa, własna sekcja bota', () => {
  const g = parseRobots(`
User-agent: *
Disallow: /koszyk
Disallow: /szukaj*
Allow: /szukaj/lego
Disallow: /*.pdf$

User-agent: MonitorCenBot
User-agent: InnyBot
Disallow: /tylko-dla-ludzi
`);
  assert.equal(isAllowed(g, '/koszyk/1', 'GoogleBot'), false);
  assert.equal(isAllowed(g, '/szukaj?q=x', 'GoogleBot'), false);
  assert.equal(isAllowed(g, '/szukaj/lego', 'GoogleBot'), true);
  assert.equal(isAllowed(g, '/plik.pdf', 'GoogleBot'), false);
  assert.equal(isAllowed(g, '/plik.pdf?x', 'GoogleBot'), true);
  assert.equal(isAllowed(g, '/koszyk', 'MonitorCenBot'), true);
  assert.equal(isAllowed(g, '/tylko-dla-ludzi/a', 'MonitorCenBot'), false);
});

test('JSON-LD: produkt zagnieżdżony w BuyAction (MediaMarkt) i mainEntity', () => {
  const buy = `<script type="application/ld+json">{"@context":"https://schema.org/","@type":"BuyAction","object":{"@type":"Product","name":"Ekspres","offers":{"@type":"Offer","price":2336,"priceCurrency":"PLN","availability":"https://schema.org/InStock"}}}</script>`;
  assert.deepEqual([extractOffer(buy)!.price, extractOffer(buy)!.name], [2336, 'Ekspres']);
  const page = `<script type="application/ld+json">{"@type":"WebPage","mainEntity":{"@type":"Product","name":"X","offers":[{"@type":"Offer","price":"99,90"}]}}</script>`;
  assert.equal(extractOffer(page)!.price, 99.9);
});

const ld = (price: number) => `<script type="application/ld+json">{"@type":"Product","name":"P","offers":{"price":${price},"priceCurrency":"PLN"}}</script>`;
const mmPrice = (id: string, strike: string, market = false) =>
  `"__typename":"CofrPriceFeature","id":"Media:pl:${id}","currency":"PLN","isProductOfTypeMarketplace":${market},"price":{"__typename":"X","amount":1},"strikePrice":${strike},"vatRate":0.23`;

test('MediaMarkt: Omnibus (LOP) produktu ze strony, nie polecanego; RRP pomijane; marketplace', () => {
  const url = 'https://mediamarkt.pl/pl/product/_ekspres-123.html';
  const other = mmPrice('999', '{"__typename":"S","amount":5000,"shouldBeStruck":true,"type":"LOP"}');
  const own = mmPrice('123', '{"__typename":"S","amount":1577,"shouldBeStruck":true,"type":"LOP"}');
  assert.deepEqual([extractOffer(ld(1349) + other + own, url)!.lowest30, extractOffer(ld(1349) + other + own, url)!.strike], [1577, undefined]);
  const rrp = mmPrice('123', '{"__typename":"S","amount":1999,"shouldBeStruck":true,"type":"RRP"}');
  assert.equal(extractOffer(ld(1349) + rrp, url)!.lowest30, undefined);
  const mp = extractOffer(ld(1349) + mmPrice('123', 'null', true).replace('"price":', '"marketplaceSeller":{"sellerName":"GAMEFINITY"},"price":'), url)!;
  assert.deepEqual([mp.marketplace, mp.seller], [true, 'GAMEFINITY']);
});

test('Morele: najniższa z 30 dni i cena przekreślona', () => {
  const h = ld(3475.99) + '<div class="product-price-old">3 581,29 zł</div><span class="x" data-testid="product-lowest-price">3 581,29 zł</span>';
  const o = extractOffer(h, 'https://www.morele.net/ekspres-6135624/')!;
  assert.deepEqual([o.lowest30, o.strike], [3581.29, 3581.29]);
});

test('Sferis: tylko blok głównego produktu, nie rekomendacje', () => {
  const main = '<h1>LEGO Concorde</h1><span>549,00 zł</span><button>Dodaj do koszyka</button>';
  const reco = 'Możesz być zainteresowany: Rivendell 2 399,00 zł 1 799,00 zł Najniższa cena z ostatnich 30 dni przed obniżką: 1 879,00 zł';
  const o = extractOffer(ld(549) + main + reco, 'https://www.sferis.pl/lego-concorde-i375088')!;
  assert.deepEqual([o.lowest30, o.strike], [undefined, undefined]);
  const promo = '<h1>Rivendell</h1> <s>2 399,00 zł</s> <b>1 799,00 zł</b> Najniższa cena z ostatnich 30 dni przed obniżką: <b>1 879,00 zł</b> Dodaj do koszyka';
  const p = extractOffer(ld(1799) + promo, 'https://www.sferis.pl/lego-rivendell-i339618')!;
  assert.deepEqual([p.lowest30, p.strike], [1879, 2399]);
});

test('odniesienie niższe od ceny albo absurdalnie wysokie jest ignorowane', () => {
  const url = 'https://www.morele.net/x-1/';
  assert.equal(extractOffer(ld(1000) + '<i data-testid="product-lowest-price">900 zł</i>', url)!.lowest30, undefined);
  assert.equal(extractOffer(ld(100) + '<i data-testid="product-lowest-price">9000 zł</i>', url)!.lowest30, undefined);
  assert.equal(extractOffer(ld(100) + '<i data-testid="product-lowest-price">900 zł</i>')!.lowest30, undefined); // bez adresu = bez odniesień
});
