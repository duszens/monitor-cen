import type { Offer } from './types.ts';

/**
 * Wyciąga cenę ze strony produktu na podstawie danych strukturalnych (schema.org),
 * które sklepy publikują dla Google. Dzięki temu jeden kod działa w większości sklepów,
 * bez pisania osobnych „scraperów” pod każdy layout.
 * Kolejność: JSON-LD → microdata (itemprop) → meta (og/product:price).
 */
export function extractOffer(html: string): Offer | null {
  return fromJsonLd(html) ?? fromMicrodata(html) ?? fromMeta(html);
}

export function parsePrice(v: unknown): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v !== 'string') return null;
  let s = v.replace(/[^\d.,]/g, '');
  if (!s) return null;
  // „1.299,00” / „1 299,00” / „1299.00” / „1,299.00”
  const lastComma = s.lastIndexOf(','), lastDot = s.lastIndexOf('.');
  const dec = Math.max(lastComma, lastDot);
  if (dec >= 0 && s.length - dec - 1 <= 2) {
    s = s.slice(0, dec).replace(/[.,]/g, '') + '.' + s.slice(dec + 1);
  } else {
    s = s.replace(/[.,]/g, '');
  }
  const n = Number(s);
  return Number.isFinite(n) && n > 0 ? n : null;
}

const availability = (v: unknown): boolean | null => {
  if (typeof v !== 'string') return null;
  const s = v.replace(/[\s_-]+/g, ''); // „in stock”, „in_stock” → „instock”
  if (/InStock|LimitedAvailability|OnlineOnly|PreOrder/i.test(s)) return true;
  if (/OutOfStock|SoldOut|Discontinued/i.test(s)) return false;
  return null;
};

type Json = Record<string, unknown>;

/** Wszystkie obiekty w JSON-LD, także zagnieżdżone (@graph, BuyAction.object, WebPage.mainEntity…). */
function* walk(node: unknown, depth = 0): Generator<Json> {
  if (depth > 8) return;
  if (Array.isArray(node)) for (const n of node) yield* walk(n, depth + 1);
  else if (node && typeof node === 'object') {
    yield node as Json;
    for (const v of Object.values(node as Json)) if (v && typeof v === 'object') yield* walk(v, depth + 1);
  }
}

const isType = (o: Json, t: string) => {
  const ty = o['@type'];
  return ty === t || (Array.isArray(ty) && ty.includes(t));
};

function fromJsonLd(html: string): Offer | null {
  const re = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  for (const m of html.matchAll(re)) {
    let data: unknown;
    try { data = JSON.parse(m[1].trim()); } catch { continue; }
    for (const o of walk(data)) {
      if (!isType(o, 'Product')) continue;
      const offers = [o.offers].flat().filter(Boolean) as Json[];
      for (const off of offers) {
        const price = parsePrice(off.price ?? off.lowPrice ?? (off.priceSpecification as Json | undefined)?.price);
        if (price == null) continue;
        const image = Array.isArray(o.image) ? o.image[0] : o.image;
        return {
          price,
          currency: String(off.priceCurrency ?? 'PLN'),
          available: availability(off.availability),
          name: typeof o.name === 'string' ? o.name : undefined,
          image: typeof image === 'string' ? image : undefined,
          source: 'json-ld',
        };
      }
    }
  }
  return null;
}

const attr = (tag: string, name: string) =>
  tag.match(new RegExp(`\\b${name}\\s*=\\s*["']([^"']*)["']`, 'i'))?.[1];

function fromMicrodata(html: string): Offer | null {
  const tag = html.match(/<[^>]*itemprop=["']price["'][^>]*>/i)?.[0];
  if (!tag) return null;
  const after = html.slice(html.indexOf(tag) + tag.length, html.indexOf(tag) + tag.length + 100);
  const price = parsePrice(attr(tag, 'content') ?? after.replace(/<[\s\S]*/, ''));
  if (price == null) return null;
  const curTag = html.match(/<[^>]*itemprop=["']priceCurrency["'][^>]*>/i)?.[0];
  const avTag = html.match(/<[^>]*itemprop=["']availability["'][^>]*>/i)?.[0];
  return {
    price,
    currency: (curTag && attr(curTag, 'content')) || 'PLN',
    available: avTag ? availability(attr(avTag, 'href') ?? attr(avTag, 'content')) : null,
    source: 'microdata',
  };
}

function fromMeta(html: string): Offer | null {
  const meta = (prop: string) => {
    const tag = html.match(new RegExp(`<meta[^>]*(?:property|name)=["']${prop}["'][^>]*>`, 'i'))?.[0];
    return tag ? attr(tag, 'content') : undefined;
  };
  const price = parsePrice(meta('product:price:amount') ?? meta('og:price:amount'));
  if (price == null) return null;
  return {
    price,
    currency: meta('product:price:currency') ?? meta('og:price:currency') ?? 'PLN',
    available: availability(meta('product:availability') ?? meta('og:availability')),
    name: meta('og:title'),
    image: meta('og:image'),
    source: 'meta',
  };
}
