import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { affiliateLink } from './alerts.ts';
import { APP_JS, STYLE_CSS, SW_JS } from './assets.ts';
import { catClass, catIcon, LOGO_SVG } from './brand.ts';
import { getMeta, history, recentAlerts, storedProducts, type Db, type StoredAlert } from './db.ts';
import { slugify } from './feed.ts';
import type { PricePoint, Product, ProductsFile } from './types.ts';

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const zl = (n: number) => n.toLocaleString('pl-PL', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' zł';
const DAY = 86_400_000;
/** Oferta bez nowego pomiaru od tylu dni nie liczy się do „najlepszej ceny” (zniknęła z feedu / sklep przestał odpowiadać). */
const STALE_DAYS = 7;

export interface Offer { product: Product; title: string; image: string | null; shop: string; hist: PricePoint[]; now: PricePoint; stale: boolean }
export interface Item {
  key: string; slug: string; title: string; image: string | null; category?: string;
  offers: Offer[]; best: Offer; min: number; max: number; allPoints: PricePoint[];
  /** Najlepsza dostępna cena w czasie (podstawa obniżek i ocen — nie mieszamy różnic między sklepami ze spadkami ceny). */
  timeline: PricePoint[];
}
export interface SiteOpts {
  title: string; url?: string; now?: Date;
  /** Adresy bez „.html” (Cloudflare Pages sam je obsługuje i przekierowuje z .html) — linki i canonical bez przekierowań. */
  cleanUrls?: boolean;
  /** Baner „dane przykładowe” (publiczne demo). */
  demo?: boolean;
}

/** Końcówka adresów podstron dla bieżącego buildSite (ustawiana na jego początku). */
let ext = '.html';
/** Czy jakikolwiek link prowadzi przez program partnerski (wtedy stopka informuje o reklamie). */
let hasAffiliate = false;
const productHref = (root: string, slug: string) => `${root}p/${slug}${ext}`;
const homeHref = (root: string) => (ext ? `${root}index.html` : root || './');

/** Skróty i oznaczenia, które zostają wersalikami. */
const KEEP_CAPS = new Set(['LEGO', 'ANC', 'TWS', 'OLED', 'QLED', 'LED', 'USB', 'HDR', 'UHD', 'SSD', 'HDD', 'AMD', 'NFC', 'GPS', 'LTE', 'RTX', 'DDR', 'DDR4', 'DDR5', 'WIFI', 'TV', 'PC', 'PS5', 'XSX', 'AI', 'EU', 'PL', 'MAX', 'XL', 'BT', 'NS2', 'HD', 'FHD', 'QHD', 'IPS', 'RGB', 'CPU', 'GPU', 'TB', 'GB', 'UK', 'USA', 'NASA', 'SLS', 'AMG', 'F1', 'GT', 'RS', 'BMW', 'NBA', 'NFL', 'BBC', 'JBL', 'LG', 'HP', 'TCL', 'DJI', 'AKG', 'MSI', 'XD']);
/** „Słuchawki SONY WH-1000XM5” → „Słuchawki Sony WH-1000XM5”: wersaliki ze sklepów tylko tam, gdzie to skrót albo kod. */
export function niceName(name: string): string {
  return name.replace(/[A-ZĄĆĘŁŃÓŚŹŻ][A-ZĄĆĘŁŃÓŚŹŻ'’.]{2,}/gu, (w, off: number, all: string) => {
    const after = all.slice(off + w.length, off + w.length + 2);
    if (KEEP_CAPS.has(w.replace(/[.'’]/g, '')) || /\d/.test(all.slice(off - 1, off) + after[0]) || (w.length <= 4 && /^\s\d/.test(after))) return w;
    return w[0] + w.slice(1).toLocaleLowerCase('pl-PL');
  });
}

const shopOf = (p: Product) => p.shop ?? (() => { try { return new URL(p.url).host.replace(/^www\./, ''); } catch { return 'sklep'; } })();

/** Produkty z pliku + z feedów (baza), pogrupowane: jeden produkt = jedna podstrona. */
export function collectItems(db: Db, file: ProductsFile): Item[] {
  const products = new Map<string, Product>();
  for (const p of storedProducts(db, 'feed')) products.set(p.id, p);
  for (const p of file.products) products.set(p.id, { ...products.get(p.id), ...p });

  const offers: Offer[] = [];
  for (const p of products.values()) {
    const hist = history(db, p.id);
    const now = hist.at(-1);
    if (!now) continue;
    const meta = getMeta(db, p.id);
    offers.push({ product: p, title: niceName(p.name || meta?.title || p.id), image: p.image ?? null, shop: shopOf(p), hist, now, stale: false });
  }
  const newest = Math.max(0, ...offers.map((o) => Date.parse(o.now.at)));
  for (const o of offers) o.stale = newest - Date.parse(o.now.at) > STALE_DAYS * DAY;

  const groups = new Map<string, Offer[]>();
  for (const o of offers) {
    const k = o.product.group ?? o.product.id;
    groups.set(k, [...(groups.get(k) ?? []), o]);
  }
  const items: Item[] = [];
  const used = new Set<string>();
  for (const [key, list] of [...groups].sort(([a], [b]) => a.localeCompare(b))) {
    const live = list.filter((o) => !o.stale);
    const pool = live.length ? live : list;
    const avail = pool.filter((o) => o.now.available !== false);
    const best = [...(avail.length ? avail : pool)].sort((a, b) => a.now.price - b.now.price)[0];
    const allPoints = list.flatMap((o) => o.hist);
    const ps = allPoints.map((p) => p.price);
    let slug = slugify(key);
    while (used.has(slug)) slug += '-2';
    used.add(slug);
    items.push({
      key, slug, title: best.title, image: list.find((o) => o.image)?.image ?? null,
      category: list.find((o) => o.product.category)?.product.category,
      offers: [...list].sort((a, b) => Number(a.stale) - Number(b.stale) || Number(a.now.available === false) - Number(b.now.available === false) || a.now.price - b.now.price),
      best, min: Math.min(...ps), max: Math.max(...ps), allPoints, timeline: [],
    });
    items.at(-1)!.timeline = bestTimeline(items.at(-1)!.offers);
  }
  // kolejność: kategoria, nazwa (okazje mają własną listę, sortowaną indeksem)
  return items.sort((a, b) => (a.category ?? '').localeCompare(b.category ?? '') || a.title.localeCompare(b.title));
}

export type DealKind = 'history' | 'omnibus' | 'shops';
export interface DealReason { kind: DealKind; pct: number; ref: number; label: string }
export interface Deal {
  /** Najmocniejszy powód (największa obniżka) — jego cena odniesienia jest pokazywana jako przekreślona. */
  kind: DealKind; ref: number; refLabel: string; pct: number;
  /** Oszczędność w zł względem odniesienia głównego powodu. */
  save: number; score: number; since: string; lowest90: boolean; cheaperThan: number;
  reasons: DealReason[];
  /** Perełka: oszczędność ≥ 25% potwierdzona historią, Omnibusem sklepu albo innymi sklepami. */
  gem: boolean;
}
export const GEM_PCT = 25;
/** …i co najmniej tyle złotych oszczędności — 25% z 30 zł to jeszcze nie perełka. */
export const GEM_MIN_SAVE = 40;

/** Najlepsza (najniższa dostępna) cena produktu w czasie — każdy pomiar dowolnego sklepu to punkt osi. */
export function bestTimeline(offers: Offer[]): PricePoint[] {
  const live = offers.filter((o) => !o.stale);
  const times = [...new Set(live.flatMap((o) => o.hist.map((p) => p.at)))].sort();
  const idx = live.map(() => -1);
  const out: PricePoint[] = [];
  for (const t of times) {
    let best: number | null = null;
    live.forEach((o, i) => {
      while (idx[i] + 1 < o.hist.length && o.hist[idx[i] + 1].at <= t) idx[i]++;
      const p = o.hist[idx[i]];
      if (p && p.available !== false && (best == null || p.price < best)) best = p.price;
    });
    if (best != null) out.push({ at: t, price: best, available: true });
  }
  return out;
}

const median = (xs: number[]) => { const a = [...xs].sort((x, y) => x - y), m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };

/**
 * Okazja = najtańsza dostępna oferta produktu ma co najmniej jeden uczciwy powód:
 *  - history: cena niższa niż „zwykle” (mediana najlepszej ceny z 30 dni przed obecną serią), ≥ 3%;
 *  - omnibus: cena niższa niż najniższa cena z 30 dni przed obniżką podana przez sam sklep, ≥ 3%;
 *  - shops: cena niższa niż w następnym najtańszym sklepie z tym samym produktem, ≥ 8%.
 * Indeks 0–100: 3 pkt za 1% głównej obniżki, +20 za najniższą cenę od 90 dni, +8 za każdy dodatkowy powód.
 */
export function dealOf(it: Item, nowMs: number, minHistory = 4): Deal | null {
  const best = it.best, now = best.now;
  if (now.available === false || best.stale) return null;
  const cur = now.price;
  const reasons: DealReason[] = [];
  const tl = bestTimeline(it.offers);
  let since = now.at;
  if (tl.length) {
    let k = tl.length - 1;
    while (k > 0 && tl[k - 1].price === tl.at(-1)!.price) k--;
    since = tl[k].at;
    const before = tl.slice(0, k).filter((p) => Date.parse(p.at) >= nowMs - 30 * DAY);
    if (before.length >= minHistory - 1) {
      const ref = median(before.map((p) => p.price));
      const pct = (ref - cur) / ref * 100;
      if (pct >= 3) reasons.push({ kind: 'history', pct, ref, label: 'zwykle' });
    }
  }
  // Omnibus tylko od samego sklepu — zewnętrzni sprzedawcy (marketplace) podają niewiarygodne wartości
  // (np. telewizor 43" z „najniższą ceną z 30 dni” 6 496 zł)
  if (now.lowest30 && now.lowest30 > cur && !now.seller) {
    const pct = (now.lowest30 - cur) / now.lowest30 * 100;
    if (pct >= 3) reasons.push({ kind: 'omnibus', pct, ref: now.lowest30, label: `najniższa z 30 dni wg ${best.shop}` });
  }
  // odniesieniem „taniej niż gdzie indziej” jest tylko oferta samego sklepu (zewnętrzny sprzedawca bywa zawyżony)
  const others = it.offers.filter((o) => o !== best && !o.stale && o.now.available !== false && o.now.price > cur && !o.now.seller);
  if (others.length) {
    const next = others.reduce((a, b) => (b.now.price < a.now.price ? b : a));
    const pct = (next.now.price - cur) / next.now.price * 100;
    if (pct >= 8) reasons.push({ kind: 'shops', pct, ref: next.now.price, label: `w ${next.shop}` });
  }
  if (!reasons.length) return null;
  reasons.sort((a, b) => b.pct - a.pct);
  const main = reasons[0];
  const last90 = tl.filter((p) => Date.parse(p.at) >= nowMs - 90 * DAY);
  const lowest90 = last90.length >= minHistory && cur <= Math.min(...last90.map((p) => p.price));
  const score = Math.min(100, Math.round(main.pct * 3 + (lowest90 ? 20 : 0) + (reasons.length - 1) * 8));
  return { kind: main.kind, ref: main.ref, refLabel: main.label, pct: main.pct, save: main.ref - cur, score, since, lowest90, cheaperThan: others.length, reasons, gem: main.pct >= GEM_PCT && main.ref - cur >= GEM_MIN_SAVE };
}

/** Najniższa cena w oknie dni (wszystkie sklepy). */
function minSince(points: PricePoint[], days: number, now: number): number | null {
  const ps = points.filter((p) => Date.parse(p.at) >= now - days * DAY).map((p) => p.price);
  return ps.length ? Math.min(...ps) : null;
}

/** Ocena ceny słowami — to, czego szuka „łowca okazji”. */
export function verdict(item: Item): { text: string; cls: 'good' | 'bad' | '' } {
  const price = item.best.now.price, tl = item.timeline;
  if (tl.length < 4) return { text: 'Za mało pomiarów, żeby ocenić cenę — śledzimy ją od niedawna.', cls: '' };
  const low = Math.min(...tl.map((p) => p.price));
  if (price <= low) return { text: 'Najniższa cena w historii pomiarów.', cls: 'good' };
  if (price <= low * 1.05) return { text: `Blisko najniższej ceny (+${zl(price - low)}).`, cls: 'good' };
  const avg = tl.reduce((s, p) => s + p.price, 0) / tl.length;
  if (price > avg * 1.03) return { text: `Drożej niż zwykle — warto poczekać (średnio ${zl(avg)}).`, cls: 'bad' };
  return { text: 'Typowa cena dla tego produktu.', cls: '' };
}

function sparkline(points: PricePoint[]): string {
  if (points.length < 2) return '';
  const w = 120, h = 32, ps = points.map((p) => p.price);
  const min = Math.min(...ps), max = Math.max(...ps), span = max - min || 1;
  const d = ps.map((p, i) => `${((i / (ps.length - 1)) * w).toFixed(1)},${(h - 2 - ((p - min) / span) * (h - 4)).toFixed(1)}`).join(' ');
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true"><polyline points="${d}" fill="none" stroke="currentColor" stroke-width="2"/></svg>`;
}

const niceStep = (span: number) => {
  const raw = span / 4, mag = 10 ** Math.floor(Math.log10(raw || 1));
  return [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? mag * 10;
};
const shortDate = (t: number) => new Date(t).toLocaleDateString('pl-PL', { day: 'numeric', month: 'short', timeZone: 'Europe/Warsaw' });
const dayHour = (t: number) => new Date(t).toLocaleString('pl-PL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Warsaw' });

/** Wykres historii ceny: linia schodkowa na sklep (cena obowiązuje do następnego pomiaru). */
export function priceChart(offers: Offer[], refLine?: { value: number; label: string }): string {
  const series = offers.filter((o) => o.hist.length).slice(0, 5);
  const all = series.flatMap((o) => o.hist);
  if (all.length < 2) return '<p class="note">Wykres pojawi się po kolejnych pomiarach.</p>';
  const W = 720, H = 260, L = 86, R = 12, T = 12, B = 28;
  const t0 = Math.min(...all.map((p) => Date.parse(p.at))), t1 = Math.max(...all.map((p) => Date.parse(p.at)));
  const vals = all.map((p) => p.price).concat(refLine ? [refLine.value] : []);
  const lo = Math.min(...vals), hi = Math.max(...vals);
  const step = niceStep(hi - lo || hi * 0.1);
  const yMin = Math.floor((lo - step * 0.3) / step) * step, yMax = Math.ceil((hi + step * 0.3) / step) * step;
  const x = (t: number) => L + ((t - t0) / (t1 - t0 || 1)) * (W - L - R);
  const y = (v: number) => T + (1 - (v - yMin) / (yMax - yMin || 1)) * (H - T - B);

  const grid: string[] = [];
  for (let v = yMin; v <= yMax + 1e-9; v += step) {
    grid.push(`<line x1="${L}" x2="${W - R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}"/><text x="${L - 8}" y="${(y(v) + 4).toFixed(1)}" text-anchor="end">${Math.round(v).toLocaleString('pl-PL')}</text>`);
  }
  const ticks = t1 > t0 ? [t0, t0 + (t1 - t0) / 2, t1] : [t0];
  const xl = ticks.map((t, i) => `<text x="${x(t).toFixed(1)}" y="${H - 8}" text-anchor="${['start', 'middle', 'end'][ticks.length === 1 ? 1 : i]}">${(t1 - t0 < 2 * DAY ? dayHour : shortDate)(t)}</text>`).join('');

  const lines = series.map((o, i) => {
    const pts: string[] = [];
    o.hist.forEach((p, j) => {
      const px = x(Date.parse(p.at)), py = y(p.price);
      if (j > 0) pts.push(`${px.toFixed(1)},${y(o.hist[j - 1].price).toFixed(1)}`);
      pts.push(`${px.toFixed(1)},${py.toFixed(1)}`);
    });
    const dots = o.hist.map((p) => `<circle cx="${x(Date.parse(p.at)).toFixed(1)}" cy="${y(p.price).toFixed(1)}" r="${p.available === false ? 4 : 3}" fill="${p.available === false ? 'var(--card)' : `var(--s${i + 1})`}" stroke="var(--s${i + 1})" stroke-width="2"><title>${esc(o.shop)}: ${zl(p.price)}, ${shortDate(Date.parse(p.at))}${p.available === false ? ' — niedostępny' : ''}</title></circle>`).join('');
    return `<polyline points="${pts.join(' ')}" fill="none" stroke="var(--s${i + 1})" stroke-width="2.5" stroke-linejoin="round"/>${dots}`;
  }).join('');
  const legend = series.map((o, i) => `<li><i style="background:var(--s${i + 1})"></i>${esc(o.shop)}</li>`).join('');
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Historia ceny od ${shortDate(t0)} do ${shortDate(t1)}: od ${zl(lo)} do ${zl(hi)}">
<g class="grid">${grid.join('')}</g>${xl}${refLine ? `<line x1="${L}" x2="${W - R}" y1="${y(refLine.value).toFixed(1)}" y2="${y(refLine.value).toFixed(1)}" stroke="var(--warn)" stroke-width="1.5" stroke-dasharray="6 5"/><text class="reflbl" x="${W - R}" y="${(y(refLine.value) - 6).toFixed(1)}" text-anchor="end">${esc(refLine.label)}</text>` : ''}${lines}</svg>
<ul class="legend">${legend}${refLine ? '<li><i style="background:var(--warn)"></i>najniższa z 30 dni wg sklepu</li>' : ''}<li>pusta kropka = niedostępny</li></ul>`;
}

const STAR_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="m12 3.6 2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/></svg>';
const SEARCH_SVG = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>';
const BELL_SVG = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2.2 2.2 0 0 0 4 0"/></svg>';

/** Kategorie w nagłówku (ustawiane na początku buildSite) i liczba okazji w każdej. */
let navCats: string[] = [];
let navDeals = new Map<string, number>();
const catHrefFor = (root: string, c?: string) => (c ? `${root}k/${slugify(c)}${ext}` : homeHref(root));
const shopHref = (root: string, shop: string) => `${root}s/${slugify(shop)}${ext}`;
let shopPages = new Set<string>();
const shopLink = (root: string, shop: string) => (shopPages.has(shop) ? `<a href="${shopHref(root, shop)}">${esc(shop)}</a>` : esc(shop));

function layout(opts: SiteOpts, root: string, page0: { title: string; description: string; path: string; body: string; head?: string; cat?: string; viewed?: { slug: string; name: string; cat: string } }): string {
  // pasek notowań (jeśli strona go ma) idzie pod nagłówek, na pełną szerokość
  const tm = page0.body.match(/^<!--ticker:([^>]*)-->\n?/);
  const page = { ...page0, body: tm ? page0.body.slice(tm[0].length) : page0.body };
  const ticker = tm ? decodeURIComponent(tm[1]) : '';
  const canonical = opts.url ? `${opts.url}/${page.path === 'index.html' ? '' : page.path.replace(/\.html$/, ext)}` : '';
  const nav = `<nav class="tabs" aria-label="Kategorie"><a class="all" href="${homeHref(root)}"${page.path === 'index.html' ? ' aria-current="page"' : ''}>Wszystko</a>${navCats.map((c) =>
    `<a href="${catHrefFor(root, c)}"${c === page.cat ? ' aria-current="page"' : ''}>${catIcon(c, 'sm')}${esc(c)}${navDeals.get(c) ? `<span class="tabn" title="okazje">${navDeals.get(c)}</span>` : ''}</a>`).join('')}</nav>`;
  return `<!doctype html>
<html lang="pl"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#0f1724"><meta name="color-scheme" content="dark">
<title>${esc(page.title)}</title>
<meta name="description" content="${esc(page.description)}">
${canonical ? `<link rel="canonical" href="${esc(canonical)}"><meta property="og:url" content="${esc(canonical)}">` : ''}
<meta property="og:type" content="website"><meta property="og:site_name" content="${esc(opts.title)}">
<meta property="og:title" content="${esc(page.title)}"><meta property="og:description" content="${esc(page.description)}">
${opts.url ? `<meta property="og:image" content="${esc(opts.url)}/icon-512.png">` : ''}
<link rel="icon" href="${root}favicon.svg" type="image/svg+xml"><link rel="icon" href="${root}favicon-32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="${root}apple-touch-icon.png">
<link rel="manifest" href="${root}manifest.webmanifest">
<link rel="preload" href="${root}assets/fonts/onest-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="${root}assets/fonts/bricolage-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${root}assets/style.css">
<link rel="alternate" type="application/rss+xml" title="${esc(opts.title)}: zmiany cen" href="${root}okazje.xml">
${page.head ?? ''}
</head>
<body data-root="${root}" data-ext="${ext}"${page.viewed ? ` data-viewed="${esc(JSON.stringify(page.viewed))}"` : ''}>
<header class="top"><div class="wrap bar">
  <a class="brand" href="${homeHref(root)}">${LOGO_SVG(28)}<span>${esc(opts.title)}</span></a>
  ${nav}
  <button class="bell" id="bell" type="button" aria-expanded="false" aria-controls="panel">${BELL_SVG}<span class="lbl">Obserwowane</span><b></b></button>
</div></header>
<section class="panel" id="panel" hidden aria-label="Obserwowane produkty"><h2>Obserwowane</h2><ul></ul>
<p class="note" style="margin-top:10px">Lista jest zapisana tylko w tej przeglądarce. Powiadomienie zobaczysz przy następnej wizycie na stronie.</p></section>
<div class="toast" id="toast" role="status" hidden><span></span><div><button type="button" data-open>Pokaż</button> <button type="button" data-close aria-label="Zamknij powiadomienie">✕</button></div></div>
${ticker}
<main class="wrap">
${opts.demo ? '<p class="demo" role="note"><b>Wersja demonstracyjna.</b> Sklepy i ceny są symulowane (przykładowe dane), a nie prawdziwe oferty.</p>' : ''}
${page.body}
</main>
<footer><div class="wrap">
  <a class="brand" href="${homeHref(root)}">${LOGO_SVG(22)}<span>${esc(opts.title)}</span></a>
  <nav class="fnav" aria-label="Stopka"><a href="${root}jak-liczymy${ext || '.html'}">Jak liczymy okazje</a>${[...shopPages].map((sh) => `<a href="${shopHref(root, sh)}">${esc(sh)}</a>`).join('')}<a href="${root}okazje.xml">RSS</a></nav>
  <p>Ceny sprawdzamy automatycznie na stronach sklepów i w feedach partnerskich. Obowiązuje cena w sklepie. ${hasAffiliate ? 'Część linków „Do sklepu” to linki partnerskie (reklama): kupując przez nie, wspierasz stronę bez dodatkowych kosztów.' : 'Nie jesteśmy powiązani ze sklepami.'} Zmiany cen możesz śledzić w <a href="${root}okazje.xml">kanale RSS</a>.</p>
</div></footer>
<script src="${root}assets/app.js" defer></script>
</body></html>`;
}

const starBtn = (it: Item) =>
  `<button class="star" type="button" data-watch="${esc(it.slug)}" data-name="${esc(it.title)}" data-price="${it.best.now.price}" aria-pressed="false" aria-label="Obserwuj: ${esc(it.title)}">${STAR_SVG}</button>`;
const watchBtn = (it: Item) =>
  `<button class="btn ghost" type="button" data-watch="${esc(it.slug)}" data-name="${esc(it.title)}" data-price="${it.best.now.price}" aria-pressed="false">Obserwuj</button>`;

/** Wiersz tablicy cen: ikona kategorii, nazwa, sklepy, historia, cena, obserwuj. */
function productRow(it: Item, root: string): string {
  const now = it.best.now;
  const tl = it.timeline, tlMax = Math.max(...tl.map((p) => p.price), now.price);
  const off = tl.length >= 2 && tlMax > now.price ? Math.round((1 - now.price / tlMax) * 100) : 0;
  const isLowest = tl.length >= 4 && now.price <= Math.min(...tl.map((p) => p.price));
  const live = it.offers.filter((o) => !o.stale && o.now.available !== false).map((o) => o.now.price);
  const shops = it.offers.filter((o) => !o.stale).length;
  const sub = [
    shops > 1 ? `<span>${shops} ${shops < 5 ? 'sklepy' : 'sklepów'}${live.length > 1 ? `, do ${zl(Math.max(...live))}` : ''}</span>` : '',
    `<span>najtaniej: ${esc(it.best.shop)}${now.seller ? ` (sprzedawca: ${esc(now.seller)})` : ''}</span>`,
    off >= 5 ? `<span class="badge">−${off}%</span>` : '',
    isLowest ? '<span class="badge low">najniższa</span>' : '',
  ].join('');
  return `<li class="row${now.available === false ? ' na' : ''}" data-name="${esc(it.title.toLowerCase())}" data-price="${now.price}" data-shops="${shops}">
  ${catIcon(it.category, 'md')}
  <div><h3><a href="${productHref(root, it.slug)}">${esc(it.title)}</a></h3><div class="sub">${sub}</div></div>
  ${sparkline(tl) || '<span class="spark" aria-hidden="true"></span>'}
  <p class="pr">${zl(now.price)}${now.available === false ? '<small>niedostępny</small>' : shops > 1 ? '<small>najniższa z ofert</small>' : ''}</p>
  ${starBtn(it)}
</li>`;
}

const sortSelect = () => `<label class="fsel">Sortuj<select data-sortrows><option value="">domyślnie</option><option value="price">najtańsze</option><option value="-price">najdroższe</option><option value="name">nazwa A–Z</option><option value="-shops">najwięcej sklepów</option></select></label>`;
const scoreLabel = (n: number) => (n >= 75 ? 'Świetna okazja' : n >= 50 ? 'Dobra okazja' : 'Okazja');
const scoreClass = (n: number) => (n >= 75 ? 's-top' : n >= 50 ? 's-good' : 's-ok');
/** Wskaźnik indeksu: liczba + pasek + opis słowny. */
const scoreBadge = (n: number) =>
  `<span class="score ${scoreClass(n)}" title="Indeks okazji ${n}/100, liczony z historii cen"><b>${n}</b><i style="--v:${n}%"></i><span>${scoreLabel(n)}</span></span>`;

const KIND_LABEL: Record<DealKind, string> = { history: 'Spadek ceny', omnibus: 'Promocja w sklepie', shops: 'Taniej niż gdzie indziej' };
const KIND_HINT: Record<DealKind, string> = {
  history: 'Cena niższa niż typowa z ostatnich 30 dni (nasze pomiary).',
  omnibus: 'Cena niższa niż najniższa cena z 30 dni przed obniżką, którą podaje sam sklep (dyrektywa Omnibus).',
  shops: 'Ten sam produkt w innym sklepie kosztuje więcej.',
};
const zl0 = (n: number) => Math.round(n).toLocaleString('pl-PL') + ' zł';
/** Odniesienie: przekreślone tylko, gdy to wcześniejsza cena tego produktu (historia, Omnibus); inny sklep = porównanie. */
const refHtml = (d: Deal) => d.kind === 'shops'
  ? `<span class="ref">${esc(d.refLabel)}: ${zl(d.ref)}</span>`
  : `<span class="ref">${esc(d.refLabel)}: <s>${zl(d.ref)}</s></span>`;
const reasonChips = (d: Deal) => d.reasons.map((r) => `<span class="chip k-${r.kind}" title="${esc(KIND_HINT[r.kind])}">${KIND_LABEL[r.kind]} −${Math.round(r.pct)}%</span>`).join('');
const dealData = (it: Item, d: Deal) =>
  `data-score="${d.score}" data-since="${esc(d.since)}" data-pct="${d.pct.toFixed(1)}" data-save="${Math.round(d.save)}" data-price="${it.best.now.price}" data-kinds="${d.reasons.map((r) => r.kind).join(' ')}" data-cat="${esc(slugify(it.category ?? 'inne'))}"`;

/** Duża karta perełki: oszczędność jest bohaterem. */
function gemCard(it: Item, d: Deal, root: string, lead = false): string {
  return `<article class="gem ${catClass(it.category)}${lead ? ' lead' : ''}" ${dealData(it, d)}>
  <div class="gem-top">${catIcon(it.category, lead ? 'lg' : 'md')}<div class="gem-pct"><b>−${Math.round(d.pct)}%</b><span>oszczędzasz ${zl0(d.save)}</span></div></div>
  <h3><a href="${productHref(root, it.slug)}">${esc(it.title)}</a></h3>
  <p class="gem-price"><b>${zl(it.best.now.price)}</b>${refHtml(d)}</p>
  <p class="chips">${reasonChips(d)}</p>
  <div class="gem-cta"><a class="btn" href="${esc(affiliateLink(it.best.product))}" rel="sponsored noopener" target="_blank">Zobacz w ${esc(it.best.shop)}</a>${starBtn(it)}</div>
</article>`;
}

/** Wiersz okazji na liście (filtrowanej i sortowanej w przeglądarce). */
function dealCard(it: Item, d: Deal, root: string): string {
  return `<li class="deal ${catClass(it.category)}${d.gem ? ' is-gem' : ''}" ${dealData(it, d)}>
  ${catIcon(it.category, 'md')}
  <div>
    <p class="drow">${scoreBadge(d.score)}<time data-rel datetime="${esc(d.since)}">${fmtTime(d.since)}</time>${d.gem ? '<span class="gemtag">Perełka</span>' : ''}</p>
    <h3><a href="${productHref(root, it.slug)}">${esc(it.title)}</a></h3>
    <p class="chips">${reasonChips(d)}</p>
  </div>
  <div class="dside">
    <p class="dprice"><span class="badge">−${Math.round(d.pct)}%</span><b>${zl(it.best.now.price)}</b></p>
    <p class="meta">${refHtml(d)}</p>
    <div class="cta"><a class="btn sm" href="${esc(affiliateLink(it.best.product))}" rel="sponsored noopener" target="_blank">${esc(it.best.shop)}</a>${starBtn(it)}</div>
  </div>
</li>`;
}

const fmtTime = (iso: string) => new Date(iso).toLocaleString('pl-PL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Warsaw' });

function alertList(alerts: StoredAlert[], slugOf: Map<string, string>, root: string): string {
  if (!alerts.length) return '<p class="note">Tu pojawią się spadki cen, najniższe ceny i powroty do sprzedaży, gdy tylko je wykryjemy.</p>';
  return `<ul class="feed">${alerts.map((a) => {
    const slug = slugOf.get(a.product_id);
    const msg = esc(a.message.replace(/^\S+\s/u, ''));
    return `<li><time datetime="${esc(a.at)}">${fmtTime(a.at)}</time>${slug ? `<a href="${productHref(root, slug)}">${msg}</a>` : msg}</li>`;
  }).join('')}</ul>`;
}

function productPage(it: Item, opts: SiteOpts, alerts: StoredAlert[], slugOf: Map<string, string>, nowMs: number, similar = ''): string {
  const root = '../', now = it.best.now, v = verdict(it);
  const min30 = minSince(it.allPoints, 30, nowMs), min90 = minSince(it.allPoints, 90, nowMs);
  const first = it.allPoints.reduce((m, p) => (p.at < m ? p.at : m), now.at);
  const live = it.offers.filter((o) => !o.stale);
  const rows = it.offers.map((o) => `<tr>
    <td>${shopLink('../', o.shop)}${o.now.seller ? `<br><small class="seller">sprzedawca: ${esc(o.now.seller)}</small>` : ''}${o === it.best ? ' <span class="badge low">najtaniej</span>' : ''}</td>
    <td class="num">${zl(o.now.price)}</td>
    <td>${o.stale ? 'brak danych' : o.now.available === false ? 'niedostępny' : o.now.available ? 'dostępny' : '—'}</td>
    <td>${o.now.lowest30 ? zl(o.now.lowest30) : '–'}</td>
    <td><a href="${esc(affiliateLink(o.product))}" rel="sponsored noopener" target="_blank">Do sklepu</a></td></tr>`).join('');
  const prices = live.map((o) => o.now.price);
  const jsonLd = {
    '@context': 'https://schema.org', '@type': 'Product', name: it.title,
    ...(it.image ? { image: it.image } : {}),
    offers: { '@type': 'AggregateOffer', priceCurrency: 'PLN', lowPrice: Math.min(...(prices.length ? prices : [now.price])), highPrice: Math.max(...(prices.length ? prices : [now.price])), offerCount: live.length || 1,
      offers: live.map((o) => ({ '@type': 'Offer', price: o.now.price, priceCurrency: 'PLN', availability: `https://schema.org/${o.now.available === false ? 'OutOfStock' : 'InStock'}`, url: affiliateLink(o.product), seller: { '@type': 'Organization', name: o.shop } })) },
  };
  const crumbsLd = opts.url ? { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Wszystko', item: `${opts.url}/` },
    ...(it.category ? [{ '@type': 'ListItem', position: 2, name: it.category, item: `${opts.url}/k/${slugify(it.category)}${ext}` }] : []),
    { '@type': 'ListItem', position: it.category ? 3 : 2, name: it.title },
  ] } : null;
  // porównanie sklepów jako paski (najtańszy = pełna zieleń, reszta: ile drożej)
  const liveSorted = [...live].filter((o) => o.now.available !== false).sort((a, b) => a.now.price - b.now.price);
  const maxP = Math.max(...liveSorted.map((o) => o.now.price), 1);
  const bars = liveSorted.length > 1 ? `<ul class="pbars">${liveSorted.map((o, i) => `<li><span class="pbn">${shopLink('../', o.shop)}</span><span class="pbb"><i style="--w:${(o.now.price / maxP * 100).toFixed(1)}%" class="${i ? '' : 'best'}"></i></span><span class="pbp">${zl(o.now.price)}${i ? `<small>+${zl0(o.now.price - liveSorted[0].now.price)}</small>` : '<small>najtaniej</small>'}</span></li>`).join('')}</ul>` : '';
  const own = alerts.filter((a) => it.offers.some((o) => o.product.id === a.product_id)).slice(0, 10);
  const deal = dealOf(it, nowMs);
  // krótka historia, ale okazję potwierdza sklep (Omnibus) albo inne sklepy → mówimy to wprost
  if (deal && /Za mało pomiarów/.test(v.text)) {
    v.text = deal.kind === 'omnibus' ? `Dobry moment: cena o ${Math.round(deal.pct)}% niższa niż najniższa z 30 dni podana przez sklep.`
      : deal.kind === 'shops' ? `Dobry moment: o ${Math.round(deal.pct)}% taniej niż w innych sklepach.` : v.text;
    v.cls = 'good';
  }
  const body = `
<p class="crumbs"><a href="${homeHref(root)}">Wszystko</a>${it.category ? ` / <a href="${catHrefFor(root, it.category)}">${esc(it.category)}</a>` : ''}</p>
<div class="phead">
  ${catIcon(it.category, 'lg')}
  <div><h1>${esc(it.title)}</h1><p class="meta">Historia ceny w ${live.length || 1} ${(live.length || 1) === 1 ? 'sklepie' : 'sklepach'}, sprawdzona ${fmtTime(now.at)}</p></div>
</div>
<div class="pgrid">
  <div class="box">
    ${deal ? `<p style="margin:0 0 10px">${scoreBadge(deal.score)}${deal.gem ? '<span class="gemtag">Perełka</span>' : ''}</p>` : ''}
    <p class="bigprice">${zl(now.price)}<small>${now.available === false ? 'niedostępny' : `w ${esc(it.best.shop)}`}</small></p>
    ${deal ? `<p class="saveline"><span class="badge">−${Math.round(deal.pct)}%</span> oszczędzasz ${zl0(deal.save)}, ${refHtml(deal)}</p>
    <ul class="reasons">${deal.reasons.map((r) => `<li class="k-${r.kind}"><b>${KIND_LABEL[r.kind]} −${Math.round(r.pct)}%</b><span>${esc(KIND_HINT[r.kind])} ${r.kind === 'shops' ? `Następna oferta: ${esc(r.label.replace(/^w /, ''))}, ${zl(r.ref)}.` : r.kind === 'omnibus' ? `Według sklepu: ${zl(r.ref)}.` : `Zwykle: ${zl(r.ref)}.`}</span></li>`).join('')}</ul>` : ''}
    <p class="verdict ${v.cls}">${esc(v.text)}</p>
    <a class="btn" href="${esc(affiliateLink(it.best.product))}" rel="sponsored noopener" target="_blank">Do sklepu ${esc(it.best.shop)}</a>
    <form class="watchform" id="watchform" data-slug="${esc(it.slug)}" data-name="${esc(it.title)}" data-price="${now.price}">
      <label>Powiadom mnie, gdy cena spadnie do (zł)<input name="cel" inputmode="decimal" autocomplete="off" placeholder="np. ${Math.floor(it.min * 0.95)}"></label>
      <button class="btn ghost" type="submit">Obserwuj</button>
    </form>
    <p class="note" id="watchstate" aria-live="polite"></p>
    <button type="button" class="linkbtn share" data-share="${esc(it.title)}">Udostępnij</button>
  </div>
  <div class="box">
    <h2>Historia ceny</h2>
    ${priceChart(it.offers, now.lowest30 ? { value: now.lowest30, label: `Omnibus ${it.best.shop}: ${zl0(now.lowest30)}` } : undefined)}
    <dl class="stats-p">
      <div><dt>Najniższa od ${fmtTime(first).split(',')[0]}</dt><dd>${zl(it.min)}</dd></div>
      <div><dt>Najniższa 30 dni</dt><dd>${min30 != null ? zl(min30) : '–'}</dd></div>
      <div><dt>Najniższa 90 dni</dt><dd>${min90 != null ? zl(min90) : '–'}</dd></div>
      <div><dt>Najwyższa</dt><dd>${zl(it.max)}</dd></div>
    </dl>
  </div>
</div>
<section><div class="sec"><h2>Ceny w sklepach</h2></div>${bars}
<div class="box table-wrap" style="padding:6px 10px"><table><thead><tr><th>Sklep</th><th>Cena</th><th>Dostępność</th><th title="Najniższa cena z 30 dni przed obniżką, podana przez sklep (Omnibus)">Najniższa 30 dni wg sklepu</th><th><span class="vh">Link</span></th></tr></thead><tbody>${rows}</tbody></table></div></section>
${own.length ? `<section><div class="sec"><h2>Ostatnie zmiany</h2></div>${alertList(own, slugOf, root)}</section>` : ''}
${similar ? `<section><div class="sec"><h2>Podobne okazje</h2>${it.category ? `<a href="${catHrefFor(root, it.category)}">Wszystkie w kategorii ${esc(it.category)}</a>` : ''}</div><div class="gems">${similar}</div></section>` : ''}`;
  return layout(opts, root, {
    title: `${it.title}: historia ceny, najniższa ${zl(it.min)}`,
    description: `Aktualna cena ${it.title}: ${zl(now.price)} (${it.best.shop}). Najniższa cena w historii: ${zl(it.min)}. Porównanie sklepów i wykres zmian ceny.`,
    path: `p/${it.slug}.html`, body, cat: it.category, viewed: { slug: it.slug, name: it.title, cat: slugify(it.category ?? 'inne') },
    head: `<script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, '\\u003c')}</script>${crumbsLd ? `<script type="application/ld+json">${JSON.stringify(crumbsLd).replace(/</g, '\\u003c')}</script>` : ''}`,
  });
}

function rss(alerts: StoredAlert[], slugOf: Map<string, string>, opts: SiteOpts): string {
  const base = opts.url ?? '';
  const x = (s: string) => esc(s);
  const items = alerts.map((a) => {
    const link = slugOf.get(a.product_id) ? productHref(`${base}/`, slugOf.get(a.product_id)!) : `${base}/`;
    return `<item><title>${x(a.message)}</title><link>${x(link)}</link><guid isPermaLink="false">${x(a.product_id + '@' + a.at)}</guid><pubDate>${new Date(a.at).toUTCString()}</pubDate></item>`;
  }).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel><title>${x(opts.title)} — okazje</title><link>${x(base + '/')}</link><description>Spadki cen, najniższe ceny i powroty do sprzedaży</description><language>pl</language>
${items}
</channel></rss>`;
}

/** Cała strona jako mapa ścieżka → treść (zapis w cli-site / demo). */
export function buildSite(db: Db, file: ProductsFile, opts: SiteOpts): Map<string, string> {
  ext = opts.cleanUrls ? '' : '.html';
  const nowMs = (opts.now ?? new Date()).getTime();
  const items = collectItems(db, file);
  hasAffiliate = items.some((it) => it.offers.some((o) => o.product.affiliateUrl || o.product.source === 'feed'));
  const slugOf = new Map<string, string>();
  for (const it of items) for (const o of it.offers) slugOf.set(o.product.id, it.slug);
  const alerts = recentAlerts(db, 40).filter((a) => slugOf.has(a.product_id));
  const out = new Map<string, string>();

  const cats = [...new Set(items.map((i) => i.category).filter(Boolean))].sort() as string[];
  const updated = (opts.now ?? new Date()).toLocaleString('pl-PL', { timeZone: 'Europe/Warsaw' });
  const deals = new Map(items.map((it) => [it, dealOf(it, nowMs, file.rules.minHistory)] as const));
  const firstAt = items.flatMap((i) => i.allPoints.map((p) => p.at)).sort()[0];
  navCats = cats;
  navDeals = new Map(cats.map((c) => [c, items.filter((it) => it.category === c && deals.get(it)).length]));
  const catHref = catHrefFor;
  const shopsAll = [...new Set(items.flatMap((it) => it.offers.filter((o) => !o.stale).map((o) => o.shop)))].sort();
  const offersAll = items.reduce((n, it) => n + it.offers.filter((o) => !o.stale).length, 0);
  const plural = (n: number, one: string, few: string, many: string) => (n === 1 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? few : many);

  const tickerHtml = (root: string, ds: Item[]) => {
    if (ds.length < 3) return '';
    const items = [...ds].sort((a, b) => deals.get(b)!.since.localeCompare(deals.get(a)!.since)).slice(0, 24).map((it) => {
      const d = deals.get(it)!;
      return `<a href="${productHref(root, it.slug)}">${catIcon(it.category, 'sm')}<span>${esc(it.title.length > 48 ? it.title.slice(0, 46) + '…' : it.title)}</span><b>${zl0(it.best.now.price)}</b><em>−${Math.round(d.pct)}%</em></a>`;
    }).join('');
    // treść powielona — pętla bez przeskoku; czytniki ekranu dostają jedną kopię
    return `<div class="ticker" aria-label="Najnowsze okazje"><div class="ticker-track"><div class="ticker-set">${items}</div><div class="ticker-set" aria-hidden="true">${items}</div></div></div>`;
  };

  const gapsHtml = (root: string, its: Item[]) => {
    const gaps = its.map((it) => {
      const live = it.offers.filter((o) => !o.stale && o.now.available !== false);
      if (live.length < 2) return null;
      const lo = live.reduce((a, b) => (b.now.price < a.now.price ? b : a)), hi = live.reduce((a, b) => (b.now.price > a.now.price ? b : a));
      return { it, lo, hi, diff: hi.now.price - lo.now.price, pct: (hi.now.price - lo.now.price) / hi.now.price * 100 };
    }).filter((g): g is NonNullable<typeof g> => !!g && g.pct >= 10).sort((a, b) => b.diff - a.diff).slice(0, 10);
    if (!gaps.length) return '';
    return `<section><div class="sec"><h2>Największe różnice między sklepami</h2></div>
<p class="note" style="margin:-4px 0 12px">Ten sam produkt, różne ceny. Przed zakupem warto sprawdzić, gdzie jest taniej.</p>
<ol class="gaps">${gaps.map((g) => `<li class="${catClass(g.it.category)}">
  ${catIcon(g.it.category, 'sm')}<a class="gname" href="${productHref(root, g.it.slug)}">${esc(g.it.title)}</a>
  <span class="glo"><b>${zl0(g.lo.now.price)}</b> ${esc(g.lo.shop)}</span>
  <span class="gbar" style="--w:${Math.min(100, g.pct * 2).toFixed(0)}%"><i></i></span>
  <span class="ghi">${zl0(g.hi.now.price)} ${esc(g.hi.shop)}</span>
  <span class="gdiff">−${zl0(g.diff)}</span>
</li>`).join('')}</ol></section>`;
  };

  const listing = (root: string, cat?: string) => {
    const its = items.filter((it) => !cat || it.category === cat);
    const ds = its.filter((it) => deals.get(it)).sort((a, b) => deals.get(b)!.score - deals.get(a)!.score || deals.get(b)!.save - deals.get(a)!.save);
    const gems = ds.filter((it) => deals.get(it)!.gem).sort((a, b) => deals.get(b)!.pct - deals.get(a)!.pct);
    const top = gems[0] ?? ds[0];
    const catShops = new Set(its.flatMap((it) => it.offers.filter((o) => !o.stale).map((o) => o.shop)));
    const saveSum = gems.reduce((n, it) => n + deals.get(it)!.save, 0);
    const hero = `<div class="hero${top ? ' with-top' : ''}">
  <div class="hero-main">
    <h1>${cat ? esc(cat) : 'Ceny, które naprawdę spadły'}</h1>
    <p class="lead">${cat
      ? `${its.length} ${plural(its.length, 'produkt', 'produkty', 'produktów')} z ${catShops.size} ${plural(catShops.size, 'sklepu', 'sklepów', 'sklepów')}. Sprawdzamy ceny kilka razy dziennie i pokazujemy, kiedy są niższe niż zwykle.`
      : `Sprawdzamy ${its.length} ${plural(its.length, 'produkt', 'produkty', 'produktów')} w ${shopsAll.length} ${plural(shopsAll.length, 'sklepie', 'sklepach', 'sklepach')}: ${shopsAll.map(esc).join(', ')}. Okazja to cena niższa niż zwykle, niższa niż najniższa z 30 dni podana przez sklep albo wyraźnie niższa niż w innych sklepach.`}</p>
    <form class="search" role="search" onsubmit="return false">${SEARCH_SVG}<input type="search" id="q" placeholder="${cat ? `Szukaj w kategorii ${esc(cat)}` : 'Szukaj produktu, np. ekspres DeLonghi albo 10316'}" aria-label="Szukaj produktu" autocomplete="off"></form>
    <ul class="stats">
      <li><b>${gems.length}</b><span>${plural(gems.length, 'perełka', 'perełki', 'perełek')}</span></li>
      <li><b>${ds.length}</b><span>${plural(ds.length, 'okazja', 'okazje', 'okazji')}</span></li>
      <li><b>${its.length}</b><span>${plural(its.length, 'produkt', 'produkty', 'produktów')}</span></li>
      ${saveSum ? `<li><b>${zl0(saveSum)}</b><span>do zaoszczędzenia na perełkach</span></li>` : ''}
    </ul>
    <p class="updated">Ostatnie sprawdzenie cen: ${updated}</p>
  </div>
  ${top ? `<div class="hero-top"><p class="kicker">${gems.length ? 'Perełka dnia' : 'Najlepsza okazja teraz'}</p>${gemCard(top, deals.get(top)!, root, true)}</div>` : ''}
</div>
<p class="nores" id="nores" role="status"></p>`;

    const gemsHtml = gems.length > 1
      ? `<section><div class="sec"><h2>Perełki</h2><span class="note">Oszczędność co najmniej ${GEM_PCT}% i ${GEM_MIN_SAVE} zł</span></div>
<div class="gems">${gems.slice(1, cat ? 13 : 10).map((it) => gemCard(it, deals.get(it)!, root)).join('\n')}</div></section>`
      : '';

    const kindsHere = (['history', 'omnibus', 'shops'] as DealKind[]).filter((k) => ds.some((it) => deals.get(it)!.reasons.some((r) => r.kind === k)));
    const dealsHtml = ds.length
      ? `<section id="okazje"><div class="sec"><h2>Wszystkie okazje <span class="count" id="dcount">${ds.length}</span></h2></div>
<div class="filters" role="group" aria-label="Filtry okazji">
  <div class="fgroup"><button type="button" class="fchip" data-kind="" aria-pressed="true">Wszystkie</button>${kindsHere.map((k) => `<button type="button" class="fchip" data-kind="${k}" aria-pressed="false" title="${esc(KIND_HINT[k])}">${KIND_LABEL[k]}</button>`).join('')}</div>
  <div class="fgroup">${cat ? '' : `<label class="fsel">Kategoria<select id="fcat"><option value="">wszystkie</option>${cats.map((c) => `<option value="${esc(slugify(c))}">${esc(c)}</option>`).join('')}</select></label>`}<label class="fsel">Obniżka<select id="fmin"><option value="0">dowolna</option><option value="10">od 10%</option><option value="20">od 20%</option><option value="30">od 30%</option><option value="50">od 50%</option></select></label>
  <label class="fsel">Sortuj<select id="fsort"><option value="score">indeks okazji</option><option value="pct">największa obniżka</option><option value="save">największa oszczędność</option><option value="price">najtańsze</option><option value="new">najświeższe</option></select></label></div>
</div>
<ul class="deals${ds.length > 20 ? ' collapsed' : ''}" id="deals">${ds.map((it) => dealCard(it, deals.get(it)!, root)).join('\n')}</ul>
${ds.length > 20 ? `<button type="button" class="btn ghost more" id="dmore">Pokaż wszystkie okazje (${ds.length})</button>` : ''}
<p class="nores" id="dnores">Żadna okazja nie spełnia wybranych filtrów.</p></section>`
      : `<section><div class="sec"><h2>Okazje</h2></div><div class="empty">${LOGO_SVG(26)}<div><b>Jeszcze nic nie potaniało</b>${firstAt ? `Ceny śledzimy od ${fmtTime(firstAt).split(',')[0]}. ` : ''}Okazja pojawi się, gdy cena spadnie poniżej typowej, poniżej najniższej z 30 dni podanej przez sklep albo wyraźnie poniżej cen w innych sklepach. Oznacz produkty gwiazdką, a powiadomimy Cię na tej stronie.</div></div></section>`;

    const list = (arr: Item[]) => `<ul class="rows">\n${arr.map((it) => productRow(it, root)).join('\n')}\n</ul>`;
    const catCards = cat ? '' : `<section><div class="sec"><h2>Kategorie</h2></div><div class="catcards">${cats.map((c) => {
      const inCat = its.filter((it) => it.category === c);
      const cd = inCat.filter((it) => deals.get(it));
      const bestPct = cd.length ? Math.max(...cd.map((it) => deals.get(it)!.pct)) : 0;
      const share = inCat.length ? cd.length / inCat.length : 0;
      return `<a class="catcard ${catClass(c)}" href="${catHref(root, c)}">${catIcon(c, 'md')}<span class="cn">${esc(c)}</span>
  <span class="cs"><b>${cd.length}</b> ${plural(cd.length, 'okazja', 'okazje', 'okazji')} z ${inCat.length}</span>
  <span class="cbar" style="--w:${Math.round(share * 100)}%"><i></i></span>
  <span class="cb">${bestPct ? `najlepsza: <b>−${Math.round(bestPct)}%</b>` : 'na razie bez okazji'}</span></a>`;
    }).join('')}</div></section>`;
    const products = cat
      ? `<section><div class="sec"><h2>Wszystkie produkty</h2>${sortSelect()}</div>${list(its).replace('<ul class="rows">', '<ul class="rows" id="sortable">')}</section>`
      : cats.map((c) => {
        const inCat = its.filter((it) => it.category === c);
        return `<section><div class="sec"><h2>${catIcon(c, 'sm')}${esc(c)}</h2><a href="${catHref(root, c)}">Zobacz wszystkie (${inCat.length})</a></div>${list(inCat.slice(0, 6))}</section>`;
      }).join('\n') + (its.some((it) => !it.category) ? `<section><div class="sec"><h2>${catIcon(undefined, 'sm')}Pozostałe</h2></div>${list(its.filter((it) => !it.category))}</section>` : '');
    const changes = alerts.filter((a) => !cat || its.some((it) => it.offers.some((o) => o.product.id === a.product_id))).slice(0, 10);
    return `<!--ticker:${encodeURIComponent(tickerHtml(root, ds))}-->
${hero}
${gemsHtml}
${dealsHtml}
${catCards}
${gapsHtml(root, its)}
<section id="recent" hidden><div class="sec"><h2>Ostatnio oglądane</h2><button type="button" class="linkbtn" id="recent-clear">Wyczyść</button></div><ul class="rows" id="recent-list"></ul></section>
${products}
${cat ? '' : '<section id="more" hidden><div class="sec"><h2>Pozostałe wyniki</h2></div><ul class="rows" id="more-list"></ul></section>'}
<section><div class="sec"><h2>Ostatnie zmiany cen</h2><a href="${root}okazje.xml">RSS</a></div>${alertList(changes, slugOf, root)}</section>`;
  };

  out.set('index.html', layout(opts, '', {
    title: opts.title,
    description: `Okazje i historia cen: ${cats.join(', ') || 'produkty'}. Indeks okazji liczony z prawdziwej historii cen, porównanie sklepów, powiadomienia o spadkach.`,
    path: 'index.html', body: listing(''),
  }));
  for (const c of cats) {
    out.set(`k/${slugify(c)}.html`, layout(opts, '../', {
      title: `${c}: okazje i historia cen | ${opts.title}`,
      description: `Aktualne okazje w kategorii ${c}: ceny w sklepach, historia cen i indeks okazji.`,
      path: `k/${slugify(c)}.html`, body: listing('../', c), cat: c,
    }));
  }
  // strony sklepów: okazje, w których ten sklep jest najtańszy, i wszystkie jego produkty
  shopPages = new Set(shopsAll);
  for (const shop of shopsAll) {
    const root = '../';
    const its = items.filter((it) => it.offers.some((o) => o.shop === shop && !o.stale));
    const ds = its.filter((it) => deals.get(it) && it.best.shop === shop).sort((a, b) => deals.get(b)!.score - deals.get(a)!.score);
    const rowsHtml = its.map((it) => {
      const o = it.offers.find((x) => x.shop === shop && !x.stale)!;
      const cheaper = it.best.shop !== shop && it.best.now.price < o.now.price;
      return `<li class="row${o.now.available === false ? ' na' : ''}" data-name="${esc(it.title.toLowerCase())}" data-price="${o.now.price}" data-shops="${it.offers.filter((x) => !x.stale).length}">
  ${catIcon(it.category, 'md')}
  <div><h3><a href="${productHref(root, it.slug)}">${esc(it.title)}</a></h3><div class="sub">${cheaper ? `<span class="badge">taniej w ${esc(it.best.shop)}: ${zl0(it.best.now.price)}</span>` : it.offers.filter((x) => !x.stale).length > 1 ? '<span class="badge low">tu najtaniej</span>' : ''}${it.category ? `<span>${esc(it.category)}</span>` : ''}</div></div>
  ${sparkline(o.hist) || '<span class="spark" aria-hidden="true"></span>'}
  <p class="pr">${zl(o.now.price)}${o.now.available === false ? '<small>niedostępny</small>' : ''}</p>
  ${starBtn(it)}
</li>`;
    }).join('\n');
    const cheapest = its.filter((it) => it.best.shop === shop && it.offers.filter((x) => !x.stale).length > 1).length;
    const multi = its.filter((it) => it.offers.filter((x) => !x.stale).length > 1).length;
    out.set(`s/${slugify(shop)}.html`, layout(opts, root, {
      title: `${shop}: okazje i historia cen | ${opts.title}`,
      description: `Ceny ${its.length} produktów w sklepie ${shop}: okazje, historia cen i porównanie z innymi sklepami.`,
      path: `s/${slugify(shop)}.html`,
      body: `<div class="hero"><div class="hero-main">
  <p class="crumbs" style="margin:0 0 8px"><a href="${homeHref(root)}">Wszystko</a> / sklepy</p>
  <h1>${esc(shop)}</h1>
  <p class="lead">Śledzimy tu ${its.length} ${plural(its.length, 'produkt', 'produkty', 'produktów')}. ${multi ? `Spośród ${multi} porównywanych z innymi sklepami ${shop} jest najtańszy w ${cheapest}.` : ''}</p>
  <ul class="stats"><li><b>${ds.length}</b><span>${plural(ds.length, 'okazja', 'okazje', 'okazji')}</span></li><li><b>${its.length}</b><span>${plural(its.length, 'produkt', 'produkty', 'produktów')}</span></li>${multi ? `<li><b>${Math.round(cheapest / multi * 100)}%</b><span>najtaniej spośród porównywanych</span></li>` : ''}</ul>
</div></div>
${ds.length ? `<section><div class="sec"><h2>Okazje w ${esc(shop)}</h2></div><ul class="deals">${ds.slice(0, 30).map((it) => dealCard(it, deals.get(it)!, root)).join('\n')}</ul></section>` : ''}
<section><div class="sec"><h2>Wszystkie produkty</h2>${sortSelect()}</div><ul class="rows" id="sortable">${rowsHtml}</ul></section>`,
    }));
  }

  for (const it of items) {
    const similar = items.filter((o) => o !== it && o.category === it.category && deals.get(o))
      .sort((a, b) => deals.get(b)!.score - deals.get(a)!.score).slice(0, 4).map((o) => gemCard(o, deals.get(o)!, '../')).join('\n');
    out.set(`p/${it.slug}.html`, productPage(it, opts, alerts, slugOf, nowMs, similar));
  }

  out.set('data/ceny.json', JSON.stringify({
    generatedAt: new Date(nowMs).toISOString(),
    products: Object.fromEntries(items.map((it) => [it.slug, { name: it.title, price: it.best.now.price, available: it.best.now.available, min: it.min, shop: it.best.shop, cat: slugify(it.category ?? 'inne') }])),
  }));
  out.set('okazje.xml', rss(alerts, slugOf, opts));

  // Jak liczymy okazje — przejrzystość buduje zaufanie
  out.set('jak-liczymy.html', layout(opts, '', {
    title: `Jak liczymy okazje | ${opts.title}`,
    description: 'Skąd bierzemy ceny, co to jest indeks okazji, perełka i cena Omnibus. Zasady bez ukrytych gwiazdek.',
    path: 'jak-liczymy.html',
    body: `<article class="doc">
<h1>Jak liczymy okazje</h1>
<p class="lead">Przekreślona cena w sklepie potrafi być fikcją. Dlatego okazję uznajemy tylko wtedy, gdy potwierdza ją co najmniej jedno z trzech źródeł.</p>
<h2>Trzy powody okazji</h2>
<dl class="kinds">
  <div class="k-history"><dt>Spadek ceny</dt><dd>Cena jest co najmniej 3% niższa niż zwykle, czyli niż mediana najniższej ceny tego produktu z ostatnich 30 dni w naszych pomiarach.</dd></div>
  <div class="k-omnibus"><dt>Promocja w sklepie</dt><dd>Cena jest niższa niż <b>najniższa cena z 30 dni przed obniżką</b>, którą sklep musi podać przy promocji (dyrektywa Omnibus). Ceny „sugerowanej przez producenta” nie bierzemy pod uwagę.</dd></div>
  <div class="k-shops"><dt>Taniej niż gdzie indziej</dt><dd>Ten sam produkt w innym sklepie kosztuje co najmniej 8% więcej. To nie jest obniżka, tylko porównanie, więc nie przekreślamy tej ceny.</dd></div>
</dl>
<h2>Indeks okazji i perełki</h2>
<p>Indeks (0–100) to 3 punkty za każdy procent największej obniżki, 20 punktów, gdy cena jest najniższa od 90 dni, i 8 punktów za każdy dodatkowy powód. <b>Perełka</b> to okazja z oszczędnością co najmniej ${GEM_PCT}% i ${GEM_MIN_SAVE} zł.</p>
<h2>Skąd są ceny</h2>
<p>Ceny czytamy ze stron sklepów (${shopsAll.map(esc).join(', ')}) z danych, które sklepy publikują dla wyszukiwarek, i z feedów partnerskich. Przestrzegamy pliku robots.txt, robimy przerwy między zapytaniami i nie obchodzimy blokad. Ceny sprawdzamy kilka razy dziennie, więc w sklepie może być już inna cena: obowiązuje cena w sklepie.</p>
<p>Ten sam produkt w różnych sklepach łączymy po numerze zestawu (LEGO) albo po kodzie modelu, marce i pamięci. Oferty zewnętrznych sprzedawców w marketplace pomijamy, bo ich ceny bywają zawyżone.</p>
<h2>Powiadomienia</h2>
<p>Gwiazdka przy produkcie zapisuje go w tej przeglądarce (bez konta). Gdy cena spadnie poniżej ustawionego celu albo poniżej ceny z chwili dodania, zobaczysz powiadomienie przy następnej wizycie. Zmiany cen są też w <a href="okazje.xml">kanale RSS</a>.</p>
</article>`,
  }));

  out.set('404.html', layout(opts, '/', {
    title: `Nie ma takiej strony | ${opts.title}`, description: 'Nie znaleziono strony.', path: '404.html',
    body: `<div class="empty" style="margin-top:40px">${LOGO_SVG(26)}<div><b>Nie ma takiej strony</b>Produkt mógł zniknąć z oferty sklepów. Zobacz <a href="/">aktualne okazje</a> albo poszukaj produktu w wyszukiwarce na stronie głównej.</div></div>`,
  }));

  // okazje w JSON — dla integracji (np. własny bot, arkusz)
  out.set('data/okazje.json', JSON.stringify({
    generatedAt: new Date(nowMs).toISOString(),
    deals: items.filter((it) => deals.get(it)).sort((a, b) => deals.get(b)!.score - deals.get(a)!.score).map((it) => {
      const d = deals.get(it)!;
      return { slug: it.slug, name: it.title, category: it.category ?? null, price: it.best.now.price, shop: it.best.shop, url: affiliateLink(it.best.product),
        score: d.score, gem: d.gem, pct: Math.round(d.pct * 10) / 10, save: Math.round(d.save), reasons: d.reasons.map((x) => ({ kind: x.kind, pct: Math.round(x.pct * 10) / 10, ref: x.ref })) };
    }),
  }));

  // PWA: instalacja na telefonie i działanie bez sieci (ostatnio pobrane strony)
  out.set('manifest.webmanifest', JSON.stringify({
    name: opts.title, short_name: 'Monitor cen', lang: 'pl', start_url: './', scope: './', display: 'standalone',
    background_color: '#0f1724', theme_color: '#0f1724', description: 'Okazje i historia cen w polskich sklepach.',
    icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }, { src: 'icon-512.png', sizes: '512x512', type: 'image/png' }, { src: 'favicon.svg', sizes: 'any', type: 'image/svg+xml' }],
  }));
  out.set('sw.js', SW_JS.replace('__VERSION__', String(nowMs)));
  out.set('assets/style.css', STYLE_CSS);
  out.set('assets/app.js', APP_JS);
  // Cloudflare Pages / Netlify: ceny zawsze świeże, zasoby krótko w cache, podstawowe nagłówki bezpieczeństwa
  out.set('_headers', `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  X-Frame-Options: DENY
/data/*
  Cache-Control: no-cache
/assets/*
  Cache-Control: public, max-age=3600
`);
  if (opts.demo) out.set('robots.txt', 'User-agent: *\nDisallow: /\n');
  if (opts.url && !opts.demo) {
    const lastmod = new Date(nowMs).toISOString().slice(0, 10);
    out.set('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
<url><loc>${esc(opts.url)}/</loc><lastmod>${lastmod}</lastmod></url>
<url><loc>${esc(`${opts.url}/jak-liczymy${ext}`)}</loc><lastmod>${lastmod}</lastmod></url>
${cats.map((c) => `<url><loc>${esc(`${opts.url}/k/${slugify(c)}${ext}`)}</loc><lastmod>${lastmod}</lastmod></url>`).join('\n')}
${shopsAll.map((sh) => `<url><loc>${esc(`${opts.url}/s/${slugify(sh)}${ext}`)}</loc><lastmod>${lastmod}</lastmod></url>`).join('\n')}
${items.map((it) => `<url><loc>${esc(productHref(`${opts.url}/`, it.slug))}</loc><lastmod>${it.best.now.at.slice(0, 10)}</lastmod></url>`).join('\n')}
</urlset>`);
    out.set('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${opts.url}/sitemap.xml\n`);
  }
  return out;
}

/** Zapis na dysk; index.html na końcu, żeby przy wysyłce odwiedzający nie trafił na niepełną wersję. */
export function writeSite(dir: string, files: Map<string, string | Uint8Array>) {
  const order = [...files.keys()].sort((a, b) => Number(a === 'index.html') - Number(b === 'index.html'));
  for (const path of order) {
    const full = join(dir, path);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, files.get(path)!);
  }
}
