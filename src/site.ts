import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { affiliateLink } from './alerts.ts';
import { APP_JS, STYLE_CSS } from './assets.ts';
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
    offers.push({ product: p, title: p.name || meta?.title || p.id, image: p.image ?? null, shop: shopOf(p), hist, now, stale: false });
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

export interface Deal { ref: number; pct: number; score: number; since: string; lowest90: boolean; cheaperThan: number }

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
 * Okazja: obecna najlepsza cena vs „zwykle” (mediana najlepszej ceny z 30 dni przed obecną serią).
 * Indeks okazji 0–100: 3 pkt za każdy 1% obniżki, +20 za najniższą cenę od 90 dni, do +10 za przewagę nad innymi sklepami.
 * Brak okazji, gdy za mało historii (minHistory) albo obniżka < 3%.
 */
export function dealOf(it: Item, nowMs: number, minHistory = 4): Deal | null {
  const now = it.best.now;
  if (now.available === false || it.best.stale) return null;
  const tl = bestTimeline(it.offers);
  if (!tl.length) return null;
  const cur = tl.at(-1)!.price;
  let k = tl.length - 1;
  while (k > 0 && tl[k - 1].price === cur) k--;
  const since = tl[k].at;
  const before = tl.slice(0, k).filter((p) => Date.parse(p.at) >= nowMs - 30 * DAY);
  if (before.length < minHistory - 1) return null;
  const ref = median(before.map((p) => p.price));
  const pct = (ref - cur) / ref * 100;
  if (pct < 3) return null;
  const last90 = tl.filter((p) => Date.parse(p.at) >= nowMs - 90 * DAY);
  const lowest90 = last90.length >= minHistory && cur <= Math.min(...last90.map((p) => p.price));
  const others = it.offers.filter((o) => o !== it.best && !o.stale && o.now.available !== false && o.now.price > cur);
  const edge = others.length ? (Math.min(...others.map((o) => o.now.price)) - cur) / cur * 100 : 0;
  const score = Math.min(100, Math.round(pct * 3 + (lowest90 ? 20 : 0) + Math.min(10, edge)));
  return { ref, pct, score, since, lowest90, cheaperThan: others.length };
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

/** Wykres historii ceny: linia schodkowa na sklep (cena obowiązuje do następnego pomiaru). */
export function priceChart(offers: Offer[]): string {
  const series = offers.filter((o) => o.hist.length).slice(0, 5);
  const all = series.flatMap((o) => o.hist);
  if (all.length < 2) return '<p class="note">Wykres pojawi się po kolejnych pomiarach.</p>';
  const W = 720, H = 260, L = 70, R = 12, T = 12, B = 28;
  const t0 = Math.min(...all.map((p) => Date.parse(p.at))), t1 = Math.max(...all.map((p) => Date.parse(p.at)));
  const lo = Math.min(...all.map((p) => p.price)), hi = Math.max(...all.map((p) => p.price));
  const step = niceStep(hi - lo || hi * 0.1);
  const yMin = Math.floor((lo - step * 0.3) / step) * step, yMax = Math.ceil((hi + step * 0.3) / step) * step;
  const x = (t: number) => L + ((t - t0) / (t1 - t0 || 1)) * (W - L - R);
  const y = (v: number) => T + (1 - (v - yMin) / (yMax - yMin || 1)) * (H - T - B);

  const grid: string[] = [];
  for (let v = yMin; v <= yMax + 1e-9; v += step) {
    grid.push(`<line x1="${L}" x2="${W - R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}"/><text x="${L - 8}" y="${(y(v) + 4).toFixed(1)}" text-anchor="end">${Math.round(v).toLocaleString('pl-PL')}</text>`);
  }
  const ticks = t1 > t0 ? [t0, t0 + (t1 - t0) / 2, t1] : [t0];
  const xl = ticks.map((t, i) => `<text x="${x(t).toFixed(1)}" y="${H - 8}" text-anchor="${['start', 'middle', 'end'][ticks.length === 1 ? 1 : i]}">${shortDate(t)}</text>`).join('');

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
<g class="grid">${grid.join('')}</g>${xl}${lines}</svg>
<ul class="legend">${legend}<li>pusta kropka = niedostępny</li></ul>`;
}

function layout(opts: SiteOpts, root: string, page: { title: string; description: string; path: string; body: string; head?: string }): string {
  const canonical = opts.url ? `${opts.url}/${page.path === 'index.html' ? '' : page.path.replace(/\.html$/, ext)}` : '';
  return `<!doctype html>
<html lang="pl"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#121823"><meta name="color-scheme" content="dark">
<title>${esc(page.title)}</title>
<meta name="description" content="${esc(page.description)}">
${canonical ? `<link rel="canonical" href="${esc(canonical)}"><meta property="og:url" content="${esc(canonical)}">` : ''}
<meta property="og:title" content="${esc(page.title)}"><meta property="og:description" content="${esc(page.description)}">
<link rel="stylesheet" href="${root}assets/style.css">
<link rel="alternate" type="application/rss+xml" title="${esc(opts.title)} — okazje" href="${root}okazje.xml">
${page.head ?? ''}
</head>
<body data-root="${root}" data-ext="${ext}">
<header class="top"><div class="wrap">
  <a class="brand" href="${homeHref(root)}">${esc(opts.title)}</a>
  <button class="bell" id="bell" type="button" aria-expanded="false" aria-controls="panel">🔔<span class="lbl"> Obserwowane</span><b></b></button>
</div></header>
<section class="panel" id="panel" hidden aria-label="Obserwowane produkty"><h2>Obserwowane</h2><ul></ul>
<p class="note">Lista jest zapisana tylko w tej przeglądarce. Powiadomienie zobaczysz przy następnej wizycie na stronie.</p></section>
<div class="toast" id="toast" role="status" hidden><span></span><div><button type="button" data-open>Pokaż</button> <button type="button" data-close aria-label="Zamknij">✕</button></div></div>
<main class="wrap">
${opts.demo ? '<p class="demo" role="note"><b>Wersja demonstracyjna.</b> Sklepy i ceny są symulowane (przykładowe dane), a nie prawdziwe oferty.</p>' : ''}
${page.body}
</main>
<footer class="wrap">Ceny pobierane automatycznie z feedów partnerskich i stron sklepów; obowiązuje cena w sklepie. ${hasAffiliate ? 'Część linków „Do sklepu” to linki partnerskie (reklama) — kupując przez nie, wspierasz stronę bez dodatkowych kosztów.' : 'Nie jesteśmy powiązani ze sklepami.'} <a href="${root}okazje.xml">Okazje w RSS</a>.</footer>
<script src="${root}assets/app.js" defer></script>
</body></html>`;
}

const watchBtn = (it: Item) =>
  `<button class="btn ghost" type="button" data-watch="${esc(it.slug)}" data-name="${esc(it.title)}" data-price="${it.best.now.price}" aria-pressed="false">☆ Obserwuj</button>`;

function card(it: Item, root: string): string {
  const now = it.best.now;
  const tl = it.timeline, tlMax = Math.max(...tl.map((p) => p.price), now.price);
  const off = tl.length >= 2 && tlMax > now.price ? Math.round((1 - now.price / tlMax) * 100) : 0;
  const isLowest = tl.length >= 4 && now.price <= Math.min(...tl.map((p) => p.price));
  const live = it.offers.filter((o) => !o.stale && o.now.available !== false).map((o) => o.now.price);
  const shops = it.offers.filter((o) => !o.stale).length;
  const href = productHref(root, it.slug);
  return `<li class="card">
  ${it.image ? `<img src="${esc(it.image)}" alt="" loading="lazy">` : ''}
  <h3><span aria-hidden="true">${it.image ? '' : catIcon(it.category) + ' '}</span><a href="${href}">${esc(it.title)}</a></h3>
  ${it.category ? `<p class="cat">${esc(it.category)}</p>` : ''}
  <p class="price">${zl(now.price)} ${off >= 5 ? `<span class="badge">−${off}%</span>` : ''} ${isLowest ? '<span class="badge low">najniższa</span>' : ''}</p>
  <p class="meta">${shops > 1 ? `${shops} sklepy${live.length > 1 ? `: ${zl(Math.min(...live))} – ${zl(Math.max(...live))}` : ''} · najtaniej: ${esc(it.best.shop)}` : esc(it.best.shop)}${tl.length >= 2 ? ` · najniżej ${zl(Math.min(...tl.map((p) => p.price)))}` : ''}${now.available === false ? ' · <b>niedostępny</b>' : ''}</p>
  ${sparkline(tl)}
  <div class="actions"><a class="btn" href="${esc(affiliateLink(it.best.product))}" rel="sponsored noopener" target="_blank">Do sklepu</a>${watchBtn(it)}</div>
</li>`;
}

const CAT_ICON: Record<string, string> = { lego: '🧱', elektronika: '🎧', agd: '☕', 'gry-i-konsole': '🎮' };
const catIcon = (c?: string) => CAT_ICON[slugify(c ?? '')] ?? '🏷️';
const scoreLabel = (n: number) => (n >= 75 ? 'Świetna okazja' : n >= 50 ? 'Dobra okazja' : 'Okazja');
const scoreClass = (n: number) => (n >= 75 ? 's-top' : n >= 50 ? 's-good' : 's-ok');
/** Wskaźnik indeksu: liczba + pasek + opis słowny. */
const scoreBadge = (n: number) =>
  `<span class="score ${scoreClass(n)}" title="Indeks okazji ${n}/100 — liczony z historii cen"><b>${n}</b><i style="--v:${n}%"></i><span>${scoreLabel(n)}</span></span>`;

function dealCard(it: Item, d: Deal, root: string): string {
  const now = it.best.now;
  const why = [d.lowest90 ? 'najniższa cena od 90 dni' : '', d.cheaperThan ? `taniej niż w ${d.cheaperThan} ${d.cheaperThan === 1 ? 'innym sklepie' : 'innych sklepach'}` : ''].filter(Boolean).join(' · ');
  return `<li class="deal" data-score="${d.score}" data-since="${esc(d.since)}" data-cat="${esc(slugify(it.category ?? ''))}">
  <a class="thumb" href="${productHref(root, it.slug)}" tabindex="-1" aria-hidden="true">${it.image ? `<img src="${esc(it.image)}" alt="" loading="lazy">` : `<span>${catIcon(it.category)}</span>`}</a>
  <div class="dbody">
    <p class="drow">${scoreBadge(d.score)} <time data-rel datetime="${esc(d.since)}">${fmtTime(d.since)}</time>${it.category ? ` · <span class="cat">${esc(it.category)}</span>` : ''}</p>
    <h3><a href="${productHref(root, it.slug)}">${esc(it.title)}</a></h3>
    <p class="dprice"><b>${zl(now.price)}</b> <s title="typowa cena z ostatnich 30 dni">zwykle ${zl(d.ref)}</s> <span class="badge">−${Math.round(d.pct)}%</span> <span class="shop">${esc(it.best.shop)}</span></p>
    ${why ? `<p class="meta">${esc(why)}</p>` : ''}
  </div>
  <div class="cta"><a class="btn" href="${esc(affiliateLink(it.best.product))}" rel="sponsored noopener" target="_blank">Do sklepu</a>${watchBtn(it)}</div>
</li>`;
}

const fmtTime = (iso: string) => new Date(iso).toLocaleString('pl-PL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Warsaw' });

function alertList(alerts: StoredAlert[], slugOf: Map<string, string>, root: string): string {
  if (!alerts.length) return '<p class="note">Pierwsze okazje pojawią się po kilku pomiarach cen.</p>';
  return `<ul class="feed">${alerts.map((a) => {
    const slug = slugOf.get(a.product_id);
    const msg = esc(a.message);
    return `<li><time datetime="${esc(a.at)}">${fmtTime(a.at)}</time> ${slug ? `<a href="${productHref(root, slug)}">${msg}</a>` : msg}</li>`;
  }).join('')}</ul>`;
}

function productPage(it: Item, opts: SiteOpts, alerts: StoredAlert[], slugOf: Map<string, string>, nowMs: number): string {
  const root = '../', now = it.best.now, v = verdict(it);
  const min30 = minSince(it.allPoints, 30, nowMs), min90 = minSince(it.allPoints, 90, nowMs);
  const first = it.allPoints.reduce((m, p) => (p.at < m ? p.at : m), now.at);
  const live = it.offers.filter((o) => !o.stale);
  const rows = it.offers.map((o) => `<tr>
    <td>${esc(o.shop)}${o === it.best ? ' <span class="badge low">najtaniej</span>' : ''}</td>
    <td><b>${zl(o.now.price)}</b></td>
    <td>${o.stale ? 'brak danych' : o.now.available === false ? 'niedostępny' : o.now.available ? 'dostępny' : '—'}</td>
    <td>${zl(Math.min(...o.hist.map((p) => p.price)))}</td>
    <td><a href="${esc(affiliateLink(o.product))}" rel="sponsored noopener" target="_blank">Do sklepu</a></td></tr>`).join('');
  const prices = live.map((o) => o.now.price);
  const jsonLd = {
    '@context': 'https://schema.org', '@type': 'Product', name: it.title,
    ...(it.image ? { image: it.image } : {}),
    offers: { '@type': 'AggregateOffer', priceCurrency: 'PLN', lowPrice: Math.min(...(prices.length ? prices : [now.price])), highPrice: Math.max(...(prices.length ? prices : [now.price])), offerCount: live.length || 1 },
  };
  const own = alerts.filter((a) => it.offers.some((o) => o.product.id === a.product_id)).slice(0, 10);
  const body = `
<p class="sub"><a href="${homeHref(root)}">← Wszystkie okazje</a>${it.category ? ` · ${esc(it.category)}` : ''}</p>
<h1>${esc(it.title)} — historia ceny</h1>
<div class="hero">
  <div class="box">
    ${it.image ? `<img src="${esc(it.image)}" alt="${esc(it.title)}">` : ''}
    ${dealOf(it, nowMs) ? `<p>${scoreBadge(dealOf(it, nowMs)!.score)}</p>` : ''}
    <p class="price">${zl(now.price)}${now.available === false ? ' <span class="badge">niedostępny</span>' : ''}</p>
    <p class="meta">najtaniej w: ${esc(it.best.shop)} · ${live.length || 1} ${(live.length || 1) === 1 ? 'sklep' : 'sklepy'} · sprawdzono ${fmtTime(now.at)}</p>
    <p class="verdict ${v.cls}">${esc(v.text)}</p>
    <div class="actions" style="margin-top:12px"><a class="btn" href="${esc(affiliateLink(it.best.product))}" rel="sponsored noopener" target="_blank">Do sklepu (${esc(it.best.shop)})</a></div>
    <form class="watchform" id="watchform" data-slug="${esc(it.slug)}" data-name="${esc(it.title)}" data-price="${now.price}">
      <label>Powiadom, gdy cena spadnie do (zł)<input name="cel" inputmode="decimal" autocomplete="off" placeholder="np. ${Math.floor(it.min)}"></label>
      <button class="btn" type="submit">Obserwuj</button>
    </form>
    <p class="note" id="watchstate" aria-live="polite"></p>
  </div>
  <div class="box">
    <h2 class="sec" style="margin-top:0">Historia ceny</h2>
    ${priceChart(it.offers)}
    <dl class="stats">
      <div><dt>Najniższa (od ${fmtTime(first).split(',')[0]})</dt><dd>${zl(it.min)}</dd></div>
      <div><dt>Najniższa 30 dni</dt><dd>${min30 != null ? zl(min30) : '—'}</dd></div>
      <div><dt>Najniższa 90 dni</dt><dd>${min90 != null ? zl(min90) : '—'}</dd></div>
      <div><dt>Najwyższa</dt><dd>${zl(it.max)}</dd></div>
    </dl>
  </div>
</div>
<h2 class="sec">Ceny w sklepach</h2>
<div class="box table-wrap"><table><thead><tr><th>Sklep</th><th>Cena</th><th>Dostępność</th><th>Najniższa</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>
${own.length ? `<h2 class="sec">Ostatnie zmiany</h2>${alertList(own, slugOf, root)}` : ''}`;
  return layout(opts, root, {
    title: `${it.title} — historia ceny, najniższa ${zl(it.min)}`,
    description: `Aktualna cena ${it.title}: ${zl(now.price)} (${it.best.shop}). Najniższa cena w historii: ${zl(it.min)}. Porównanie sklepów i wykres zmian ceny.`,
    path: `p/${it.slug}.html`, body,
    head: `<script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, '\\u003c')}</script>`,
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
  const catHref = (root: string, c?: string) => (c ? `${root}k/${slugify(c)}${ext}` : homeHref(root));

  const listing = (root: string, cat?: string) => {
    const its = items.filter((it) => !cat || it.category === cat);
    const ds = its.filter((it) => deals.get(it)).sort((a, b) => deals.get(b)!.score - deals.get(a)!.score);
    const tabs = `<nav class="tabs" aria-label="Kategorie"><a href="${catHref(root)}"${cat ? '' : ' aria-current="page"'}>Wszystkie</a>${cats.map((c) =>
      `<a href="${catHref(root, c)}"${c === cat ? ' aria-current="page"' : ''}>${catIcon(c)} ${esc(c)}</a>`).join('')}</nav>`;
    const dealsHtml = ds.length
      ? `<div class="sortbar" role="group" aria-label="Sortowanie"><button type="button" data-sort="score" aria-pressed="true">Największa obniżka</button><button type="button" data-sort="new" aria-pressed="false">Najświeższe</button></div>
