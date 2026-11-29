import { existsSync, readFileSync } from 'node:fs';
import { config } from './config.ts';
import type { ProductsFile } from './types.ts';

export function loadProducts(): ProductsFile {
  const path = existsSync(config.productsPath) ? config.productsPath : 'config/products.example.json';
  if (path !== config.productsPath) console.log(`Brak ${config.productsPath} — używam przykładowego ${path} (adresy-atrapy)`);
  return JSON.parse(readFileSync(path, 'utf8')) as ProductsFile;
}
