# Monitor Cen

Śledzi ceny i dostępność wybranych produktów w kilku sklepach (LEGO, elektronika, AGD, gry i konsole). Zapisuje historię i generuje statyczną stronę z okazjami: lista okazji z **indeksem okazji 0–100**, strony kategorii, podstrona każdego produktu ma wykres historii ceny, porównanie sklepów i linki partnerskie. Odwiedzający może obserwować produkty i dostaje powiadomienie **na stronie**, gdy cena spadnie.

**Źródła cen:**
1. **Feedy produktowe z sieci afiliacyjnych** (główne źródło): Google Merchant XML, XML Ceneo albo CSV. Są legalne i stabilne, zawierają linki partnerskie i nie wymagają pobierania stron sklepów.
2. **Strony produktów**: cena z danych schema.org (JSON-LD, microdata, meta). To uzupełnienie dla sklepów bez feedu.

## Szybki start

```bash
npm install
npm run demo     # symulacja 8 dni bez internetu: 2 feedy + 1 strona → alerty w konsoli + out/demo/
python3 -m http.server -d out/demo 8000   # podgląd z działającym „Obserwuj” (http://localhost:8000)
npm test         # 29 testów
```

Na prawdziwych danych:
```bash
cp .env.example .env                                  # tytuł i adres strony
cp config/products.example.json config/products.json  # feedy, produkty, ceny docelowe
npm run check    # pobierz feedy i ceny, zapisz historię i alerty
npm run site     # out/ — strona gotowa do wysłania na hosting
```

## Aktualne źródła (29.11.2026)
`config/products.json`: **701 produktów, 1051 ofert** z 6 sklepów: **MediaMarkt** (272), **Morele** (255), **Sferis** (240), **Planeta Klocków** (153), **Lantre** (128, Apple) i **Proline**. **210 produktów jest porównywanych w ≥ 2 sklepach** (103 w ≥ 3). MediaMarkt (272 strony) wyznacza czas przebiegu, a pozostałe sklepy idą równolegle i mają zapas. Każdy adres został sprawdzony: `robots.txt` pozwala, sklep odpowiada naszemu botowi, a cena jest w schema.org. Linki są zwykłe, bez prowizji, dopóki nie podepniesz programów partnerskich.
- **Odrzucone sklepy**, bo blokują boty (403): x-kom, al.to, Media Expert, Neonet, neo24, RTV Euro AGD, OleOle, Avans, electro.pl, cyfrowe.pl, Decathlon, Allegro, lego.com. **Vobis**: działa z komputera, ale z serwerów GitHub Actions zwraca 405 (blokada adresów serwerowych), więc został usunięty. Inne: Empik (brak ceny w danych), iStore (błąd TLS), Smyk (brak mapy XML), Kidsland (domena nieaktywna), Komputronik i Ultima (brak mapy strony), Muve (klucze cyfrowe, inny rodzaj produktu).
- **Odrzucone oferty:** produkt po ekspozycji oraz ceny zewnętrznych sprzedawców i zestawów, które wyglądałyby na „okazję”.
- **Dobór produktów** (29.11.2026): automatycznie z map stron sklepów (sitemap), czyli typów i popularnych marek, bez akcesoriów, outletu, ekspozycji, sprzętu poleasingowego i retro. Warianty kolorystyczne są skracane do jednego, a pierwszeństwo mają nowsze modele. LEGO: zestawy w ≥ 2 sklepach od 60 zł, łączone po numerze zestawu. Pozostałe kategorie są łączone między sklepami tylko przy mocnym dopasowaniu: rzadki kod modelu, ta sama marka i pamięć. Laptopów nie łączymy, bo ten sam procesor nie oznacza tego samego modelu. Oferta droższa > 1,4× od najtańszej w grupie wypada. Oferta z ceną > 1,8× najtańszej w grupie jest odrzucana jako prawdopodobny zewnętrzny sprzedawca.
- Dodając nowy produkt, sprawdź go przez `npm run check`. Przed rozwojem warto przejrzeć regulaminy sklepów (sekcja „Prawo”).

## Okazje i perełki
Okazja wymaga co najmniej jednego z trzech **uczciwych powodów** (szczegóły na stronie `/jak-liczymy`):

| Powód | Odniesienie | Próg | Na stronie |
|---|---|---|---|
| Spadek ceny | mediana najlepszej ceny z 30 dni przed obecną serią (nasza historia) | ≥ 3% | „zwykle: ~~X zł~~” |
| Promocja w sklepie | **najniższa cena z 30 dni przed obniżką podana przez sklep (Omnibus)**: MediaMarkt (`LOP`), Morele, Sferis; cena sugerowana producenta (RRP) jest pomijana | ≥ 3% | „najniższa z 30 dni wg sklepu: ~~X zł~~” |
| Taniej niż gdzie indziej | następna najtańsza oferta tego samego produktu u **samego sklepu** (oferty zewnętrznych sprzedawców nie są odniesieniem) | ≥ 8% | „w Sklepie Y: X zł” (bez przekreślenia) |

