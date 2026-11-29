import { evaluate, strongest } from './alerts.ts';
import { history, lastPoint, saveAlert, saveError, savePrice, upsertProduct, type Db } from './db.ts';
import { extractOffer } from './extract.ts';
import { filterItems, itemToProduct, parseFeed } from './feed.ts';
import type { Alert, Offer, Product, ProductsFile } from './types.ts';

export interface Fetchers {
  /** Strona produktu (HTML) — z robots.txt i odstępami. */
  page: (url: string) => Promise<string>;
  /** Feed partnerski (XML/CSV) — adres http(s) albo plik. */
  feed: (url: string) => Promise<string>;
}

const errMsg = (e: unknown) => (e instanceof Error ? e.message : String(e));
/** Po tylu błędach połączenia z rzędu (fetch failed, timeout, 403/405/429/5xx) pomijamy resztę stron sklepu w przebiegu. */
export const HOST_GIVE_UP = 5;
const isNetworkError = (e: unknown) => /fetch failed|timeout|aborted|ECONN|ENOTFOUND|EAI_AGAIN|HTTP (403|405|429|5\d\d)/i.test(errMsg(e) + ' ' + String((e as { cause?: unknown })?.cause ?? ''));

/**
 * Jeden przebieg: feedy + strony produktów → zapis cen → alerty.
 * Alerty trafiają do bazy (sekcja „Ostatnie okazje” i RSS na stronie).
 * W grupie (ten sam produkt w kilku sklepach) alert dostaje tylko najtańsza dostępna oferta.
 */
export async function checkAll(db: Db, file: ProductsFile, get: Fetchers, at = () => new Date().toISOString()): Promise<Alert[]> {
  const found: { p: Product; offer: Offer }[] = [];
  // jeden znacznik czasu na przebieg: oferty z różnych sklepów to ten sam pomiar, a nie kolejne
  const runAt = at();

  for (const src of file.feeds ?? []) {
    try {
      const items = filterItems(parseFeed(await get.feed(src.url), src), src);
      for (const it of items) {
        const p = itemToProduct(it, src, file.targets);
        upsertProduct(db, p);
        found.push({ p, offer: { price: it.price, currency: it.currency, available: it.available, name: it.title, image: it.image, source: 'feed' } });
      }
      console.log(`feed ${src.id}: ${items.length} produktów`);
    } catch (e) {
      console.error(`feed ${src.id}: BŁĄD — ${errMsg(e)}`);
    }
  }

  // Strony produktów: każdy sklep ma własną kolejkę (odstęp między zapytaniami pilnuje politeGet),
  // a sklepy są sprawdzane równolegle — setki produktów mieszczą się w kilkunastu minutach.
  const host = (u: string) => { try { return new URL(u).host; } catch { return u; } };
  const queues = new Map<string, { i: number; p: Product }[]>();
  file.products.forEach((p0, i) => {
    const p = { ...p0, targetPrice: p0.targetPrice ?? (p0.group ? file.targets?.[p0.group] : undefined) };
    queues.set(host(p.url), [...(queues.get(host(p.url)) ?? []), { i, p }]);
  });
  const pages: { i: number; p: Product; offer: Offer }[] = [];
  await Promise.all([...queues.values()].map(async (queue) => {
    let netFails = 0;
    for (const { i, p } of queue) {
      // sklep nie odpowiada kilka razy z rzędu (blokada, awaria) → nie męczymy go dalej w tym przebiegu
      if (netFails >= HOST_GIVE_UP) { saveError(db, p.id, 'pominięto: sklep nie odpowiada w tym przebiegu'); continue; }
      try {
        const offer = extractOffer(await get.page(p.url), p.url);
        if (!offer) throw new Error('nie znaleziono ceny (brak danych schema.org na stronie)');
        // oferta zewnętrznego sprzedawcy (np. marketplace MediaMarkt) — ceny bywają zawyżone, nie porównujemy jej
        if (offer.marketplace) throw new Error('oferta zewnętrznego sprzedawcy (marketplace) — pominięta');
        pages.push({ i, p, offer });
        netFails = 0;
      } catch (e) {
        if (isNetworkError(e)) netFails++;
        if (netFails === HOST_GIVE_UP) console.error(`${host(p.url)}: ${HOST_GIVE_UP} błędów połączenia z rzędu — pomijam resztę stron tego sklepu w tym przebiegu`);
        saveError(db, p.id, errMsg(e));
        console.error(`${p.id}: BŁĄD — ${errMsg(e)}`);
      }
    }
  }));
  for (const { p, offer } of pages.sort((a, b) => a.i - b.i)) found.push({ p, offer });

  // 1) zapis wszystkich cen, 2) alerty — dopiero wtedy wiadomo, która oferta w grupie jest najtańsza
  const candidates: Alert[] = [];
  for (const { p, offer } of found) {
    const prev = history(db, p.id);
    const point = { at: runAt, price: offer.price, available: offer.available };
    savePrice(db, p.id, offer, point.at);
    console.log(`${p.id}: ${offer.price} ${offer.currency}${offer.available === false ? ' (brak)' : ''} [${offer.source}]${offer.lowest30 ? ` omnibus ${offer.lowest30}` : ''}${offer.strike ? ` było ${offer.strike}` : ''}`);
    const a = strongest(evaluate(p, prev, point, file.rules));
    if (a) candidates.push(a);
  }

  const byGroup = new Map<string, Product[]>();
  for (const { p } of found) if (p.group) byGroup.set(p.group, [...(byGroup.get(p.group) ?? []), p]);
  const sent: Alert[] = [];
  const groupsAlerted = new Set<string>();
  for (const a of candidates) {
    const g = a.product.group;
    if (g) {
      const cheapest = (byGroup.get(g) ?? [])
        .map((p) => ({ p, last: lastPoint(db, p.id) }))
        .filter((x) => x.last && x.last.available !== false)
        .sort((x, y) => x.last!.price - y.last!.price)[0];
      if (groupsAlerted.has(g) || (cheapest && cheapest.p.id !== a.product.id && cheapest.last!.price < a.price)) continue;
      groupsAlerted.add(g);
    }
    saveAlert(db, a, runAt);
    console.log(`  [ALERT] ${a.message}`);
    sent.push(a);
  }
  return sent;
}
