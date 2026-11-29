import { checkAll } from './check.ts';
import { config } from './config.ts';
import { openDb } from './db.ts';
import { getFeed, politeGet } from './fetcher.ts';
import { loadProducts } from './load.ts';

const alerts = await checkAll(openDb(config.dbPath), loadProducts(), { page: politeGet, feed: getFeed });
console.log(`Gotowe. Nowych alertów: ${alerts.length}`);
