export interface Product {
  id: string;
  name: string;
  url: string;
  /** Ten sam produkt w kilku sklepach — wspólna grupa (na stronie pokazujemy najtańszy). */
  group?: string;
  category?: string;
  /** Szablon linku partnerskiego; {url} zostanie zastąpione zakodowanym adresem produktu. */
  affiliateUrl?: string;
  /** Alert, gdy cena spadnie do tej kwoty lub niżej. */
  targetPrice?: number;
  /** Nazwa sklepu (na podstronie produktu). Domyślnie host z adresu. */
  shop?: string;
  /** Skąd bierzemy cenę: strona produktu (domyślnie) albo feed partnerski. */
  source?: 'page' | 'feed';
  image?: string;
}

/** Feed produktowy z sieci afiliacyjnej / od sklepu (XML lub CSV). */
export interface FeedSource {
  id: string;
  /** Nazwa sklepu, np. „Sklep X”. */
  shop: string;
  /** Adres http(s) albo ścieżka do pliku. */
  url: string;
  /** google = Google Merchant RSS/Atom (g:price…), ceneo = XML Ceneo (<o …>), csv = CSV z mapowaniem kolumn. */
  format: 'google' | 'ceneo' | 'csv';
  csv?: CsvMapping;
  /** Które pozycje feedu bierzemy (feedy mają tysiące produktów). Wszystkie warunki muszą pasować. */
  filter?: { brand?: string; titleIncludes?: string[]; titleExcludes?: string[]; ids?: string[]; maxItems?: number };
  /**
   * Jak łączyć ten sam produkt z różnych sklepów: wyrażenie regularne na nazwie (1. grupa = klucz),
   * np. "\\b(\\d{5})\\b" dla numeru zestawu LEGO. Bez dopasowania → EAN (gtin), a bez EAN → brak grupy.
   */
  groupPattern?: string;
  /** Prefiks klucza grupy, np. "lego-" → "lego-10305". */
  groupPrefix?: string;
  category?: string;
  /** Gdy linki w feedzie nie są jeszcze partnerskie: szablon z {url}. */
  affiliateUrl?: string;
}

export interface CsvMapping {
  delimiter?: string;
  /** Nazwy kolumn w nagłówku CSV. */
  columns: { id: string; title: string; link: string; price: string; salePrice?: string; availability?: string; image?: string; gtin?: string; brand?: string; currency?: string };
}

export interface FeedItem {
  id: string;
  title: string;
  link: string;
  price: number;
  currency: string;
  available: boolean | null;
  image?: string;
  gtin?: string;
  brand?: string;
}

export interface Rules {
  /** Alert przy spadku o co najmniej tyle % względem poprzedniej ceny. */
  dropPercent: number;
  /** Alert „najniższa cena od N dni”. */
  lowestDays: number;
  /** Ile pomiarów musi być w historii, zanim zaczniemy krzyczeć „najniższa”. */
  minHistory: number;
}

export interface ProductsFile {
  rules: Rules;
  /** Produkty czytane ze stron sklepów (schema.org). */
  products: Product[];
  /** Feedy partnerskie — główne źródło danych. */
  feeds?: FeedSource[];
  /** Ceny docelowe dla grup (np. {"lego-10305": 1199}) — działają też na produkty z feedów. */
  targets?: Record<string, number>;
}

export interface Offer {
  price: number;
  currency: string;
  available: boolean | null;
  name?: string;
  image?: string;
  source: 'json-ld' | 'microdata' | 'meta' | 'feed';
  /** Najniższa cena z 30 dni przed obniżką podana przez sklep (dyrektywa Omnibus) — tylko gdy sklep ją pokazuje. */
  lowest30?: number;
  /** Cena przekreślona pokazywana przez sklep (np. „było”). */
  strike?: number;
  /** Oferta zewnętrznego sprzedawcy (marketplace) — pokazujemy go i nie używamy tej ceny jako odniesienia. */
  marketplace?: boolean;
  seller?: string;
}

export interface PricePoint {
  at: string; // ISO
  price: number;
  available: boolean | null;
  /** Omnibus i cena przekreślona z tego pomiaru (gdy sklep je podał). */
  lowest30?: number | null;
  strike?: number | null;
  /** Zewnętrzny sprzedawca (marketplace), gdy to nie sam sklep. */
  seller?: string | null;
}

export interface Alert {
  product: Product;
  kind: 'drop' | 'target' | 'lowest' | 'back-in-stock';
  price: number;
  previous?: number;
  message: string;
}
