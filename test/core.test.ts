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
