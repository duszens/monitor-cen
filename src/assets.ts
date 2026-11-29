/** Wspólne pliki strony: style i skrypt obserwowania (powiadomienia w przeglądarce, bez konta i serwera). */

export const STYLE_CSS = `
/* Jeden, ciemny motyw (decyzja właściciela). Akcent morski — własny, nie z palety Peppera. */
:root { color-scheme:dark;
  --bg:#0a0e14; --card:#121823; --card2:#18202e; --text:#e6ebf3; --muted:#93a0b5; --line:#232d3d;
  --brand:#2dd4bf; --on-brand:#042f2e; --accent:#e11d48; --ok:#34d399; --soft:#0f2a2a;
  --s1:#2dd4bf; --s2:#60a5fa; --s3:#fbbf24; --s4:#f472b6; --s5:#a78bfa; }
* { box-sizing:border-box }
body { margin:0; font-family:system-ui,-apple-system,"Segoe UI",sans-serif; background:var(--bg); color:var(--text); line-height:1.45 }
a { color:inherit }
.wrap { max-width:1100px; margin:0 auto; padding:0 16px }
.top { border-bottom:1px solid var(--line); background:var(--card); position:sticky; top:0; z-index:5 }
.top .wrap { display:flex; align-items:center; justify-content:space-between; gap:12px; min-height:56px }
.brand { font-weight:800; text-decoration:none }
.bell { white-space:nowrap; flex:0 0 auto; position:relative; background:none; border:1px solid var(--line); color:var(--text); border-radius:999px; padding:6px 12px; cursor:pointer; font:inherit }
.bell b { background:var(--accent); color:#fff; border-radius:999px; padding:0 7px; margin-left:4px; font-size:.8rem }
.bell b:empty { display:none }
@media (max-width:480px) { .bell .lbl { display:none } .brand { font-size:.95rem } }
h1 { margin:24px 0 4px; font-size:clamp(1.5rem,4vw,2.1rem); line-height:1.15 }
h2.sec { margin:28px 0 10px; font-size:1.15rem }
.sub { color:var(--muted); margin:0 }
.grid { list-style:none; padding:0; margin:0; display:grid; grid-template-columns:repeat(auto-fill,minmax(230px,1fr)); gap:14px }
.card { background:var(--card); border:1px solid var(--line); border-radius:12px; padding:14px; display:flex; flex-direction:column; gap:6px; min-width:0 }
.card img { width:100%; aspect-ratio:4/3; object-fit:contain; background:#fff; border-radius:8px }
.card h3 { font-size:1rem; margin:0 } .card h3 a { text-decoration:none } .card h3 a:hover { text-decoration:underline }
.cat, .meta { color:var(--muted); font-size:.85rem; margin:0 }
.price { font-size:1.4rem; font-weight:750; margin:0; font-variant-numeric:tabular-nums }
.badge { font-size:.75rem; font-weight:600; background:var(--accent); color:#fff; border-radius:999px; padding:2px 8px; vertical-align:middle; white-space:nowrap }
.badge.low { background:var(--ok); color:#052e1f }
.spark { color:var(--brand) }
.actions { margin-top:auto; display:flex; gap:8px }
.btn { flex:1; text-align:center; background:var(--brand); color:var(--on-brand); padding:10px; border-radius:8px; text-decoration:none; font-weight:600; border:0; font:inherit; font-weight:600; cursor:pointer }
.btn.ghost { flex:0 0 auto; background:transparent; color:var(--text); border:1px solid var(--line) }
.btn.ghost[aria-pressed="true"] { border-color:var(--brand); color:var(--brand) }
.feed { list-style:none; padding:0; margin:0; display:grid; gap:8px }
.feed li { background:var(--card); border:1px solid var(--line); border-radius:10px; padding:10px 12px; display:flex; gap:10px; align-items:baseline; flex-wrap:wrap }
.feed time { color:var(--muted); font-size:.8rem; white-space:nowrap }
.feed a { text-decoration:none } .feed a:hover { text-decoration:underline }
.panel { position:fixed; top:64px; right:16px; left:16px; max-width:420px; margin-left:auto; max-height:70vh; overflow:auto; background:var(--card); border:1px solid var(--line);
  border-radius:12px; box-shadow:0 12px 40px rgba(0,0,0,.18); padding:14px; z-index:10 }
.panel[hidden] { display:none }
.panel h2 { font-size:1rem; margin:0 0 8px } .panel ul { list-style:none; margin:0; padding:0; display:grid; gap:8px }
.panel li { border:1px solid var(--line); border-radius:8px; padding:8px 10px; display:grid; gap:2px }
.panel li.hit { border-color:var(--brand); background:var(--soft) }
.panel .row { display:flex; justify-content:space-between; gap:8px; align-items:center }
.panel button { background:none; border:0; color:var(--muted); cursor:pointer; font:inherit; text-decoration:underline; padding:0 }
.toast { position:fixed; left:16px; right:16px; bottom:16px; max-width:460px; margin:0 auto; background:var(--card2); color:var(--text); border:1px solid var(--brand); border-radius:12px; padding:12px 14px;
  display:flex; gap:12px; align-items:center; justify-content:space-between; z-index:11; box-shadow:0 12px 40px rgba(0,0,0,.25) }
.toast[hidden] { display:none } .toast button { background:var(--brand); color:var(--on-brand); border:0; border-radius:8px; padding:6px 10px; font:inherit; font-weight:600; cursor:pointer; white-space:nowrap }
.hero { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1.2fr); gap:20px; align-items:start; margin-top:16px }
@media (max-width:760px) { .hero { grid-template-columns:1fr } }
.box { background:var(--card); border:1px solid var(--line); border-radius:12px; padding:16px; min-width:0 }
.box img { width:100%; max-height:320px; object-fit:contain; background:#fff; border-radius:8px }
.verdict { font-weight:600; margin:6px 0 0 } .verdict.good { color:var(--ok) } .verdict.bad { color:#fb7185 }
.stats { display:grid; grid-template-columns:repeat(auto-fit,minmax(130px,1fr)); gap:10px; margin:14px 0 0 }
.stats div { border:1px solid var(--line); border-radius:8px; padding:8px 10px } .stats dt { color:var(--muted); font-size:.8rem } .stats dd { margin:0; font-weight:700; font-variant-numeric:tabular-nums }
.chart { width:100%; height:auto; display:block } .chart text { fill:var(--muted); font-size:13px } .chart .grid line { stroke:var(--line) }
.legend { display:flex; flex-wrap:wrap; gap:6px 14px; margin:8px 0 0; padding:0; list-style:none; font-size:.85rem; color:var(--muted) }
.legend i { display:inline-block; width:12px; height:3px; border-radius:2px; vertical-align:middle; margin-right:6px }
.table-wrap { overflow-x:auto } table { width:100%; border-collapse:collapse; font-variant-numeric:tabular-nums }
th, td { text-align:left; padding:8px 6px; border-bottom:1px solid var(--line) } th { color:var(--muted); font-weight:600; font-size:.85rem }
.watchform { display:flex; gap:8px; flex-wrap:wrap; align-items:end; margin-top:14px }
.watchform label { display:grid; gap:4px; font-size:.85rem; color:var(--muted); flex:1; min-width:150px }
.watchform input { font:inherit; padding:9px 10px; border-radius:8px; border:1px solid var(--line); background:var(--bg); color:var(--text) }
.watchform .btn { flex:0 0 auto }
.note { color:var(--muted); font-size:.85rem; margin:8px 0 0 }
.demo { margin:16px 0 0; padding:10px 14px; border-radius:10px; border:1px dashed var(--brand); background:var(--soft); font-size:.9rem }
.tabs { display:flex; gap:6px; overflow-x:auto; padding:14px 0 2px; margin:0 -16px; padding-left:16px; padding-right:16px; scrollbar-width:none }
.tabs a { flex:0 0 auto; text-decoration:none; padding:7px 14px; border-radius:999px; border:1px solid var(--line); background:var(--card); font-size:.9rem; white-space:nowrap }
.tabs a[aria-current="page"] { background:var(--brand); color:var(--on-brand); border-color:var(--brand); font-weight:600 }
.sortbar { display:flex; gap:6px; margin:0 0 10px }
.sortbar button { font:inherit; font-size:.88rem; padding:6px 12px; border-radius:8px; border:1px solid var(--line); background:var(--card); color:var(--text); cursor:pointer }
.sortbar button[aria-pressed="true"] { border-color:var(--brand); color:var(--brand); font-weight:600 }
.deals { list-style:none; margin:0; padding:0; display:grid; gap:10px }
.deal { display:grid; grid-template-columns:96px minmax(0,1fr) auto; gap:14px; align-items:center; background:var(--card); border:1px solid var(--line); border-radius:12px; padding:12px }
.deal .thumb { width:96px; height:96px; border-radius:10px; background:var(--bg); display:grid; place-items:center; overflow:hidden; text-decoration:none; font-size:2.4rem }
.deal .thumb img { width:100%; height:100%; object-fit:contain; background:#fff }
.deal h3 { margin:2px 0; font-size:1.05rem; line-height:1.3 } .deal h3 a { text-decoration:none } .deal h3 a:hover { text-decoration:underline }
.drow { margin:0; font-size:.82rem; color:var(--muted) }
.dprice { margin:4px 0 0; display:flex; flex-wrap:wrap; gap:4px 10px; align-items:baseline }
.dprice b { font-size:1.35rem; color:var(--text); font-variant-numeric:tabular-nums } .dprice s { color:var(--muted); font-size:.9rem } .dprice .shop { font-size:.85rem; color:var(--muted) }
.deal .meta { margin-top:4px }
.deal .cta { display:flex; flex-direction:column; gap:8px; min-width:170px }
.deal .cta .btn { background:var(--brand); color:var(--on-brand) }
.deal .cta .btn.ghost { background:transparent; color:var(--text) } .deal .cta .btn.ghost[aria-pressed="true"] { color:var(--brand); border-color:var(--brand) }
.score { display:inline-flex; align-items:center; gap:6px; font-size:.8rem; color:var(--text) }
.score b { font-size:.95rem; font-variant-numeric:tabular-nums; min-width:1.6em }
.score i { width:54px; height:6px; border-radius:3px; background:var(--line); position:relative; overflow:hidden }
.score i::after { content:""; position:absolute; inset:0 auto 0 0; width:var(--v); background:var(--sc); border-radius:3px }
.score span { font-weight:600; color:var(--sc) }
.score.s-top { --sc:var(--ok) } .score.s-good { --sc:#22d3ee } .score.s-ok { --sc:var(--muted) }
@media (max-width:640px) {
  .deal { grid-template-columns:64px minmax(0,1fr); gap:10px }
  .deal .thumb { width:64px; height:64px; font-size:1.8rem }
  .deal .cta { grid-column:1 / -1; flex-direction:row; min-width:0 } .deal .cta .btn { flex:1 }
}
.search { margin:14px 0 0 } .search input { width:100%; max-width:460px; font:inherit; padding:10px 14px; border-radius:10px; border:1px solid var(--line); background:var(--card); color:var(--text) }
.search input:focus { outline:2px solid var(--brand); outline-offset:1px }
.catsec { display:flex; justify-content:space-between; align-items:baseline; gap:12px } .catsec a { font-size:.9rem; font-weight:600; color:var(--brand); text-decoration:none; white-space:nowrap }
.hidden-by-search { display:none !important }
.empty { background:var(--card); border:1px dashed var(--line); border-radius:12px; padding:16px; color:var(--muted); margin:0 }
footer { color:var(--muted); font-size:.8rem; padding:32px 0 }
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
        const row = document.createElement('div'); row.className = 'row';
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
      b.setAttribute('aria-pressed', String(on)); b.textContent = on ? '★ Obserwujesz' : '☆ Obserwuj';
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

  // sortowanie okazji: indeks / najświeższe
  const deals = document.getElementById('deals');
  document.querySelectorAll('[data-sort]').forEach((b) => b.addEventListener('click', () => {
    const key = b.dataset.sort;
    document.querySelectorAll('[data-sort]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    const items = [...deals.children];
    items.sort((a, c) => key === 'new' ? c.dataset.since.localeCompare(a.dataset.since) : Number(c.dataset.score) - Number(a.dataset.score));
    deals.append(...items);
  }));

  // wyszukiwanie na stronie (karty produktów i okazje), bez serwera
  const q = document.getElementById('q');
  if (q) q.addEventListener('input', () => {
    const words = q.value.toLocaleLowerCase('pl-PL').split(/\s+/).filter(Boolean);
    document.querySelectorAll('.card, .deal').forEach((el) => {
      const t = el.textContent.toLocaleLowerCase('pl-PL');
      el.classList.toggle('hidden-by-search', !words.every((w) => t.includes(w)));
    });
    document.querySelectorAll('.grid, .deals').forEach((ul) => {
      const sec = ul.previousElementSibling;
      const empty = ![...ul.children].some((li) => !li.classList.contains('hidden-by-search'));
      ul.classList.toggle('hidden-by-search', empty && words.length > 0);
      if (sec && sec.classList.contains('catsec')) sec.classList.toggle('hidden-by-search', empty && words.length > 0);
    });
  });

  sync(); render();
  fetch(ROOT + 'data/ceny.json', { cache: 'no-cache' }).then((r) => r.json()).then((d) => { prices = d.products || {}; render(); sync(); }).catch(() => {});
})();
`;
