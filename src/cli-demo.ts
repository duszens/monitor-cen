import { staticAssets } from './brand.ts';
import { rmSync } from 'node:fs';
import { config } from './config.ts';
import { checkAll } from './check.ts';
import { openDb } from './db.ts';
import { buildSite, writeSite } from './site.ts';
import type { ProductsFile } from './types.ts';

/**
 * Demo bez internetu: 8 dni pomiarów z dwóch feedów partnerskich (Google Merchant XML, Ceneo XML)
 * i jednej strony produktu (schema.org). Pokazuje alerty i generuje stronę w out/demo/.
 */
const file: ProductsFile = {
  rules: { dropPercent: 10, lowestDays: 90, minHistory: 3 },
  targets: { 'lego-10305': 1199 },
  feeds: [
    { id: 'klocki', shop: 'Klocki.example', url: 'feed-a', format: 'google', groupPattern: '\\b(\\d{5})\\b', groupPrefix: 'lego-', filter: { brand: 'LEGO' }, category: 'LEGO' },
    { id: 'zabawki', shop: 'Zabawki.example', url: 'feed-b', format: 'ceneo', groupPattern: '\\b(\\d{5})\\b', groupPrefix: 'lego-', filter: { titleIncludes: ['lego'] }, category: 'LEGO' },
  ],
  products: [
    { id: 'lego-75313-sklepc', group: 'lego-75313', name: 'LEGO Star Wars 75313 AT-AT', category: 'LEGO', shop: 'SklepC.example', url: 'https://sklep-c.example/75313' },
  ],
};

// Ceny dzień po dniu (ujemna = brak w magazynie)
const A = { '10305': [1499, 1499, 1449, 1449, 1399, 1399, 1349, 1189], '42143': [1799, 1799, 1799, 1599, 1599, 1649, 1649, 1649], '75313': [3599, 3599, 3549, 3549, 3549, 3499, 3499, 3499] };
const B = { '10305': [1529, 1519, 1519, 1499, 1499, 1479, 1479, 1479], '10316': [2199, 2199, -2199, -2199, 2099, 2099, 1899, 1899] };
const C = [3499, -3499, -3499, -3499, 3399, 3399, 3399, 2899];
const names: Record<string, string> = { '10305': 'LEGO Icons 10305 Zamek Lwiego Rycerza', '42143': 'LEGO Technic 42143 Ferrari Daytona SP3', '75313': 'LEGO Star Wars 75313 AT-AT', '10316': 'LEGO Icons 10316 Rivendell' };

const googleFeed = (day: number) => `<?xml version="1.0"?><rss xmlns:g="http://base.google.com/ns/1.0"><channel>
${Object.entries(A).map(([n, ps]) => `<item><g:id>${n}</g:id><g:title><![CDATA[${names[n]}]]></g:title><g:link>https://partner.example/klik?sklep=klocki&amp;p=${n}</g:link>
<g:price>${Math.abs(ps[0])}.00 PLN</g:price>${ps[day] !== ps[0] ? `<g:sale_price>${Math.abs(ps[day])}.00 PLN</g:sale_price>` : ''}<g:availability>${ps[day] > 0 ? 'in_stock' : 'out_of_stock'}</g:availability><g:brand>LEGO</g:brand></item>`).join('\n')}
<item><g:id>k1</g:id><g:title>Klocki konstrukcyjne 500 el.</g:title><g:link>https://partner.example/k1</g:link><g:price>99.00 PLN</g:price><g:brand>Inna</g:brand></item>
</channel></rss>`;
const ceneoFeed = (day: number) => `<?xml version="1.0" encoding="utf-8"?><offers version="1"><group name="other">
${Object.entries(B).map(([n, ps]) => `<o id="z-${n}" url="https://partner.example/klik?sklep=zabawki&amp;p=${n}" price="${Math.abs(ps[day]).toFixed(2)}" avail="${ps[day] > 0 ? 1 : 99}"><cat><![CDATA[Klocki]]></cat><name><![CDATA[${names[n]}]]></name></o>`).join('\n')}
</group></offers>`;
const page = (day: number) => `<script type="application/ld+json">{"@type":"Product","name":"AT-AT","offers":{"price":${Math.abs(C[day])},"priceCurrency":"PLN","availability":"https://schema.org/${C[day] > 0 ? 'InStock' : 'OutOfStock'}"}}</script>`;

const db = openDb(':memory:');
for (let day = 0; day < 8; day++) {
  console.log(`\n— Dzień ${day + 1} —`);
  const at = new Date(Date.UTC(2026, 10, 1 + day, 8)).toISOString();
  await checkAll(db, file, { feed: async (u) => (u === 'feed-a' ? googleFeed(day) : ceneoFeed(day)), page: async () => page(day) }, () => at);
}

rmSync('out/demo', { recursive: true, force: true });
const files = buildSite(db, file, { title: 'Okazje LEGO — demo monitora cen', now: new Date(Date.UTC(2026, 10, 8, 9)), demo: true, cleanUrls: config.cleanUrls });
writeSite('out/demo', files);
writeSite('out/demo', staticAssets());
console.log(`\nStrona: out/demo/index.html (${files.size} plików). Podgląd z działającym „Obserwuj”: npx serve out/demo  albo  python3 -m http.server -d out/demo`);
