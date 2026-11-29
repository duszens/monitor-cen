import { staticAssets } from './brand.ts';
import { config } from './config.ts';
import { openDb } from './db.ts';
import { loadProducts } from './load.ts';
import { buildSite, writeSite } from './site.ts';

const files = buildSite(openDb(config.dbPath), loadProducts(), { title: config.siteTitle, url: config.siteUrl || undefined, cleanUrls: config.cleanUrls });
writeSite(config.outDir, files);
writeSite(config.outDir, staticAssets());
console.log(`Zapisano ${files.size} plików w ${config.outDir}/ (podstron produktów: ${[...files.keys()].filter((k) => k.startsWith('p/')).length})`);
if (!config.siteUrl) console.log('Uwaga: brak SITE_URL — pominięto sitemap.xml i robots.txt.');
