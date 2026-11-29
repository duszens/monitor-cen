import { parsePrice } from './extract.ts';
import type { FeedItem, FeedSource, Product } from './types.ts';

/**
 * Import feedów produktowych z sieci afiliacyjnych (XML Google Merchant, XML Ceneo, CSV).
 * Legalne i stabilne źródło: sklep sam udostępnia ceny partnerom, linki są już partnerskie.
 * Parser bez zależności: feedy mają prostą, płaską strukturę.
 */

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

export function decodeXml(s: string): string {
  const cdata = s.match(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/);
  if (cdata) return cdata[1].trim();
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
      if (e[0] === '#') {
        const code = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
        return Number.isFinite(code) ? String.fromCodePoint(code) : m;
      }
      return ENTITIES[e.toLowerCase()] ?? m;
    })
    .trim();
}

const escRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Zawartość pierwszego elementu o danej nazwie (np. "g:price") wewnątrz fragmentu XML. */
function tag(xml: string, name: string): string | undefined {
  const m = xml.match(new RegExp(`<${escRe(name)}(?:\\s[^>]*)?>([\\s\\S]*?)</${escRe(name)}>`, 'i'));
  return m ? decodeXml(m[1]) : undefined;
}

function attrOf(openTag: string, name: string): string | undefined {
  const m = openTag.match(new RegExp(`\\s${escRe(name)}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i'));
  return m ? decodeXml(m[1] ?? m[2]) : undefined;
}

/** Dostępność z feedu: Google „in_stock”, Ceneo avail="1" (1/3/7 dni = jest, 99 = brak), CSV „tak/nie”. */
export function feedAvailability(v: string | undefined): boolean | null {
  if (v == null || v.trim() === '') return null;
  const s = v.toLowerCase().replace(/[\s_-]+/g, '');
  if (/^(instock|available|preorder|backorder|limitedavailability|tak|yes|true|dostępny|dostepny)$/.test(s)) return true;
  if (/^(outofstock|soldout|discontinued|nie|no|false|niedostępny|niedostepny)$/.test(s)) return false;
  if (/^\d+$/.test(s)) return Number(s) < 99 && Number(s) > 0; // Ceneo: 1, 3, 7, 14 = dostępny; 99 = brak
  return null;
}

/** „1299.00 PLN” → { price, currency } */
function priceWithCurrency(v: string | undefined): { price: number; currency?: string } | null {
  if (!v) return null;
  const price = parsePrice(v);
  if (price == null) return null;
  return { price, currency: v.match(/\b([A-Z]{3})\b/)?.[1] };
}

export function parseGoogleFeed(xml: string): FeedItem[] {
  const items: FeedItem[] = [];
  for (const m of xml.matchAll(/<(item|entry)(?:\s[^>]*)?>([\s\S]*?)<\/\1>/gi)) {
    const x = m[2];
    const g = (n: string) => tag(x, `g:${n}`) ?? tag(x, n);
    const regular = priceWithCurrency(g('price'));
    const sale = priceWithCurrency(g('sale_price'));
    const best = sale && (!regular || sale.price < regular.price) ? sale : regular;
    const id = g('id'), title = g('title'), link = g('link') ?? x.match(/<link[^>]*href=["']([^"']+)["']/i)?.[1];
    if (!id || !title || !link || !best) continue;
    items.push({
      id, title, link: decodeXml(link), price: best.price, currency: best.currency ?? regular?.currency ?? 'PLN',
      available: feedAvailability(g('availability')), image: g('image_link'), gtin: g('gtin') ?? g('ean'), brand: g('brand'),
    });
  }
  return items;
}

export function parseCeneoFeed(xml: string): FeedItem[] {
  const items: FeedItem[] = [];
  for (const m of xml.matchAll(/<o(\s[^>]*)>([\s\S]*?)<\/o>/gi)) {
    const open = m[1], x = m[2];
    const price = parsePrice(attrOf(open, 'price'));
    const id = attrOf(open, 'id'), link = attrOf(open, 'url'), title = tag(x, 'name');
    if (!id || !link || !title || price == null) continue;
    const a = (n: string) => x.match(new RegExp(`<a\\s+name=["']${escRe(n)}["'][^>]*>([\\s\\S]*?)</a>`, 'i'))?.[1];
    const img = x.match(/<main\s[^>]*url=["']([^"']+)["']/i)?.[1];
    const stock = attrOf(open, 'stock');
    let available = feedAvailability(attrOf(open, 'avail'));
    if (stock != null && Number(stock) === 0) available = false;
    items.push({
      id, title, link, price, currency: 'PLN', available,
      image: img ? decodeXml(img) : undefined,
      gtin: (a('EAN') ?? a('Kod_producenta_EAN')) ? decodeXml((a('EAN') ?? a('Kod_producenta_EAN'))!) : undefined,
      brand: a('Producent') ? decodeXml(a('Producent')!) : undefined,
    });
  }
  return items;
}

/** Parser CSV (RFC 4180: cudzysłowy, "" w polu, nowe linie w polu). */
export function parseCsv(text: string, delimiter?: string): string[][] {
  const t = text.replace(/^﻿/, '');
  const d = delimiter ?? (() => {
    const head = t.slice(0, t.indexOf('\n') >>> 0);
    return [';', '\t', ',', '|'].map((c) => [c, head.split(c).length] as const).sort((a, b) => b[1] - a[1])[0][0];
  })();
  const rows: string[][] = [];
  let row: string[] = [], field = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) {
      if (c === '"' && t[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') q = false;
      else field += c;
    } else if (c === '"' && field === '') q = true;
    else if (c === d) { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && t[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.some((f) => f !== '')) rows.push(row);
      row = [];
    } else field += c;
  }
  row.push(field);
  if (row.some((f) => f !== '')) rows.push(row);
  return rows;
}

export function parseCsvFeed(text: string, src: FeedSource): FeedItem[] {
  if (!src.csv) throw new Error(`feed ${src.id}: format csv wymaga pola "csv" z mapowaniem kolumn`);
  const [head, ...rows] = parseCsv(text, src.csv.delimiter);
  if (!head) return [];
  const idx = (name?: string) => (name ? head.findIndex((h) => h.trim().toLowerCase() === name.toLowerCase()) : -1);
  const c = src.csv.columns;
  const col = Object.fromEntries(Object.entries(c).map(([k, v]) => [k, idx(v)])) as Record<keyof typeof c, number>;
  for (const k of ['id', 'title', 'link', 'price'] as const) {
    if (col[k] < 0) throw new Error(`feed ${src.id}: brak kolumny "${c[k]}" w nagłówku CSV`);
  }
  const items: FeedItem[] = [];
  for (const r of rows) {
    const v = (k: keyof typeof c) => (col[k] >= 0 ? r[col[k]]?.trim() : undefined) || undefined;
    const regular = priceWithCurrency(v('price'));
    const sale = priceWithCurrency(v('salePrice'));
    const best = sale && (!regular || sale.price < regular.price) ? sale : regular;
    const id = v('id'), title = v('title'), link = v('link');
    if (!id || !title || !link || !best) continue;
    items.push({
      id, title, link, price: best.price, currency: v('currency') ?? best.currency ?? 'PLN',
      available: feedAvailability(v('availability')), image: v('image'), gtin: v('gtin'), brand: v('brand'),
    });
  }
  return items;
}

export function parseFeed(text: string, src: FeedSource): FeedItem[] {
  switch (src.format) {
    case 'google': return parseGoogleFeed(text);
    case 'ceneo': return parseCeneoFeed(text);
    case 'csv': return parseCsvFeed(text, src);
    default: throw new Error(`feed ${src.id}: nieznany format "${(src as FeedSource).format}"`);
  }
}

const norm = (s: string) => s.toLocaleLowerCase('pl-PL');

export function filterItems(items: FeedItem[], src: FeedSource): FeedItem[] {
  const f = src.filter;
  if (!f) return items;
  const out = items.filter((it) => {
    const t = norm(it.title);
    if (f.ids && !f.ids.includes(it.id)) return false;
    if (f.brand && norm(it.brand ?? '') !== norm(f.brand) && !t.includes(norm(f.brand))) return false;
    if (f.titleIncludes && !f.titleIncludes.every((w) => t.includes(norm(w)))) return false;
    if (f.titleExcludes && f.titleExcludes.some((w) => t.includes(norm(w)))) return false;
    return true;
  });
  return f.maxItems ? out.slice(0, f.maxItems) : out;
}

export function slugify(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ł/g, 'l').replace(/Ł/g, 'L')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80) || 'produkt';
}

/** Klucz grupy: numer z nazwy (groupPattern) → EAN → brak. */
export function groupKey(it: FeedItem, src: FeedSource): string | undefined {
  if (src.groupPattern) {
    const m = it.title.match(new RegExp(src.groupPattern, 'i'));
    if (m) return slugify((src.groupPrefix ?? '') + (m[1] ?? m[0]));
  }
  return it.gtin ? `ean-${it.gtin.replace(/\D/g, '')}` : undefined;
}

/** Pozycja feedu → produkt monitora (id stabilne między uruchomieniami: feed + id pozycji). */
export function itemToProduct(it: FeedItem, src: FeedSource, targets: Record<string, number> = {}): Product {
  const group = groupKey(it, src);
  return {
    id: `${src.id}-${slugify(it.id)}`,
    name: it.title,
    url: it.link,
    group,
    category: src.category,
    affiliateUrl: src.affiliateUrl,
    targetPrice: group ? targets[group] : undefined,
    shop: src.shop,
    source: 'feed',
    image: it.image,
  };
}
