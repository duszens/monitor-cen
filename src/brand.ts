import { existsSync, readFileSync } from 'node:fs';
import { slugify } from './feed.ts';

/**
 * Identyfikacja wizualna: znak (metka cenowa ze schodkową linią w dół — ten sam schodkowy wykres
 * co na podstronach), ikony kategorii (własne SVG, bez zdjęć i logotypów producentów), fonty.
 */

/** Znak: metka skierowana w lewo, otwór, schodkowa linia ceny w dół. */
export const LOGO_SVG = (size = 28) =>
  `<svg class="logo" width="${size}" height="${size}" viewBox="0 0 32 32" aria-hidden="true"><path d="M13 4h13a2 2 0 0 1 2 2v20a2 2 0 0 1-2 2H13L4 16z" fill="var(--brand)"/><circle cx="11" cy="16" r="2.2" fill="var(--ink)"/><path d="M16 9.5h3.5v5.5H23v5.5h2.5" fill="none" stroke="var(--ink)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

/** Favicona (samodzielny plik — kolory wpisane, bez zmiennych CSS). */
export const FAVICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#0f1724"/><path d="M13 5h12.5a2 2 0 0 1 2 2v18a2 2 0 0 1-2 2H13L4.5 16z" fill="#3dd6c0"/><circle cx="11" cy="16" r="2.2" fill="#0f1724"/><path d="M16 10h3.3v5.2h3.4v5.3h2.3" fill="none" stroke="#0f1724" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

const ICONS: Record<string, string> = {
  // ogólny klocek konstrukcyjny (bez logotypu)
  lego: '<rect x="3" y="10" width="18" height="10" rx="1.6"/><rect x="5.5" y="6" width="5" height="4" rx="1"/><rect x="13.5" y="6" width="5" height="4" rx="1"/>',
  elektronika: '<path d="M4 15v-2.5a8 8 0 0 1 16 0V15"/><rect x="3" y="14" width="4.5" height="6.5" rx="1.6"/><rect x="16.5" y="14" width="4.5" height="6.5" rx="1.6"/>',
  agd: '<rect x="5" y="3" width="14" height="18" rx="2.2"/><path d="M5 8h14"/><path d="M12 8v3"/><path d="M9 14h6v2.5a2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2z"/>',
  'gry-i-konsole': '<path d="M7.5 8h9a4 4 0 0 1 3.9 4.8l-.9 4.1a1.9 1.9 0 0 1-3.2.9L14.6 16H9.4l-1.7 1.8a1.9 1.9 0 0 1-3.2-.9l-.9-4.1A4 4 0 0 1 7.5 8z"/><path d="M8.5 10.8v3M7 12.3h3"/><circle cx="15.6" cy="11.6" r=".6" fill="currentColor"/><circle cx="17.2" cy="13.2" r=".6" fill="currentColor"/>',
  inne: '<path d="M11 3.5h7.5a2 2 0 0 1 2 2V13L12 21.5 3.5 13z" transform="rotate(0)"/><circle cx="15.5" cy="8.5" r="1.4"/>',
};

const known = (c?: string) => { const s = slugify(c ?? ''); return s in ICONS ? s : 'inne'; };

/** Ikona kategorii w kolorowym kafelku (kolor = kategoria, zdefiniowany w CSS jako .c-<kategoria>). */
export function catIcon(category: string | undefined, size: 'sm' | 'md' | 'lg' = 'md'): string {
  const k = known(category);
  return `<span class="ico ico-${size} c-${k}" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${ICONS[k]}</svg></span>`;
}
export const catClass = (category?: string) => `c-${known(category)}`;

/** Fonty (OFL, hostowane u nas — bez zewnętrznych zapytań do Google), favicony. */
const FONT_FILES: Record<string, string> = {
  'assets/fonts/onest-latin.woff2': '@fontsource-variable/onest/files/onest-latin-wght-normal.woff2',
  'assets/fonts/onest-latin-ext.woff2': '@fontsource-variable/onest/files/onest-latin-ext-wght-normal.woff2',
  'assets/fonts/bricolage-latin.woff2': '@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-wght-normal.woff2',
  'assets/fonts/bricolage-latin-ext.woff2': '@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-ext-wght-normal.woff2',
};

export function staticAssets(): Map<string, Buffer> {
  const out = new Map<string, Buffer>();
  for (const [to, from] of Object.entries(FONT_FILES)) {
    const p = new URL(`../node_modules/${from}`, import.meta.url);
    if (existsSync(p)) out.set(to, readFileSync(p));
    else console.warn(`Brak fontu ${from} — uruchom npm install (strona użyje fontu systemowego)`);
  }
  out.set('favicon.svg', Buffer.from(FAVICON_SVG));
  for (const f of ['favicon-32.png', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png']) {
    const p = new URL(`../static/${f}`, import.meta.url);
    if (existsSync(p)) out.set(f, readFileSync(p));
  }
  return out;
}

const RANGE_LATIN = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD';
const RANGE_EXT = 'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF';
export const FONT_CSS = ['onest', 'bricolage'].map((f) => {
  const fam = f === 'onest' ? 'Onest' : 'Bricolage Grotesque';
  return `@font-face { font-family:'${fam}'; font-style:normal; font-display:swap; font-weight:200 900; src:url(fonts/${f}-latin-ext.woff2) format('woff2'); unicode-range:${RANGE_EXT} }
@font-face { font-family:'${fam}'; font-style:normal; font-display:swap; font-weight:200 900; src:url(fonts/${f}-latin.woff2) format('woff2'); unicode-range:${RANGE_LATIN} }`;
}).join('\n');
