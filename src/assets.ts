import { FONT_CSS } from './brand.ts';
/** Wspólne pliki strony: style i skrypt obserwowania (powiadomienia w przeglądarce, bez konta i serwera). */

export const STYLE_CSS = FONT_CSS + `
/* Monitor cen — jeden ciemny motyw. Tło granatowo-łupkowe, akcent morski (znak), kolory kategorii jako informacja. */
:root { color-scheme:dark;
  --ink:#0f1724; --panel:#162131; --panel-2:#1c2a3e; --line:#26364d; --line-2:#33465f;
  --text:#e9eef6; --muted:#9aa8bc; --faint:#6f7f96;
  --brand:#3dd6c0; --on-brand:#06302b; --ok:#4cd9a0; --drop:#ff6b81; --on-drop:#2b0711; --warn:#ffb86b;
  --c-lego:#ffcf4a; --c-elektronika:#6aa8ff; --c-agd:#f28ab8; --c-gry-i-konsole:#a98bff; --c-inne:#9aa8bc;
  --s1:#3dd6c0; --s2:#6aa8ff; --s3:#ffcf4a; --s4:#f28ab8; --s5:#a98bff;
  --display:'Bricolage Grotesque', 'Onest', system-ui, sans-serif;
  --body:'Onest', system-ui, -apple-system, 'Segoe UI', sans-serif;
  --r:14px; --r-sm:9px; }
* { box-sizing:border-box }
[hidden] { display:none !important }
html { -webkit-text-size-adjust:100% }
body { margin:0; font-family:var(--body); font-size:16px; line-height:1.5; background:var(--ink); color:var(--text);
  font-feature-settings:'tnum' 1; -webkit-font-smoothing:antialiased }
a { color:inherit }
:focus-visible { outline:2px solid var(--brand); outline-offset:2px; border-radius:4px }
.wrap { max-width:1120px; margin:0 auto; padding:0 16px }
h1, h2, h3 { font-family:var(--display); font-weight:700; letter-spacing:-.015em; line-height:1.15; margin:0 }
h1 { font-size:clamp(1.9rem, 4.6vw, 2.6rem) }
.note, .meta { color:var(--muted); font-size:.875rem; margin:0 }

/* nagłówek */
.top { position:sticky; top:0; z-index:5; background:rgba(15,23,36,.92); backdrop-filter:blur(10px); border-bottom:1px solid var(--line) }
.top .bar { display:flex; align-items:center; gap:14px; min-height:58px }
.brand { display:flex; align-items:center; gap:10px; text-decoration:none; font-family:var(--display); font-weight:750; font-size:1.15rem; letter-spacing:-.02em; white-space:nowrap }
.brand .logo { flex:0 0 auto }
.tabs { display:flex; gap:4px; overflow-x:auto; scrollbar-width:none; flex:1; min-width:0 }
.tabs::-webkit-scrollbar { display:none }
.tabs a { flex:0 0 auto; display:flex; align-items:center; gap:7px; text-decoration:none; padding:6px 11px 6px 7px; border-radius:999px; color:var(--muted); font-size:.92rem; font-weight:550 }
.tabs a:hover { color:var(--text); background:var(--panel) }
.tabs a[aria-current="page"] { color:var(--text); background:var(--panel-2); box-shadow:inset 0 0 0 1px var(--line-2) }
.tabs a.all { padding-left:12px }
.tabn { font-size:.72rem; font-weight:700; background:var(--drop); color:var(--on-drop); border-radius:999px; padding:0 6px; margin-left:2px }
.chart .reflbl { fill:var(--warn); font-size:12px; font-weight:600 }
@media (max-width:520px) { .chart .reflbl { font-size:22px } }
.bell { flex:0 0 auto; display:flex; align-items:center; gap:7px; background:var(--panel); border:1px solid var(--line); color:var(--text); border-radius:999px; padding:7px 13px; cursor:pointer; font:inherit; font-size:.92rem; font-weight:550 }
.bell:hover { border-color:var(--line-2) }
.bell b { background:var(--drop); color:var(--on-drop); border-radius:999px; padding:0 7px; font-size:.78rem }
.bell b:empty { display:none }
@media (max-width:760px) {
  .top .bar { flex-wrap:wrap; gap:8px 12px; padding:8px 0 }
  .tabs { order:3; flex-basis:100% }
  .bell { margin-left:auto }
}
@media (max-width:420px) { .bell .lbl { display:none } }

/* ikony kategorii */
.ico { display:inline-grid; place-items:center; flex:0 0 auto; border-radius:var(--r-sm); color:var(--cat); background:color-mix(in srgb, var(--cat) 14%, var(--panel)); box-shadow:inset 0 0 0 1px color-mix(in srgb, var(--cat) 28%, transparent) }
.ico svg { width:60%; height:60% }
.ico-sm { width:24px; height:24px; border-radius:7px } .ico-md { width:46px; height:46px } .ico-lg { width:88px; height:88px; border-radius:var(--r) }
.c-lego { --cat:var(--c-lego) } .c-elektronika { --cat:var(--c-elektronika) } .c-agd { --cat:var(--c-agd) } .c-gry-i-konsole { --cat:var(--c-gry-i-konsole) } .c-inne { --cat:var(--c-inne) }

/* nagłówek strony głównej / kategorii */
.hero { padding:34px 0 8px; display:grid; grid-template-columns:minmax(0,1fr) auto; gap:20px 32px; align-items:end }
.hero h1 { max-width:16ch }
.hero .lead { color:var(--muted); font-size:1.05rem; max-width:56ch; margin:12px 0 0 }
.stats { display:flex; gap:22px; margin:0; padding:0; list-style:none }
.stats li { display:grid; gap:2px }
.stats b { font-family:var(--display); font-size:1.7rem; line-height:1; font-weight:700 }
.stats span { color:var(--muted); font-size:.82rem }
@media (max-width:760px) { .hero { grid-template-columns:1fr; padding-top:22px } .stats { gap:18px } .stats b { font-size:1.35rem } }
.search { margin:22px 0 0; position:relative; max-width:560px }
.search svg { position:absolute; left:14px; top:50%; translate:0 -50%; color:var(--faint); pointer-events:none }
.search input { width:100%; font:inherit; font-size:1rem; padding:13px 16px 13px 44px; border-radius:12px; border:1px solid var(--line); background:var(--panel); color:var(--text) }
.search input::placeholder { color:var(--faint) }
.search input:focus { outline:none; border-color:var(--brand); box-shadow:0 0 0 3px color-mix(in srgb, var(--brand) 25%, transparent) }
.updated { color:var(--faint); font-size:.82rem; margin:10px 0 0 }

/* sekcje */
.sec { display:flex; align-items:baseline; justify-content:space-between; gap:12px; margin:40px 0 12px }
.sec h2 { font-size:1.35rem; display:flex; align-items:center; gap:10px }
.sec a { color:var(--brand); font-weight:600; font-size:.92rem; text-decoration:none; white-space:nowrap }
.sec a:hover { text-decoration:underline }

/* lista produktów — tablica cen */
.rows { list-style:none; margin:0; padding:0; border:1px solid var(--line); border-radius:var(--r); overflow:hidden; background:var(--panel) }
.row { display:grid; grid-template-columns:46px minmax(0,1fr) 120px 128px auto; gap:14px; align-items:center; padding:12px 14px; border-top:1px solid var(--line); position:relative }
.row:first-child { border-top:0 }
.row:hover { background:var(--panel-2) }
.row h3 { font-family:var(--body); font-size:1rem; font-weight:600; letter-spacing:0; line-height:1.3 }
.row h3 a { text-decoration:none } .row h3 a::after { content:''; position:absolute; inset:0 }
.row .sub { display:flex; flex-wrap:wrap; gap:2px 12px; color:var(--muted); font-size:.84rem; margin-top:3px }
.row .spark { color:var(--brand); width:120px; height:30px }
.row .pr { margin:0; text-align:right; font-weight:700; font-size:1.12rem; white-space:nowrap }
.row .pr small { display:block; font-weight:500; font-size:.78rem; color:var(--muted) }
.row .star { position:relative; z-index:1 }
.row.na .pr { color:var(--muted) }
@media (max-width:760px) {
  .row { grid-template-columns:40px minmax(0,1fr) auto; grid-template-rows:auto auto; gap:2px 12px; padding:12px }
  .row .ico-md { width:40px; height:40px; grid-row:1 / span 2; align-self:start }
  .row > div { grid-column:2; grid-row:1 }
  .row .spark { display:none }
  .row .star { grid-column:3; grid-row:1 / span 2; align-self:center }
  .row .pr { grid-column:2; grid-row:2; text-align:left; font-size:1.05rem; margin:4px 0 0 }
  .row .pr small { display:inline; margin-left:6px }
}

/* przyciski */
.btn { display:inline-flex; align-items:center; justify-content:center; gap:8px; text-decoration:none; font:inherit; font-weight:650; font-size:.95rem; padding:11px 18px; border-radius:11px; border:0; cursor:pointer; background:var(--brand); color:var(--on-brand) }
.btn:hover { filter:brightness(1.08) }
.btn.ghost { background:transparent; color:var(--text); box-shadow:inset 0 0 0 1px var(--line-2) }
.star { display:inline-grid; place-items:center; width:38px; height:38px; border-radius:10px; border:0; background:transparent; color:var(--faint); cursor:pointer; box-shadow:inset 0 0 0 1px var(--line) }
.star svg { width:19px; height:19px }
.star:hover { color:var(--text); box-shadow:inset 0 0 0 1px var(--line-2) }
.star[aria-pressed="true"] { color:var(--warn); box-shadow:inset 0 0 0 1px color-mix(in srgb, var(--warn) 45%, transparent) }
.star[aria-pressed="true"] svg { fill:currentColor }

/* plakietki i wskaźnik okazji */
.badge { display:inline-block; font-size:.76rem; font-weight:700; background:var(--drop); color:var(--on-drop); border-radius:6px; padding:1px 7px; white-space:nowrap }
.badge.low { background:var(--ok); color:#05291b }
.score { display:inline-flex; align-items:center; gap:7px; font-size:.82rem }
.score b { font-family:var(--display); font-size:1.05rem; min-width:1.5em }
.score i { width:56px; height:6px; border-radius:3px; background:var(--line-2); position:relative; overflow:hidden }
.score i::after { content:""; position:absolute; inset:0 auto 0 0; width:var(--v); background:var(--sc); border-radius:3px }
.score span { font-weight:650; color:var(--sc) }
.score.s-top { --sc:var(--ok) } .score.s-good { --sc:var(--brand) } .score.s-ok { --sc:var(--muted) }

/* pasek notowań */
.ticker { border-bottom:1px solid var(--line); background:var(--panel); overflow:hidden; position:relative }
.ticker::before, .ticker::after { content:''; position:absolute; top:0; bottom:0; width:40px; z-index:1; pointer-events:none }
.ticker::before { left:0; background:linear-gradient(90deg, var(--panel), transparent) } .ticker::after { right:0; background:linear-gradient(270deg, var(--panel), transparent) }
.ticker-track { display:flex; width:max-content; animation:tick 80s linear infinite }
.ticker:hover .ticker-track, .ticker:focus-within .ticker-track { animation-play-state:paused }
.ticker-set { display:flex }
.ticker a { display:flex; align-items:center; gap:8px; padding:9px 20px; text-decoration:none; white-space:nowrap; font-size:.88rem; border-right:1px solid var(--line) }
.ticker a span { color:var(--muted) } .ticker a b { font-weight:700 } .ticker a em { font-style:normal; font-weight:700; color:var(--drop) }
.ticker a:hover span { color:var(--text) }
@keyframes tick { to { transform:translateX(-50%) } }
@media (prefers-reduced-motion:reduce) { .ticker { overflow-x:auto } .ticker-track { animation:none } .ticker-set[aria-hidden] { display:none } }

/* hero z perełką dnia */
.hero.with-top { grid-template-columns:minmax(0,1.05fr) minmax(0,.95fr); align-items:start; gap:28px 40px }
.hero-main .stats { margin-top:22px }
.hero-main .search { margin-top:22px }
.hero-top { display:grid; gap:10px }
.kicker { margin:0; font-family:var(--display); font-weight:700; font-size:1rem; color:var(--warn); display:flex; align-items:center; gap:8px }
.kicker::before { content:''; width:8px; height:8px; border-radius:50%; background:var(--warn); box-shadow:0 0 0 4px color-mix(in srgb, var(--warn) 25%, transparent) }
@media (max-width:860px) { .hero.with-top { grid-template-columns:1fr } }

/* perełki */
.gems { display:grid; grid-template-columns:repeat(auto-fill, minmax(260px, 1fr)); gap:12px }
.gem { position:relative; display:flex; flex-direction:column; gap:10px; background:var(--panel); border:1px solid var(--line); border-radius:var(--r); padding:16px; min-width:0 }
.gem::before { content:''; position:absolute; inset:0 0 auto 0; height:3px; border-radius:var(--r) var(--r) 0 0; background:var(--cat) }
.gem-top { display:flex; align-items:center; justify-content:space-between; gap:12px }
.gem-pct { text-align:right; display:grid }
.gem-pct b { font-family:var(--display); font-size:2.2rem; line-height:1; color:var(--drop); letter-spacing:-.02em }
.gem-pct span { color:var(--muted); font-size:.82rem; margin-top:3px }
.gem h3 { font-family:var(--body); font-size:1.02rem; font-weight:650; letter-spacing:0; line-height:1.3 }
.gem h3 a { text-decoration:none; color:var(--text) } .gem h3 a:hover { text-decoration:underline }
.gem-price { margin:0; display:flex; flex-wrap:wrap; align-items:baseline; gap:4px 10px }
.gem-price b { font-family:var(--display); font-size:1.45rem; color:var(--text) }
.ref { color:var(--muted); font-size:.86rem } .ref s { text-decoration-thickness:1.5px }
.gem-cta { margin-top:auto; display:flex; gap:8px } .gem-cta .btn { flex:1; min-width:0; padding:10px 12px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; display:block; text-align:center }
.deals.collapsed > li:nth-child(n+21) { display:none }
.btn.more { width:100%; margin-top:10px }
.gem.lead { padding:22px; background:color-mix(in srgb, var(--cat) 7%, var(--panel)); border-color:color-mix(in srgb, var(--cat) 35%, var(--line)) }
.gem.lead .gem-pct b { font-size:3.4rem }
.gem.lead h3 { font-size:1.25rem }
.gem.lead .gem-price b { font-size:2rem }
.chips { display:flex; flex-wrap:wrap; gap:6px; margin:0 }
.chip { font-size:.74rem; font-weight:650; padding:3px 8px; border-radius:6px; background:var(--panel-2); color:var(--muted); box-shadow:inset 0 0 0 1px var(--line-2) }
.chip.k-history { color:var(--brand) } .chip.k-omnibus { color:var(--warn) } .chip.k-shops { color:var(--c-elektronika) }
.gemtag { font-size:.72rem; font-weight:750; color:#2b1a00; background:var(--warn); border-radius:5px; padding:1px 7px; margin-left:8px }

/* lista okazji z filtrami */
.count { font-family:var(--body); font-size:.85rem; font-weight:600; color:var(--muted); background:var(--panel-2); border-radius:999px; padding:2px 9px; margin-left:4px }
.filters { display:flex; flex-wrap:wrap; justify-content:space-between; gap:10px; margin:0 0 12px }
.fgroup { display:flex; flex-wrap:wrap; gap:6px; align-items:center }
.fchip { font:inherit; font-size:.86rem; font-weight:600; padding:7px 12px; border-radius:999px; border:0; background:var(--panel); color:var(--muted); box-shadow:inset 0 0 0 1px var(--line); cursor:pointer }
.fchip:hover { color:var(--text) }
.fchip[aria-pressed="true"] { background:var(--brand); color:var(--on-brand); box-shadow:none }
.fsel { display:flex; align-items:center; gap:7px; font-size:.84rem; color:var(--muted) }
.fsel select { font:inherit; font-size:.88rem; color:var(--text); background:var(--panel); border:1px solid var(--line); border-radius:9px; padding:6px 8px }
.deals { list-style:none; margin:0; padding:0; display:grid; gap:8px }
.deal { display:grid; grid-template-columns:46px minmax(0,1fr) auto; gap:14px; align-items:center; background:var(--panel); border:1px solid var(--line); border-left:3px solid var(--cat); border-radius:var(--r); padding:12px 14px }
.deal.is-gem { background:color-mix(in srgb, var(--warn) 4%, var(--panel)) }
.deal.filtered { display:none }
.deal.is-new, .gem.is-new { box-shadow:0 0 0 1px color-mix(in srgb, var(--brand) 55%, transparent) }
.deal.is-new h3 a::before, .gem.is-new h3 a::before { content:'Nowa'; font-size:.7rem; font-weight:750; color:var(--on-brand); background:var(--brand); border-radius:5px; padding:1px 6px; margin-right:8px; vertical-align:2px }
.newcount { font-size:.84rem; font-weight:650; color:var(--brand); margin-left:12px }
.deal h3 { font-family:var(--body); font-size:1rem; font-weight:650; letter-spacing:0; margin:4px 0 6px; line-height:1.3 } .deal h3 a { text-decoration:none } .deal h3 a:hover { text-decoration:underline }
.drow { display:flex; flex-wrap:wrap; align-items:center; gap:4px 12px; margin:0; font-size:.8rem; color:var(--muted) }
.dside { text-align:right; display:grid; gap:4px; justify-items:end }
.dprice { margin:0; display:flex; gap:8px; align-items:center } .dprice b { font-family:var(--display); font-size:1.35rem; line-height:1 }
.deal .cta { display:flex; gap:6px; margin-top:4px }
.btn.sm { padding:8px 12px; font-size:.86rem; border-radius:9px }
.star.sm { width:34px; height:34px }
@media (max-width:640px) {
  .deal { grid-template-columns:40px minmax(0,1fr); gap:8px 12px; padding:12px }
  .deal .ico-md { width:40px; height:40px; align-self:start }
  .dside { grid-column:1 / -1; text-align:left; justify-items:start; grid-template-columns:auto 1fr; align-items:center; gap:4px 12px }
  .dside .meta { grid-column:1 / -1; grid-row:2 } .deal .cta { grid-column:2; grid-row:1; justify-self:end; margin:0 }
}
.empty { display:flex; gap:14px; align-items:flex-start; background:var(--panel); border:1px dashed var(--line-2); border-radius:var(--r); padding:18px 20px; color:var(--muted); margin:0 }
.empty b { color:var(--text); display:block; margin-bottom:2px }

/* karty kategorii */
.catcards { display:grid; grid-template-columns:repeat(auto-fill, minmax(220px, 1fr)); gap:12px }
.catcard { display:grid; grid-template-columns:auto 1fr; gap:6px 12px; align-items:center; text-decoration:none; background:var(--panel); border:1px solid var(--line); border-radius:var(--r); padding:14px }
.catcard:hover { border-color:color-mix(in srgb, var(--cat) 50%, var(--line)) }
.catcard .ico { grid-row:1 / span 2 } .cn { font-family:var(--display); font-weight:700; font-size:1.1rem } .cs { color:var(--muted); font-size:.86rem } .cs b { color:var(--text) }
.cbar { grid-column:1 / -1; height:6px; border-radius:3px; background:var(--line-2); position:relative; overflow:hidden; margin-top:6px } .cbar i { position:absolute; inset:0 auto 0 0; width:var(--w); background:var(--cat); border-radius:3px }
.cb { grid-column:1 / -1; color:var(--muted); font-size:.84rem } .cb b { color:var(--drop) }

/* różnice między sklepami */
.gaps { list-style:none; margin:0; padding:0; border:1px solid var(--line); border-radius:var(--r); background:var(--panel); overflow:hidden }
.gaps li { display:grid; grid-template-columns:24px minmax(0,1.6fr) auto minmax(60px,1fr) auto auto; gap:12px; align-items:center; padding:11px 14px; border-top:1px solid var(--line); font-size:.9rem }
.gaps li:first-child { border-top:0 }
.gname { text-decoration:none; font-weight:600; overflow:hidden; text-overflow:ellipsis; white-space:nowrap } .gname:hover { text-decoration:underline }
.glo b { color:var(--ok) } .glo, .ghi { white-space:nowrap; color:var(--muted) }
.gbar { height:6px; border-radius:3px; background:var(--line-2); position:relative; overflow:hidden }
.gbar i { position:absolute; inset:0 auto 0 0; width:var(--w); background:linear-gradient(90deg, var(--ok), var(--drop)); border-radius:3px }
.gdiff { font-weight:750; color:var(--drop); white-space:nowrap }
@media (max-width:760px) { .gaps li { grid-template-columns:24px minmax(0,1fr) auto; } .gbar, .ghi { display:none } .glo { grid-column:2 } .gdiff { grid-row:1; grid-column:3 } }
.seller { color:var(--warn); font-size:.78rem }
/* porównanie sklepów (paski) */
.pbars { list-style:none; margin:0 0 12px; padding:14px 16px; display:grid; gap:10px; background:var(--panel); border:1px solid var(--line); border-radius:var(--r) }
.pbars li { display:grid; grid-template-columns:minmax(90px,160px) minmax(0,1fr) auto; gap:12px; align-items:center }
.pbn a { color:var(--text); font-weight:600; text-decoration:none } .pbn a:hover { color:var(--brand) }
.pbb { height:10px; border-radius:5px; background:var(--line); overflow:hidden } .pbb i { display:block; height:100%; width:var(--w); background:var(--line-2); border-radius:5px } .pbb i.best { background:var(--ok) }
.pbp { text-align:right; font-weight:700; white-space:nowrap } .pbp small { display:block; font-weight:500; color:var(--muted); font-size:.78rem }
@media (max-width:520px) { .pbars li { grid-template-columns:1fr auto } .pbb { grid-column:1 / -1; grid-row:2 } }
@media (max-width:640px) { .hero .lead { display:-webkit-box; -webkit-line-clamp:3; -webkit-box-orient:vertical; overflow:hidden } }
.linkbtn { background:none; border:0; padding:0; font:inherit; font-size:.9rem; font-weight:600; color:var(--brand); cursor:pointer }
.linkbtn:hover { text-decoration:underline }
.share { margin-top:14px }

/* podstrona: powody okazji */
.saveline { margin:12px 0 0; display:flex; flex-wrap:wrap; gap:6px 10px; align-items:center; font-weight:600 }
.reasons { list-style:none; margin:14px 0 0; padding:0; display:grid; gap:8px }
.reasons li { display:grid; gap:2px; padding:10px 12px; border-radius:10px; background:var(--panel-2); border-left:3px solid var(--brand) }
.reasons li.k-omnibus { border-color:var(--warn) } .reasons li.k-shops { border-color:var(--c-elektronika) }
.reasons b { font-size:.92rem } .reasons span { color:var(--muted); font-size:.85rem }

/* zmiany cen */
.feed { list-style:none; margin:0; padding:0; border-left:2px solid var(--line); margin-left:6px }
.feed li { position:relative; padding:6px 0 10px 18px; font-size:.94rem }
.feed li::before { content:''; position:absolute; left:-6px; top:12px; width:10px; height:10px; border-radius:50%; background:var(--ink); box-shadow:inset 0 0 0 2px var(--brand) }
.feed time { display:block; color:var(--faint); font-size:.8rem }
.feed a { text-decoration:none } .feed a:hover { text-decoration:underline }

/* podstrona produktu */
.crumbs { margin:22px 0 0; font-size:.9rem; color:var(--muted) } .crumbs a { color:var(--muted) } .crumbs a:hover { color:var(--text) }
.phead { display:grid; grid-template-columns:auto minmax(0,1fr); gap:18px; align-items:center; margin:14px 0 0 }
.phead h1 { font-size:clamp(1.5rem, 3.6vw, 2.15rem) }
.phead .meta { margin-top:6px }
.pgrid { display:grid; grid-template-columns:minmax(0,.85fr) minmax(0,1.15fr); gap:18px; margin-top:22px; align-items:start }
@media (max-width:820px) { .pgrid { grid-template-columns:1fr } .phead .ico-lg { width:64px; height:64px } }
.box { background:var(--panel); border:1px solid var(--line); border-radius:var(--r); padding:20px; min-width:0 }
.box h2 { font-size:1.15rem; margin-bottom:12px }
.bigprice { font-family:var(--display); font-size:2.6rem; font-weight:750; line-height:1; letter-spacing:-.02em; margin:0 }
.bigprice small { font-family:var(--body); font-size:.95rem; font-weight:500; color:var(--muted); letter-spacing:0; margin-left:6px }
.verdict { font-weight:600; margin:12px 0 0; padding:10px 12px; border-radius:10px; background:var(--panel-2) }
.verdict.good { color:var(--ok) } .verdict.bad { color:var(--drop) }
.box .btn { width:100%; margin-top:16px }
.watchform { display:flex; gap:8px; align-items:end; margin-top:18px; padding-top:16px; border-top:1px solid var(--line) }
.watchform label { display:grid; gap:5px; font-size:.86rem; color:var(--muted); flex:1; min-width:0 }
.watchform input { font:inherit; padding:10px 12px; border-radius:10px; border:1px solid var(--line-2); background:var(--ink); color:var(--text); width:100% }
.watchform input:focus { outline:none; border-color:var(--brand) }
.watchform .btn { width:auto; margin:0; flex:0 0 auto }
#watchstate { margin-top:8px }
.chart { width:100%; height:auto; display:block } .chart text { fill:var(--faint); font-size:13px; font-family:var(--body) } .chart .grid line { stroke:var(--line) }
@media (max-width:520px) { .chart text { font-size:24px } }
.legend { display:flex; flex-wrap:wrap; gap:6px 16px; margin:10px 0 0; padding:0; list-style:none; font-size:.85rem; color:var(--muted) }
.legend i { display:inline-block; width:14px; height:3px; border-radius:2px; vertical-align:middle; margin-right:7px }
.stats-p { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:1px; margin:16px 0 0; background:var(--line); border:1px solid var(--line); border-radius:12px; overflow:hidden }
.stats-p div { background:var(--panel); padding:10px 12px } .stats-p dt { color:var(--muted); font-size:.78rem } .stats-p dd { margin:2px 0 0; font-weight:700 }
@media (max-width:520px) { .stats-p { grid-template-columns:repeat(2,minmax(0,1fr)) } }
.table-wrap { overflow-x:auto; padding:6px 8px; position:relative }
@media (max-width:520px) { th:nth-child(4), td:nth-child(4) { display:none } th, td { padding:10px 6px } } table { width:100%; border-collapse:collapse }
th, td { text-align:left; padding:11px 10px; border-bottom:1px solid var(--line) } tr:last-child td { border-bottom:0 }
th { color:var(--faint); font-weight:600; font-size:.82rem } td.num { font-weight:700 } td a { color:var(--brand); font-weight:600; text-decoration:none; white-space:nowrap }

/* obserwowane: panel i powiadomienie */
.panel { position:fixed; top:66px; right:16px; left:16px; max-width:420px; margin-left:auto; max-height:72vh; overflow:auto; background:var(--panel-2); border:1px solid var(--line-2); border-radius:var(--r); box-shadow:0 20px 50px rgba(0,0,0,.45); padding:16px; z-index:10 }
.panel[hidden] { display:none }
.panel h2 { font-size:1.05rem; margin:0 0 10px } .panel ul { list-style:none; margin:0; padding:0; display:grid; gap:8px }
.panel li { border:1px solid var(--line-2); border-radius:10px; padding:9px 11px; display:grid; gap:3px; background:var(--panel) }
.panel li.hit { border-color:var(--brand); background:color-mix(in srgb, var(--brand) 9%, var(--panel)) }
.panel li a { font-weight:600; text-decoration:none }
.panel .row2 { display:flex; justify-content:space-between; gap:8px; align-items:center }
.panel button { background:none; border:0; color:var(--muted); cursor:pointer; font:inherit; font-size:.84rem; text-decoration:underline; padding:0 }
.toast { position:fixed; left:16px; right:16px; bottom:16px; max-width:480px; margin:0 auto; background:var(--panel-2); color:var(--text); border:1px solid var(--brand); border-radius:var(--r); padding:12px 14px; display:flex; gap:12px; align-items:center; justify-content:space-between; z-index:11; box-shadow:0 20px 50px rgba(0,0,0,.45) }
.toast[hidden] { display:none } .toast button { background:var(--brand); color:var(--on-brand); border:0; border-radius:8px; padding:6px 11px; font:inherit; font-weight:650; cursor:pointer; white-space:nowrap }
.toast button[data-close] { background:transparent; color:var(--muted) }
.demo { margin:16px 0 0; padding:10px 14px; border-radius:10px; border:1px dashed var(--brand); background:color-mix(in srgb, var(--brand) 8%, var(--panel)); font-size:.9rem }
.hidden-by-search { display:none !important }
.vh { position:absolute; width:1px; height:1px; overflow:hidden; clip:rect(0 0 0 0); white-space:nowrap }
.nores { display:none; color:var(--muted); margin:16px 0 0 } .nores.show { display:block }
#dnores { margin-top:10px }

.doc { max-width:72ch; padding:30px 0 10px } .doc h1 { margin-bottom:12px } .doc h2 { font-size:1.3rem; margin:30px 0 10px } .doc p { color:var(--muted); line-height:1.65 } .doc p b { color:var(--text) } .doc a { color:var(--brand) }
.kinds { display:grid; gap:10px; margin:0 } .kinds div { background:var(--panel); border:1px solid var(--line); border-left:3px solid var(--brand); border-radius:10px; padding:12px 14px }
.kinds .k-omnibus { border-left-color:var(--warn) } .kinds .k-shops { border-left-color:var(--c-elektronika) } .kinds dt { font-weight:700 } .kinds dd { margin:4px 0 0; color:var(--muted) }
.fnav { grid-column:1 / -1; display:flex; flex-wrap:wrap; gap:6px 18px } .fnav a { color:var(--text); text-decoration:none; font-weight:550 } .fnav a:hover { color:var(--brand) }
footer { margin-top:56px; border-top:1px solid var(--line); color:var(--faint); font-size:.84rem }
footer .wrap { display:grid; grid-template-columns:auto minmax(0,1fr); gap:14px 24px; padding-top:24px; padding-bottom:36px; align-items:start }
footer p { margin:0; max-width:70ch } footer a { color:var(--muted) }
@media (max-width:640px) { footer .wrap { grid-template-columns:1fr } }
@media (prefers-reduced-motion:reduce) { * { scroll-behavior:auto !important; transition:none !important } }
`;

