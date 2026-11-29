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
    offers.push({ product: p, title: p.name || meta?.title || p.id, image: p.image ?? meta?.image ?? null, shop: shopOf(p), hist, now, stale: false });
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
      best, min: Math.min(...ps), max: Math.max(...ps), allPoints,
    });
  }
  // najpierw największe okazje: odległość od najwyższej ceny w historii
  return items.sort((a, b) => b.max / b.best.now.price - a.max / a.best.now.price || a.title.localeCompare(b.title));
}

/** Najniższa cena w oknie dni (wszystkie sklepy). */
function minSince(points: PricePoint[], days: number, now: number): number | null {
  const ps = points.filter((p) => Date.parse(p.at) >= now - days * DAY).map((p) => p.price);
  return ps.length ? Math.min(...ps) : null;
}

/** Ocena ceny słowami — to, czego szuka „łowca okazji”. */
export function verdict(item: Item): { text: string; cls: 'good' | 'bad' | '' } {
  const price = item.best.now.price;
  if (item.allPoints.length < 3) return { text: 'Za mało pomiarów, żeby ocenić cenę.', cls: '' };
  if (price <= item.min) return { text: 'Najniższa cena w historii pomiarów.', cls: 'good' };
  if (price <= item.min * 1.05) return { text: `Blisko najniższej ceny (+${zl(price - item.min)}).`, cls: 'good' };
  const avg = item.allPoints.reduce((s, p) => s + p.price, 0) / item.allPoints.length;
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
<footer class="wrap">Ceny pobierane automatycznie z feedów partnerskich i stron sklepów; obowiązuje cena w sklepie. Linki „Do sklepu” są linkami partnerskimi (reklama) — kupując przez nie, wspierasz stronę bez dodatkowych kosztów. <a href="${root}okazje.xml">Okazje w RSS</a>.</footer>
<script src="${root}assets/app.js" defer></script>
</body></html>`;
}

const watchBtn = (it: Item) =>
  `<button class="btn ghost" type="button" data-watch="${esc(it.slug)}" data-name="${esc(it.title)}" data-price="${it.best.now.price}" aria-pressed="false">☆ Obserwuj</button>`;

function card(it: Item, root: string): string {
  const now = it.best.now;
  const off = it.max > now.price ? Math.round((1 - now.price / it.max) * 100) : 0;
  const isLowest = now.price <= it.min && it.allPoints.length > 2;
  const shops = it.offers.filter((o) => !o.stale).length;
  const href = productHref(root, it.slug);
  return `<li class="card">
  ${it.image ? `<img src="${esc(it.image)}" alt="" loading="lazy">` : ''}
  <h3><a href="${href}">${esc(it.title)}</a></h3>
  ${it.category ? `<p class="cat">${esc(it.category)}</p>` : ''}
  <p class="price">${zl(now.price)} ${off >= 5 ? `<span class="badge">−${off}%</span>` : ''} ${isLowest ? '<span class="badge low">najniższa</span>' : ''}</p>
  <p class="meta">min ${zl(it.min)} · max ${zl(it.max)}${shops > 1 ? ` · ${shops} sklepy, najtaniej: ${esc(it.best.shop)}` : ` · ${esc(it.best.shop)}`}${now.available === false ? ' · <b>niedostępny</b>' : ''}</p>
  ${sparkline(it.best.hist)}
  <div class="actions"><a class="btn" href="${esc(affiliateLink(it.best.product))}" rel="sponsored noopener" target="_blank">Do sklepu</a>${watchBtn(it)}</div>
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
  const slugOf = new Map<string, string>();
  for (const it of items) for (const o of it.offers) slugOf.set(o.product.id, it.slug);
  const alerts = recentAlerts(db, 40).filter((a) => slugOf.has(a.product_id));
  const out = new Map<string, string>();

  const cats = [...new Set(items.map((i) => i.category).filter(Boolean))] as string[];
  const updated = (opts.now ?? new Date()).toLocaleString('pl-PL', { timeZone: 'Europe/Warsaw' });
  out.set('index.html', layout(opts, '', {
    title: opts.title,
    description: `Aktualne ceny, historia i najlepsze okazje (${items.length} produktów${cats.length ? ': ' + cats.slice(0, 4).join(', ') : ''}) — aktualizowane automatycznie.`,
    path: 'index.html',
    body: `<h1>${esc(opts.title)}</h1>
<p class="sub">Aktualizacja: ${updated} · ${items.length} produktów · kliknij „Obserwuj”, a strona powiadomi Cię, gdy cena spadnie.</p>
<h2 class="sec">Ostatnie okazje</h2>
${alertList(alerts.slice(0, 8), slugOf, '')}
<h2 class="sec">Wszystkie produkty</h2>
<ul class="grid">
${items.map((it) => card(it, '')).join('\n')}
</ul>`,
  }));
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
