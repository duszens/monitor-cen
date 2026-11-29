import type { Alert, PricePoint, Product, Rules } from './types.ts';

const zl = (n: number) => n.toLocaleString('pl-PL', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' zł';
const DAY = 86_400_000;

/**
 * Porównuje nowy pomiar z historią (bez nowego pomiaru) i zwraca alerty.
 * Jeden pomiar może dać kilka powodów — wysyłamy najmocniejszy (kolejność w tablicy).
 */
export function evaluate(product: Product, prev: PricePoint[], now: PricePoint, rules: Rules): Alert[] {
  const alerts: Alert[] = [];
  const last = prev.at(-1);
  if (!last) return alerts; // pierwszy pomiar — nie ma z czym porównać
  const name = product.name;

  if (last.available === false && now.available === true) {
    alerts.push({ product, kind: 'back-in-stock', price: now.price, message: `✅ ${name} znowu dostępny — ${zl(now.price)}` });
  }
  if (now.available === false) return alerts;

  if (product.targetPrice != null && now.price <= product.targetPrice && last.price > product.targetPrice) {
    alerts.push({ product, kind: 'target', price: now.price, previous: last.price,
      message: `🎯 ${name}: ${zl(now.price)} — osiągnięta cena docelowa (${zl(product.targetPrice)})` });
  }

  const dropPct = ((last.price - now.price) / last.price) * 100;
  if (dropPct >= rules.dropPercent) {
    alerts.push({ product, kind: 'drop', price: now.price, previous: last.price,
      message: `📉 ${name}: ${zl(last.price)} → ${zl(now.price)} (−${Math.round(dropPct)}%)` });
  }

  const since = Date.parse(now.at) - rules.lowestDays * DAY;
  const window = prev.filter((p) => Date.parse(p.at) >= since);
  if (window.length >= rules.minHistory && now.price < Math.min(...window.map((p) => p.price))) {
    alerts.push({ product, kind: 'lowest', price: now.price, previous: last.price,
      message: `🔥 ${name}: ${zl(now.price)} — najniższa cena od ${rules.lowestDays} dni` });
  }
  return alerts;
}

export const KIND_PRIORITY: Alert['kind'][] = ['target', 'lowest', 'drop', 'back-in-stock'];

export function strongest(alerts: Alert[]): Alert | undefined {
  return [...alerts].sort((a, b) => KIND_PRIORITY.indexOf(a.kind) - KIND_PRIORITY.indexOf(b.kind))[0];
}

export function affiliateLink(p: Product): string {
  return p.affiliateUrl ? p.affiliateUrl.replace('{url}', encodeURIComponent(p.url)) : p.url;
}