- **Indeks 0–100**: 3 pkt za 1% największej obniżki, +20 za najniższą cenę od 90 dni, +8 za każdy dodatkowy powód.
- **Perełka**: oszczędność ≥ 25% i ≥ 40 zł. Najmocniejsza jest „Perełką dnia” na górze strony.
- Ceny odniesienia są brane tylko z bloku **produktu z danej strony**, a nie z produktów polecanych (testy w `test/core.test.ts`).
- Oferty zewnętrznych sprzedawców MediaMarkt (marketplace) są pokazywane z podpisem „sprzedawca: …”.

## Funkcje strony
Pasek notowań z najnowszymi okazjami, Perełka dnia, siatka perełek, lista okazji z filtrami (powód, minimalna obniżka) i sortowaniem (indeks, %, zł, cena, świeżość), oznaczenie „Nowa” od ostatniej wizyty, karty kategorii, największe różnice między sklepami, ostatnio oglądane, wyszukiwarka po wszystkich produktach (skrót `/`), strony kategorii i sklepów (`/k/…`, `/s/…`) z sortowaniem. Na podstronie produktu: wykres z linią Omnibusa, powody okazji, tabela sklepów z ceną Omnibus, podobne okazje i udostępnianie. Dodatkowo: obserwowanie z powiadomieniem na stronie, RSS, `data/okazje.json`, PWA (instalacja na telefonie i podstawowe działanie bez sieci) i własna strona 404.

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

## Wygląd
- **Jeden ciemny motyw**: tło granatowo-łupkowe, akcent morski. Każda kategoria ma swój kolor (LEGO bursztyn, elektronika błękit, AGD malina, gry fiolet), używany w ikonach, zakładkach i kartach okazji.
- **Znak**: metka cenowa ze schodkową linią ceny w dół (`src/brand.ts`). Favicony PNG w `static/` są wyrenderowane z tego samego SVG.
- **Fonty**: Bricolage Grotesque (nagłówki) i Onest (tekst, cyfry tabelaryczne), licencja OFL. Są **hostowane u nas** z pakietów `@fontsource-variable/*`, bez Google Fonts, które w UE są problemem z RODO.
- **Bez zdjęć produktów** (decyzja właściciela, 29.11.2026): zdjęcia ze sklepów są chronione prawem autorskim. Zamiast nich są własne ikony kategorii. Zdjęcia mogą przyjść z licencjonowanych feedów partnerskich (pole `image`).
- Produkty są pokazane jako **tablica cen** (wiersz: ikona, nazwa, sklepy, historia, cena, ☆). Wyszukiwarka na stronie głównej przeszukuje wszystkie produkty (z `data/ceny.json`).

## Strona (`npm run site`)
`index.html` i `k/<kategoria>.html` (okazje + wszystkie produkty) · `p/<grupa>.html` (wykres ceny w każdym sklepie, najniższa 30/90 dni, ocena „czy to dobra cena”, tabela sklepów, JSON-LD `AggregateOffer`) · `okazje.xml` (RSS) · `data/ceny.json` · `sitemap.xml` i `robots.txt` (gdy ustawiony `SITE_URL`). Oferta bez nowego pomiaru od 7 dni (np. zniknęła z feedu) nie jest liczona jako najtańsza.

## Publikacja
**Cloudflare Pages (darmowo, jak stokradar)**: projekt `monitor-cen`, adres **https://monitor-cen.pages.dev**. Wrangler jest zalogowany na to samo konto.
```bash
npm run deploy        # check nie jest wołany: buduje out/site z bazy i publikuje (adresy bez .html)
npm run deploy:demo   # publikuje demo z banerem „dane przykładowe” (robots.txt blokuje indeksowanie)
```
Od 29.11.2026 opublikowana jest **prawdziwa strona** (ceny z MediaMarkt, Morele i Planety Klocków). Lokalnie: `npm run check && npm run deploy` (ustawienia w `.env`). Własną domenę dodajesz w panelu Cloudflare: Pages → monitor-cen → Custom domains.

Alternatywa: zwykły hosting przez FTP (seohost). `npm run site` z `CLEAN_URLS=0` daje linki z `.html`, które działają na Apache.

### Automat (`.github/workflows/publikacja.yml`)
Co 8 godzin: testy → `check` → `site` → publikacja. Sklepy są sprawdzane równolegle, każdy z własną kolejką i 4 s odstępu, co przy ~870 ofertach (najwięcej 272 na sklep) daje ~18 min na przebieg i ~1 700 z 2 000 darmowych minut/mies. Częściej: repozytorium publiczne (minuty bez limitu) albo mniej produktów. Historia cen jest przenoszona między uruchomieniami w cache Actions, a dodatkowo zapisywana jako artefakt na 30 dni.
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
- Nie kopiuj opisów ani zdjęć produktów bez zgody (prawo autorskie). **Strona nie pokazuje zdjęć pobranych ze stron sklepów**, tylko z feedów partnerskich (które zwykle na to pozwalają). Bez zdjęcia karta ma ikonę kategorii.
- Linki partnerskie oznaczaj jako reklamowe. Stopka informuje o reklamie tylko wtedy, gdy jakiś link jest partnerski; linki mają `rel="sponsored"`.