<ul class="deals" id="deals">${ds.slice(0, cat ? ds.length : 40).map((it) => dealCard(it, deals.get(it)!, root)).join('\n')}</ul>${!cat && ds.length > 40 ? `<p class="note">Pokazano 40 z ${ds.length} okazji — więcej w kategoriach.</p>` : ''}`
      : `<p class="empty">${firstAt ? `Śledzimy ceny od ${fmtTime(firstAt).split(',')[0]}. ` : ''}Okazja pojawia się, gdy cena spadnie poniżej typowej z ostatnich dni. Kliknij „Obserwuj” przy produkcie, a powiadomimy Cię na stronie.</p>`;
    return `${tabs}
<h1>${cat ? `${catIcon(cat)} ${esc(cat)} — okazje` : esc(opts.title)}</h1>
<p class="sub">Aktualizacja: ${updated} · ${its.length} produktów · ${ds.length} ${ds.length === 1 ? 'okazja' : 'okazji'} teraz</p>
<form class="search" role="search" onsubmit="return false"><input type="search" id="q" placeholder="${cat ? `Szukaj w kategorii ${esc(cat)}…` : 'Szukaj na tej stronie…'}" aria-label="Szukaj produktu" autocomplete="off"></form>
<h2 class="sec">${ds.length ? 'Okazje teraz' : 'Brak okazji w tej chwili'}</h2>
${dealsHtml}
${cat
  ? `<h2 class="sec">Wszystkie produkty (${its.length})</h2>
<ul class="grid" data-search>
${its.map((it) => card(it, root)).join('\n')}
</ul>`
  : cats.map((c) => {
    const inCat = its.filter((it) => it.category === c);
    return `<h2 class="sec catsec"><span>${catIcon(c)} ${esc(c)}</span> <a href="${catHref(root, c)}">Wszystkie (${inCat.length}) →</a></h2>
<ul class="grid">
${inCat.slice(0, 8).map((it) => card(it, root)).join('\n')}
</ul>`;
  }).join('\n') + (its.some((it) => !it.category) ? `<h2 class="sec catsec"><span>${catIcon()} Pozostałe</span></h2>
<ul class="grid">
${its.filter((it) => !it.category).map((it) => card(it, root)).join('\n')}
</ul>` : '')}
<h2 class="sec">Ostatnie zmiany cen</h2>
${alertList(alerts.filter((a) => !cat || its.some((it) => it.offers.some((o) => o.product.id === a.product_id))).slice(0, 10), slugOf, root)}`;
  };

  out.set('index.html', layout(opts, '', {
    title: opts.title,
    description: `Okazje i historia cen: ${cats.join(', ') || 'produkty'}. Indeks okazji liczony z prawdziwej historii cen, porównanie sklepów, powiadomienia o spadkach.`,
    path: 'index.html', body: listing(''),
  }));
  for (const c of cats) {
    out.set(`k/${slugify(c)}.html`, layout(opts, '../', {
      title: `${c} — okazje i historia cen | ${opts.title}`,
      description: `Aktualne okazje w kategorii ${c}: ceny w sklepach, historia cen i indeks okazji.`,
      path: `k/${slugify(c)}.html`, body: listing('../', c),
    }));
  }
  for (const it of items) out.set(`p/${it.slug}.html`, productPage(it, opts, alerts, slugOf, nowMs));

  out.set('data/ceny.json', JSON.stringify({
    generatedAt: new Date(nowMs).toISOString(),
    products: Object.fromEntries(items.map((it) => [it.slug, { name: it.title, price: it.best.now.price, available: it.best.now.available, min: it.min, shop: it.best.shop }])),
  }));
  out.set('okazje.xml', rss(alerts, slugOf, opts));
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
${cats.map((c) => `<url><loc>${esc(`${opts.url}/k/${slugify(c)}${ext}`)}</loc><lastmod>${lastmod}</lastmod></url>`).join('\n')}
${items.map((it) => `<url><loc>${esc(productHref(`${opts.url}/`, it.slug))}</loc><lastmod>${it.best.now.at.slice(0, 10)}</lastmod></url>`).join('\n')}
</urlset>`);
    out.set('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${opts.url}/sitemap.xml\n`);
  }
  return out;
}

/** Zapis na dysk; index.html na końcu, żeby przy wysyłce odwiedzający nie trafił na niepełną wersję. */
export function writeSite(dir: string, files: Map<string, string>) {
  const order = [...files.keys()].sort((a, b) => Number(a === 'index.html') - Number(b === 'index.html'));
  for (const path of order) {
    const full = join(dir, path);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, files.get(path)!);
  }
}
