# Monitor Cen

Śledzi ceny i dostępność wybranych produktów w kilku sklepach. Zapisuje historię i generuje statyczną stronę z okazjami: podstrona każdego produktu ma wykres historii ceny, porównanie sklepów i linki partnerskie. Odwiedzający może obserwować produkty i dostaje powiadomienie **na stronie**, gdy cena spadnie.

**Źródła cen:**
1. **Feedy produktowe z sieci afiliacyjnych** (główne źródło): Google Merchant XML, XML Ceneo albo CSV. Są legalne i stabilne, zawierają linki partnerskie i nie wymagają pobierania stron sklepów.
2. **Strony produktów**: cena z danych schema.org (JSON-LD, microdata, meta). To uzupełnienie dla sklepów bez feedu.

## Szybki start

```bash
npm install
npm run demo     # symulacja 8 dni bez internetu: 2 feedy + 1 strona → alerty w konsoli + out/demo/
python3 -m http.server -d out/demo 8000   # podgląd z działającym „Obserwuj” (http://localhost:8000)
npm test         # 22 testy
```

Na prawdziwych danych:
```bash
cp .env.example .env                                  # tytuł i adres strony
cp config/products.example.json config/products.json  # feedy, produkty, ceny docelowe
npm run check    # pobierz feedy i ceny, zapisz historię i alerty
npm run site     # out/ — strona gotowa do wysłania na hosting
```

## Konfiguracja (`config/products.json`)
- **`feeds`**: `id`, `shop` (nazwa sklepu na stronie), `url` (http(s) albo ścieżka do pliku), `format` (`google` / `ceneo` / `csv` z mapowaniem kolumn w `csv.columns`).
  - `filter`: `brand`, `titleIncludes`, `titleExcludes`, `ids`, `maxItems`. Feedy mają tysiące pozycji, więc bierzemy tylko niszę.
  - `groupPattern` + `groupPrefix`: łączą ten sam produkt z różnych sklepów, np. `\\b(\\d{5})\\b` + `lego-` → `lego-10305`. Bez dopasowania produkty są łączone po EAN.
  - `affiliateUrl`: szablon z `{url}`, gdy linki w feedzie nie są jeszcze partnerskie.
- **`products`**: pojedyncze strony produktów (schema.org) z `group`, żeby dołączyć je do produktu z feedu.
- **`targets`**: ceny docelowe dla grup, np. `{"lego-10305": 1199}`.
- **`rules`**: progi alertów (niżej).

## Alerty i powiadomienia
| Alert | Kiedy |
|---|---|
| 🎯 cena docelowa | cena spadła do ceny z `targets` / `targetPrice` |
| 🔥 najniższa | najniższa cena od `lowestDays` dni (po zebraniu `minHistory` pomiarów) |
| 📉 spadek | spadek o ≥ `dropPercent`% względem poprzedniego pomiaru |
| ✅ powrót | produkt znowu dostępny |

- Dla jednego pomiaru zapisywany jest tylko najmocniejszy alert. Jeśli ten sam produkt jest w kilku sklepach, alert dostaje **tylko najtańsza oferta** (bez trzech alertów o tym samym zestawie).
- Alerty są pokazywane w sekcji **„Ostatnie okazje”** na stronie głównej i na podstronach, a także w kanale **RSS** `okazje.xml`, który można subskrybować bez konta.
- **„Obserwuj”**: odwiedzający klika przycisk przy produkcie (opcjonalnie ustawia cenę docelową na podstronie). Lista jest zapisana w jego przeglądarce (localStorage), bez konta i bez serwera. Przy kolejnej wizycie strona porównuje ceny z `data/ceny.json` i pokazuje powiadomienie oraz licznik przy 🔔. Ograniczenie: powiadomienie jest widoczne dopiero po wejściu na stronę.

## Strona (`npm run site`)
`index.html` (okazje + wszystkie produkty) · `p/<grupa>.html` (wykres ceny w każdym sklepie, najniższa 30/90 dni, ocena „czy to dobra cena”, tabela sklepów, JSON-LD `AggregateOffer`) · `okazje.xml` (RSS) · `data/ceny.json` · `sitemap.xml` i `robots.txt` (gdy ustawiony `SITE_URL`). Oferta bez nowego pomiaru od 7 dni (np. zniknęła z feedu) nie jest liczona jako najtańsza.

## Publikacja
**Cloudflare Pages (darmowo, jak stokradar)**: projekt `monitor-cen`, adres **https://monitor-cen.pages.dev**. Wrangler jest zalogowany na to samo konto.
```bash
npm run deploy        # check nie jest wołany: buduje out/site z bazy i publikuje (adresy bez .html)
npm run deploy:demo   # publikuje demo z banerem „dane przykładowe” (robots.txt blokuje indeksowanie)
```
Obecnie (29.11.2026) opublikowane jest **demo**. Po podpięciu prawdziwych feedów `npm run check && npm run deploy` (albo automat) zastąpi je prawdziwą stroną. Własną domenę dodajesz w panelu Cloudflare: Pages → monitor-cen → Custom domains.