/**
 * Obserwowanie w przeglądarce: lista w localStorage, ceny z data/ceny.json.
 * Przy wizycie porównuje aktualną cenę z celem użytkownika (albo z ceną z chwili dodania)
 * i pokazuje powiadomienie na stronie. Bez konta, bez wysyłania czegokolwiek na serwer.
 */
export const APP_JS = `
(() => {
  const ROOT = document.body.dataset.root || '';
  const EXT = document.body.dataset.ext ?? '.html';
  const KEY = 'monitor-cen:obserwowane';
  const fmt = (n) => n.toLocaleString('pl-PL', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' zł';
  const zl = (n) => n.toLocaleString('pl-PL', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' zł';
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { return {}; } };
  const save = (w) => { try { localStorage.setItem(KEY, JSON.stringify(w)); } catch {} };
  let watch = load(), prices = {};

  const bell = document.getElementById('bell'), panel = document.getElementById('panel'), toast = document.getElementById('toast');

  /** Powód powiadomienia albo null. Cel ustawiony → cena ≤ cel. Bez celu → spadek od ceny z chwili dodania. */
  function hit(slug) {
    const w = watch[slug], p = prices[slug];
    if (!w || !p || p.available === false) return null;
    if (w.target != null) return p.price <= w.target ? 'Cena docelowa osiągnięta: ' + zl(p.price) + ' (cel ' + zl(w.target) + ')' : null;
    return p.price < w.base ? 'Taniej o ' + zl(w.base - p.price) + ': ' + zl(p.price) + ' (było ' + zl(w.base) + ')' : null;
  }
  const isNew = (slug) => { const p = prices[slug]; return hit(slug) && watch[slug].seen !== p.price; };

  function render() {
    const slugs = Object.keys(watch);
    const hits = slugs.filter(hit), fresh = slugs.filter(isNew);
    if (bell) bell.querySelector('b').textContent = hits.length ? String(hits.length) : '';
    if (bell) bell.setAttribute('aria-label', 'Obserwowane: ' + slugs.length + (hits.length ? ', powiadomienia: ' + hits.length : ''));
    const list = panel && panel.querySelector('ul');
    if (list) {
      list.innerHTML = '';
      if (!slugs.length) list.innerHTML = '<li>Nic jeszcze nie obserwujesz. Kliknij „Obserwuj” przy produkcie — powiadomimy Cię tutaj, gdy stanieje.</li>';
      for (const s of slugs.sort((a, b) => !!hit(b) - !!hit(a))) {
        const w = watch[s], p = prices[s], h = hit(s);
        const li = document.createElement('li'); if (h) li.className = 'hit';
        const a = document.createElement('a'); a.href = ROOT + 'p/' + s + EXT; a.textContent = w.name;
        const info = document.createElement('span'); info.className = 'meta';
        info.textContent = h || ((p ? 'Teraz ' + zl(p.price) + (p.available === false ? ' (niedostępny)' : '') : 'Brak aktualnej ceny') + (w.target != null ? ' · cel ' + zl(w.target) : ''));
        const row = document.createElement('div'); row.className = 'row2';
        const rm = document.createElement('button'); rm.type = 'button'; rm.textContent = 'Przestań obserwować';
        rm.onclick = () => { delete watch[s]; save(watch); render(); sync(); };
        row.append(info, rm); li.append(a, row); list.append(li);
      }
    }
    if (toast) {
      if (fresh.length) {
        const s = fresh[0];
        toast.querySelector('span').textContent = '🔔 ' + watch[s].name + ' — ' + hit(s) + (fresh.length > 1 ? ' (+' + (fresh.length - 1) + ' więcej)' : '');
        toast.hidden = false;
      } else toast.hidden = true;
    }
  }

  function sync() {
    document.querySelectorAll('[data-watch]').forEach((b) => {
      const on = !!watch[b.dataset.watch];
      b.setAttribute('aria-pressed', String(on));
      if (b.classList.contains('star')) { const l = (on ? 'Przestań obserwować: ' : 'Obserwuj: ') + b.dataset.name; b.setAttribute('aria-label', l); b.title = on ? 'Obserwujesz — kliknij, aby przestać' : 'Obserwuj i dostań powiadomienie, gdy stanieje'; }
      else b.textContent = on ? 'Obserwujesz' : 'Obserwuj';
    });
    const form = document.getElementById('watchform');
    if (form) {
      const w = watch[form.dataset.slug];
      form.querySelector('[type=submit]').textContent = w ? 'Zapisz cel' : 'Obserwuj';
      document.getElementById('watchstate').textContent = w ? (w.target != null ? 'Obserwujesz z celem ' + zl(w.target) + '.' : 'Obserwujesz — powiadomimy o każdym spadku ceny.') : '';
      const inp = form.querySelector('input[name=cel]');
      if (w && w.target != null && document.activeElement !== inp) inp.value = String(w.target);
    }
  }

  function add(slug, name, price, target) {
    const p = prices[slug];
    watch[slug] = { name, base: p ? p.price : price, target: target ?? null, seen: null, added: new Date().toISOString() };
    save(watch); render(); sync();
  }

  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-watch]');
    if (!b) return;
    const s = b.dataset.watch;
    if (watch[s]) delete watch[s], save(watch), render(), sync();
    else add(s, b.dataset.name, Number(b.dataset.price), null);
  });
  const form = document.getElementById('watchform');
  if (form) form.addEventListener('submit', (e) => {
    e.preventDefault();
    const t = parseFloat(String(form.querySelector('input[name=cel]').value).replace(',', '.').replace(/\\s/g, ''));
    add(form.dataset.slug, form.dataset.name, Number(form.dataset.price), Number.isFinite(t) && t > 0 ? t : null);
  });
  if (bell) bell.onclick = () => { panel.hidden = !panel.hidden; bell.setAttribute('aria-expanded', String(!panel.hidden)); if (!panel.hidden) markSeen(); };
  function markSeen() { for (const s of Object.keys(watch)) if (isNew(s)) watch[s].seen = prices[s].price; save(watch); render(); }
  if (toast) {
    toast.querySelector('[data-open]').onclick = () => { panel.hidden = false; bell.setAttribute('aria-expanded', 'true'); markSeen(); };
    toast.querySelector('[data-close]').onclick = markSeen;
  }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && panel && !panel.hidden) { panel.hidden = true; bell.setAttribute('aria-expanded', 'false'); } });

  // czas względny („2 godz. temu”) — strona jest statyczna, więc liczymy w przeglądarce
  const rel = (iso) => {
    const m = Math.round((Date.now() - Date.parse(iso)) / 60000);
    if (!(m >= 0)) return null;
    if (m < 60) return m <= 1 ? 'przed chwilą' : m + ' min temu';
    const h = Math.round(m / 60); if (h < 24) return h + ' godz. temu';
    const d = Math.round(h / 24); return d === 1 ? 'wczoraj' : d + ' dni temu';
  };
  document.querySelectorAll('time[data-rel]').forEach((t) => { const r = rel(t.getAttribute('datetime')); if (r) { t.title = t.textContent; t.textContent = r; } });

  // filtry i sortowanie okazji (bez serwera)
  const deals = document.getElementById('deals');
  if (deals) {
    let kind = '';
    const fmin = document.getElementById('fmin'), fsort = document.getElementById('fsort');
    const more = document.getElementById('dmore');
    const expand = () => { deals.classList.remove('collapsed'); if (more) more.hidden = true; };
    if (more) more.addEventListener('click', expand);
    const apply = () => {
      expand();
      const min = Number(fmin.value) || 0, key = fsort.value, fc = document.getElementById('fcat'), cat = fc ? fc.value : '';
      const items = [...deals.children];
      items.sort((a, b) => key === 'new' ? b.dataset.since.localeCompare(a.dataset.since)
        : key === 'price' ? Number(a.dataset.price) - Number(b.dataset.price)
        : Number(b.dataset[key]) - Number(a.dataset[key]));
      deals.append(...items);
      let n = 0;
      for (const li of items) {
        const ok = Number(li.dataset.pct) >= min && (!kind || li.dataset.kinds.split(' ').includes(kind)) && (!cat || li.dataset.cat === cat);
        li.classList.toggle('filtered', !ok); if (ok) n++;
      }
      const c = document.getElementById('dcount'); if (c) c.textContent = String(n);
      document.getElementById('dnores').classList.toggle('show', n === 0);
    };
    document.querySelectorAll('.fchip').forEach((b) => b.addEventListener('click', () => {
      kind = b.dataset.kind;
      document.querySelectorAll('.fchip').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      apply();
    }));
    fmin.addEventListener('change', apply); fsort.addEventListener('change', apply);
    const fcat = document.getElementById('fcat'); if (fcat) fcat.addEventListener('change', apply);
  }

  // sortowanie listy produktów (kategorie, sklepy)
  const sortable = document.getElementById('sortable'), sortSel = document.querySelector('[data-sortrows]');
  if (sortable && sortSel) {
    const orig = [...sortable.children];
    sortSel.addEventListener('change', () => {
      const v = sortSel.value, desc = v.startsWith('-'), k = v.replace('-', '');
      const items = v ? [...orig].sort((a, b) => {
        const x = k === 'name' ? a.dataset.name.localeCompare(b.dataset.name, 'pl') : Number(a.dataset[k]) - Number(b.dataset[k]);
        return desc ? -x : x;
      }) : orig;
      sortable.append(...items);
    });
  }

  // nowe okazje od ostatniej wizyty (tylko w tej przeglądarce)
  const VKEY = 'monitor-cen:wizyta';
  let lastVisit = null; try { lastVisit = localStorage.getItem(VKEY); } catch {}
  if (lastVisit) {
    let n = 0;
    document.querySelectorAll('.deal[data-since], .gem[data-since]').forEach((el) => {
      if (el.dataset.since > lastVisit) { el.classList.add('is-new'); n += el.classList.contains('deal') ? 1 : 0; }
    });
    const h = document.querySelector('#okazje h2');
    if (n && h) { const b = document.createElement('span'); b.className = 'newcount'; b.textContent = n + (n === 1 ? ' nowa' : ' nowych') + ' od ostatniej wizyty'; h.after(b); }
  }
  // zapisz wizytę dopiero po chwili, żeby odświeżenie strony nie kasowało oznaczeń
  setTimeout(() => { try { localStorage.setItem(VKEY, new Date().toISOString()); } catch {} }, 8000);

  // ostatnio oglądane (tylko w tej przeglądarce)
  const RKEY = 'monitor-cen:ostatnio';
  const loadR = () => { try { return JSON.parse(localStorage.getItem(RKEY) || '[]') || []; } catch { return []; } };
  const saveR = (v) => { try { localStorage.setItem(RKEY, JSON.stringify(v)); } catch {} };
  const viewed = document.body.dataset.viewed;
  if (viewed) { try { const v = JSON.parse(viewed); saveR([v, ...loadR().filter((x) => x.slug !== v.slug)].slice(0, 8)); } catch {} }
  function renderRecent() {
    const box = document.getElementById('recent'), list = document.getElementById('recent-list');
    if (!box || !list) return;
    const r = loadR(); list.innerHTML = '';
    for (const v of r) {
      const p = prices[v.slug];
      const li = document.createElement('li'); li.className = 'row';
      const tpl = document.querySelector('.tabs .ico.c-' + v.cat) || document.querySelector('.tabs .ico');
      if (tpl) { const ico = tpl.cloneNode(true); ico.classList.replace('ico-sm', 'ico-md'); li.append(ico); }
      const d = document.createElement('div'); const h = document.createElement('h3'); const a = document.createElement('a');
      a.href = ROOT + 'p/' + v.slug + EXT; a.textContent = v.name; h.append(a); d.append(h);
      const sk = document.createElement('span'); sk.className = 'spark';
      const pr = document.createElement('p'); pr.className = 'pr'; pr.textContent = p ? fmt(p.price) : '–';
      li.append(d, sk, pr); list.append(li);
    }
    box.hidden = !r.length;
  }
  const rc = document.getElementById('recent-clear'); if (rc) rc.onclick = () => { saveR([]); renderRecent(); };

  // udostępnianie: natywne na telefonie, kopiowanie linku na komputerze
  document.querySelectorAll('[data-share]').forEach((b) => b.addEventListener('click', async () => {
    const data = { title: b.dataset.share, url: location.href };
    try {
      if (navigator.share) await navigator.share(data);
      else { await navigator.clipboard.writeText(location.href); b.textContent = 'Skopiowano link'; setTimeout(() => (b.textContent = 'Udostępnij'), 2000); }
    } catch {}
  }));

  // strona główna pokazuje po 8 produktów z kategorii: resztę wyników bierzemy z data/ceny.json
  function moreResults(words, visible) {
    const box = document.getElementById('more'), list = document.getElementById('more-list');
    if (!box || !list) return 0;
    list.innerHTML = '';
    if (!words.length || words.join('').length < 2) { box.hidden = true; return 0; }
    const found = Object.entries(prices).filter(([slug, p]) => !visible.has(slug) && words.every((w) => p.name.toLocaleLowerCase('pl-PL').includes(w))).slice(0, 40);
    for (const [slug, p] of found) {
      const li = document.createElement('li'); li.className = 'row' + (p.available === false ? ' na' : '');
      const tpl = document.querySelector('.tabs .ico.c-' + p.cat) || document.querySelector('.tabs .ico');
      if (tpl) { const ico = tpl.cloneNode(true); ico.classList.replace('ico-sm', 'ico-md'); li.append(ico); }
      const d = document.createElement('div'); const h = document.createElement('h3'); const a = document.createElement('a');
      a.href = ROOT + 'p/' + slug + EXT; a.textContent = p.name; h.append(a);
      const sub = document.createElement('div'); sub.className = 'sub'; const sp = document.createElement('span'); sp.textContent = 'najtaniej: ' + p.shop; sub.append(sp);
      d.append(h, sub);
      const sk = document.createElement('span'); sk.className = 'spark';
      const pr = document.createElement('p'); pr.className = 'pr'; pr.textContent = fmt(p.price);
      if (p.available === false) { const sm = document.createElement('small'); sm.textContent = 'niedostępny'; pr.append(sm); }
      const st = document.createElement('button'); st.type = 'button'; st.className = 'star'; st.dataset.watch = slug; st.dataset.name = p.name; st.dataset.price = String(p.price);
      st.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="m12 3.6 2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/></svg>';
      li.append(d, sk, pr, st); list.append(li);
    }
    box.hidden = !found.length; sync();
    return found.length;
  }

  // wyszukiwanie na stronie (karty produktów i okazje), bez serwera
  const q = document.getElementById('q');
  // skrót „/” — przejdź do wyszukiwarki
  document.addEventListener('keydown', (e) => {
    if (e.key === '/' && q && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); q.focus(); }
  });
  if (q) q.addEventListener('input', () => {
    const words = q.value.toLocaleLowerCase('pl-PL').split(/\s+/).filter(Boolean);
    let shown = 0;
    const visible = new Set();
    document.querySelectorAll('.rows:not(#more-list) > li, .deals > li').forEach((el) => {
      const t = el.textContent.toLocaleLowerCase('pl-PL');
      const hit = words.every((w) => t.includes(w));
      el.classList.toggle('hidden-by-search', !hit); if (hit) { shown++; const w = el.querySelector('[data-watch]'); if (w) visible.add(w.dataset.watch); }
    });
    shown += moreResults(words, visible);
    document.querySelectorAll('.rows:not(#more-list), .deals').forEach((ul) => {
      const empty = ![...ul.children].some((li) => !li.classList.contains('hidden-by-search'));
      const hide = empty && words.length > 0;
      ul.classList.toggle('hidden-by-search', hide);
      const sec = ul.closest('section'); if (sec) sec.classList.toggle('hidden-by-search', hide);
    });
    const nores = document.getElementById('nores');
    if (nores) { nores.classList.toggle('show', words.length > 0 && shown === 0); nores.textContent = 'Nic nie pasuje do „' + q.value + '” na tej stronie. Spróbuj krótszej nazwy albo innej kategorii.'; }
  });

  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register(ROOT + 'sw.js').catch(() => {});
  sync(); render(); renderRecent();
  fetch(ROOT + 'data/ceny.json', { cache: 'no-cache' }).then((r) => r.json()).then((d) => { prices = d.products || {}; render(); sync(); renderRecent(); }).catch(() => {});
})();
`;

/**
 * Service worker: zasoby (style, skrypt, fonty, ikony) z pamięci podręcznej, a strony i ceny
 * najpierw z sieci (zawsze świeże), z kopią na wypadek braku internetu.
 */
export const SW_JS = `const V = 'mc-__VERSION__';
self.addEventListener('install', (e) => { self.skipWaiting(); });
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;
  const asset = /\\/assets\\/|\\.(png|svg|woff2)$/.test(u.pathname);
  if (asset) {
    e.respondWith(caches.open(V).then((c) => c.match(r).then((hit) => hit || fetch(r).then((res) => { if (res.ok) c.put(r, res.clone()); return res; }))));
  } else {
    e.respondWith(fetch(r).then((res) => { if (res.ok) caches.open(V).then((c) => c.put(r, res.clone())); return res; }).catch(() => caches.match(r).then((hit) => hit || caches.match('./'))));
  }
});
`;
