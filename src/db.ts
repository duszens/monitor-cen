import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { Alert, Offer, PricePoint, Product } from './types.ts';

export function openDb(path: string) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS prices (
      product_id TEXT NOT NULL,
      at TEXT NOT NULL,
      price REAL NOT NULL,
      currency TEXT NOT NULL,
      available INTEGER,           -- 1/0/NULL (nieznana)
      PRIMARY KEY (product_id, at)
    );
    CREATE TABLE IF NOT EXISTS meta (
      product_id TEXT PRIMARY KEY,
      title TEXT,
      image TEXT,
      last_error TEXT,
      checked_at TEXT
    );
    -- produkty z feedów (te z products.json są w pliku)
    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      source TEXT NOT NULL,
      data TEXT NOT NULL,          -- JSON Product
      seen_at TEXT NOT NULL        -- ostatnio widziany w feedzie
    );
    -- historia alertów: sekcja „Ostatnie okazje” i kanał RSS
    CREATE TABLE IF NOT EXISTS alerts (
      at TEXT NOT NULL,
      product_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      price REAL NOT NULL,
      previous REAL,
      message TEXT NOT NULL,
      PRIMARY KEY (product_id, at)
    );
  `);
  // migracje: nowe kolumny w istniejących bazach (np. z cache GitHub Actions)
  const cols = new Set((db.prepare('PRAGMA table_info(prices)').all() as { name: string }[]).map((c) => c.name));
  if (!cols.has('lowest30')) db.exec('ALTER TABLE prices ADD COLUMN lowest30 REAL');  // Omnibus: najniższa z 30 dni wg sklepu
  if (!cols.has('strike')) db.exec('ALTER TABLE prices ADD COLUMN strike REAL');
  if (!cols.has('seller')) db.exec('ALTER TABLE prices ADD COLUMN seller TEXT');  // sprzedawca z marketplace (NULL = sam sklep)  // cena przekreślona wg sklepu
  return db;
}
export type Db = ReturnType<typeof openDb>;

export function history(db: Db, productId: string): PricePoint[] {
  const rows = db.prepare('SELECT at, price, available, lowest30, strike, seller FROM prices WHERE product_id = ? ORDER BY at').all(productId) as unknown as
    { at: string; price: number; available: number | null; lowest30: number | null; strike: number | null; seller: string | null }[];
  return rows.map((r) => ({ at: r.at, price: r.price, available: r.available == null ? null : r.available === 1, lowest30: r.lowest30, strike: r.strike, seller: r.seller }));
}

export function savePrice(db: Db, productId: string, offer: Offer, at = new Date().toISOString()) {
  db.prepare('INSERT OR REPLACE INTO prices (product_id, at, price, currency, available, lowest30, strike, seller) VALUES (?,?,?,?,?,?,?,?)')
    .run(productId, at, offer.price, offer.currency, offer.available == null ? null : offer.available ? 1 : 0, offer.lowest30 ?? null, offer.strike ?? null, offer.marketplace ? offer.seller ?? 'zewnętrzny sprzedawca' : null);
  db.prepare(`INSERT INTO meta (product_id, title, image, last_error, checked_at) VALUES (?,?,?,NULL,?)
    ON CONFLICT(product_id) DO UPDATE SET title = COALESCE(excluded.title, title), image = COALESCE(excluded.image, image),
    last_error = NULL, checked_at = excluded.checked_at`).run(productId, offer.name ?? null, offer.image ?? null, at);
}

export function saveError(db: Db, productId: string, error: string) {
  db.prepare(`INSERT INTO meta (product_id, last_error, checked_at) VALUES (?,?,?)
    ON CONFLICT(product_id) DO UPDATE SET last_error = excluded.last_error, checked_at = excluded.checked_at`)
    .run(productId, error, new Date().toISOString());
}

export function getMeta(db: Db, productId: string) {
  return db.prepare('SELECT * FROM meta WHERE product_id = ?').get(productId) as
    { title: string | null; image: string | null; last_error: string | null; checked_at: string } | undefined;
}

export function lastPoint(db: Db, productId: string): PricePoint | undefined {
  const r = db.prepare('SELECT at, price, available FROM prices WHERE product_id = ? ORDER BY at DESC LIMIT 1').get(productId) as
    { at: string; price: number; available: number | null } | undefined;
  return r && { at: r.at, price: r.price, available: r.available == null ? null : r.available === 1 };
}

export function upsertProduct(db: Db, p: Product, at = new Date().toISOString()) {
  db.prepare(`INSERT INTO products (id, source, data, seen_at) VALUES (?,?,?,?)
    ON CONFLICT(id) DO UPDATE SET data = excluded.data, seen_at = excluded.seen_at`)
    .run(p.id, p.source ?? 'page', JSON.stringify(p), at);
}

export function storedProducts(db: Db, source?: Product['source']): Product[] {
  const rows = (source
    ? db.prepare('SELECT data FROM products WHERE source = ? ORDER BY id').all(source)
    : db.prepare('SELECT data FROM products ORDER BY id').all()) as unknown as { data: string }[];
  return rows.map((r) => JSON.parse(r.data) as Product);
}

export function deleteProduct(db: Db, id: string) {
  db.prepare('DELETE FROM products WHERE id = ?').run(id);
}

export interface StoredAlert { at: string; product_id: string; kind: Alert['kind']; price: number; previous: number | null; message: string }

export function saveAlert(db: Db, a: Alert, at: string) {
  db.prepare('INSERT OR REPLACE INTO alerts VALUES (?,?,?,?,?,?)').run(at, a.product.id, a.kind, a.price, a.previous ?? null, a.message);
}

export function recentAlerts(db: Db, limit = 30): StoredAlert[] {
  return db.prepare('SELECT * FROM alerts ORDER BY at DESC, product_id LIMIT ?').all(limit) as unknown as StoredAlert[];
}