Alternatywa: zwykły hosting przez FTP (seohost). `npm run site` z `CLEAN_URLS=0` daje linki z `.html`, które działają na Apache.

### Automat (`.github/workflows/publikacja.yml`)
Co 4 godziny: testy → `check` → `site` → publikacja. Historia cen jest przenoszona między uruchomieniami w cache Actions, a dodatkowo zapisywana jako artefakt na 30 dni.
1. Wypchnij repozytorium na GitHub (najlepiej prywatne) razem z `config/products.json`. Bez tego pliku automat kończy się bez błędu i nic nie robi.
2. Sekrety dla **Cloudflare**: `CLOUDFLARE_API_TOKEN` (Account → Cloudflare Pages → Edit) i `CLOUDFLARE_ACCOUNT_ID`. Dla **FTP**: `FTP_SERVER`, `FTP_USERNAME`, `FTP_PASSWORD`, `FTP_DIR`. Jeśli ustawione są oba, wygrywa Cloudflare.
3. Zmienne `SITE_URL` (np. `https://monitor-cen.pages.dev`) i `SITE_TITLE`.

### Zasady pobierania stron (wbudowane)
- przestrzega `robots.txt` (`src/robots.ts`), a strony zabronione są pomijane,
- przerwa między zapytaniami do jednego sklepu (`HOST_DELAY_MS`, domyślnie 5 s),
- przedstawia się jako `MonitorCenBot` i **nie obchodzi blokad**. Jeśli sklep blokuje boty (np. lego.com zwraca 403), korzystamy z feedu partnerskiego.

## Biznes

**Jak zarabia:**
1. **Prowizje partnerskie** (główne źródło): link „Zobacz w sklepie” → sklep płaci 2–8% od zakupu. Zestaw LEGO za 1 300 zł daje ok. 30–100 zł prowizji.
2. **SEO**: podstrony „LEGO 10305 historia ceny” przyciągają ruch z wyszukiwarki, a „Obserwuj” i RSS sprowadzają ludzi z powrotem.
3. Później: reklamy na stronie przy większym ruchu i powiadomienia push lub e-mail (wymagają backendu).

**Jak wybrać niszę.** Wszystkie warunki muszą być spełnione:
- drogie produkty (wyższa prowizja), których cena **mocno się waha** (promocje),
- kupujący to „łowcy okazji”, którzy chętnie obserwują ceny,
- sklepy mają program partnerski lub feed produktowy,
- ograniczony katalog (dziesiątki lub setki produktów, nie miliony).

| Nisza | Zalety | Ryzyka |
|---|---|---|
| **LEGO (dla dorosłych)** ⭐ | duże wahania cen, kolekcjonerzy, wycofywane zestawy | duża konkurencja porównywarek |
| Ekspresy do kawy, roboty sprzątające | drogie, częste promocje | mniej „emocji” |
| Sprzęt outdoor/rowerowy (części) | pasjonaci, wysoka lojalność | rozproszone sklepy |
| Karty graficzne / konsole | ogromny popyt na alerty dostępności | ceny i stany zmieniają się bardzo szybko |

**Pierwsze kroki:** wybierz niszę → zapisz się do sieci afiliacyjnych działających w Polsce (sprawdź, które sklepy z niszy w nich są) → wpisz ich feedy do `products.json` → uruchom automat → publikuj okazje w grupach hobbystów (zgodnie z regulaminem grup).

## Plan rozwoju
- [x] Silnik: odczyt ceny (JSON-LD / microdata / meta), robots.txt, historia (SQLite), alerty, strona z okazjami, demo, testy
- [x] Import feedów partnerskich (Google XML, Ceneo XML, CSV), łączenie sklepów po numerze lub EAN, alert tylko dla najtańszej oferty
- [x] Podstrony produktów z wykresem historii ceny, JSON-LD, sitemap, RSS z okazjami
- [x] Powiadomienia na stronie: „Obserwuj” z ceną docelową (localStorage), zamiast Telegrama
- [x] Automat (GitHub Actions) + publikacja na Cloudflare Pages (darmowo) lub przez FTP
- [x] Demo online: https://monitor-cen.pages.dev
- [ ] **Do zrobienia przez właściciela:** wybór sieci afiliacyjnych i feedów, repozytorium na GitHubie i sekrety Cloudflare, opcjonalnie własna domena
- [ ] Opcjonalnie: powiadomienia push lub e-mail, gdy strona jest zamknięta (wymaga backendu, np. PHP + MySQL na seohost)

## Prawo
- Ceny i nazwy produktów to fakty, ale **regulaminy sklepów** mogą zabraniać automatycznego pobierania. Przed dodaniem sklepu sprawdź regulamin i robots.txt albo korzystaj z feedów partnerskich.
- Nie kopiuj opisów ani zdjęć produktów bez zgody (prawo autorskie). Feedy partnerskie zwykle na to pozwalają.
- Linki partnerskie oznaczaj jako reklamowe (na stronie jest to w stopce i `rel="sponsored"`).
