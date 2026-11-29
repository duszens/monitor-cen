import { existsSync, readFileSync } from 'node:fs';

/** Minimalny loader .env (bez zależności). Zmienne środowiska mają pierwszeństwo. */
function loadEnv(path = '.env') {
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m || process.env[m[1]] !== undefined) continue;
    process.env[m[1]] = m[2].replace(/^"(.*)"$/, '$1');
  }
}
loadEnv();

const env = (k: string, d = '') => process.env[k] ?? d;

export const config = {
  dbPath: env('DB_PATH', 'data/ceny.db'),
  productsPath: env('PRODUCTS_PATH', 'config/products.json'),
  hostDelayMs: Number(env('HOST_DELAY_MS', '5000')),
  siteTitle: env('SITE_TITLE', 'Monitor cen'),
  siteUrl: env('SITE_URL', '').replace(/\/$/, ''),
  outDir: env('OUT_DIR', 'out/site'),
  /** 1 = adresy bez .html (Cloudflare Pages). Na zwykłym hostingu (FTP/Apache) zostaw 0. */
  cleanUrls: env('CLEAN_URLS', '0') === '1',
};
