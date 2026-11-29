/** Wspólne pliki strony: style i skrypt obserwowania (powiadomienia w przeglądarce, bez konta i serwera). */

export const STYLE_CSS = `
:root { --bg:#f6f7f9; --card:#fff; --text:#16181d; --muted:#5d6676; --accent:#e11d48; --ok:#047857; --line:#e4e7ec; --soft:#fff1f3;
  --s1:#e11d48; --s2:#2563eb; --s3:#d97706; --s4:#059669; --s5:#7c3aed; }
@media (prefers-color-scheme: dark) { :root { --bg:#0f1115; --card:#181b22; --text:#e8eaf0; --muted:#a3acbb; --line:#2a2f3a; --soft:#2a1419;
  --s1:#fb7185; --s2:#60a5fa; --s3:#fbbf24; --s4:#34d399; --s5:#a78bfa; } }
* { box-sizing:border-box }
body { margin:0; font-family:system-ui,-apple-system,"Segoe UI",sans-serif; background:var(--bg); color:var(--text); line-height:1.45 }
a { color:inherit }
.wrap { max-width:1100px; margin:0 auto; padding:0 16px }
.top { border-bottom:1px solid var(--line); background:var(--card) }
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
.badge.low { background:var(--ok) }
.spark { color:var(--accent) }
.actions { margin-top:auto; display:flex; gap:8px }
.btn { flex:1; text-align:center; background:var(--text); color:var(--bg); padding:10px; border-radius:8px; text-decoration:none; font-weight:600; border:0; font:inherit; font-weight:600; cursor:pointer }
.btn.ghost { flex:0 0 auto; background:transparent; color:var(--text); border:1px solid var(--line) }
.btn.ghost[aria-pressed="true"] { border-color:var(--accent); color:var(--accent) }
.feed { list-style:none; padding:0; margin:0; display:grid; gap:8px }
.feed li { background:var(--card); border:1px solid var(--line); border-radius:10px; padding:10px 12px; display:flex; gap:10px; align-items:baseline; flex-wrap:wrap }
.feed time { color:var(--muted); font-size:.8rem; white-space:nowrap }
.feed a { text-decoration:none } .feed a:hover { text-decoration:underline }
.panel { position:fixed; top:64px; right:16px; left:16px; max-width:420px; margin-left:auto; max-height:70vh; overflow:auto; background:var(--card); border:1px solid var(--line);
  border-radius:12px; box-shadow:0 12px 40px rgba(0,0,0,.18); padding:14px; z-index:10 }
.panel[hidden] { display:none }
.panel h2 { font-size:1rem; margin:0 0 8px } .panel ul { list-style:none; margin:0; padding:0; display:grid; gap:8px }
.panel li { border:1px solid var(--line); border-radius:8px; padding:8px 10px; display:grid; gap:2px }
.panel li.hit { border-color:var(--accent); background:var(--soft) }
.panel .row { display:flex; justify-content:space-between; gap:8px; align-items:center }
.panel button { background:none; border:0; color:var(--muted); cursor:pointer; font:inherit; text-decoration:underline; padding:0 }
.toast { position:fixed; left:16px; right:16px; bottom:16px; max-width:460px; margin:0 auto; background:var(--text); color:var(--bg); border-radius:12px; padding:12px 14px;
  display:flex; gap:12px; align-items:center; justify-content:space-between; z-index:11; box-shadow:0 12px 40px rgba(0,0,0,.25) }
.toast[hidden] { display:none } .toast button { background:var(--bg); color:var(--text); border:0; border-radius:8px; padding:6px 10px; font:inherit; font-weight:600; cursor:pointer; white-space:nowrap }
.hero { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1.2fr); gap:20px; align-items:start; margin-top:16px }
@media (max-width:760px) { .hero { grid-template-columns:1fr } }
.box { background:var(--card); border:1px solid var(--line); border-radius:12px; padding:16px; min-width:0 }
.box img { width:100%; max-height:320px; object-fit:contain; background:#fff; border-radius:8px }
.verdict { font-weight:600; margin:6px 0 0 } .verdict.good { color:var(--ok) } .verdict.bad { color:var(--accent) }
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
.demo { margin:16px 0 0; padding:10px 14px; border-radius:10px; border:1px dashed var(--accent); background:var(--soft); font-size:.9rem }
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

  sync(); render();
  fetch(ROOT + 'data/ceny.json', { cache: 'no-cache' }).then((r) => r.json()).then((d) => { prices = d.products || {}; render(); sync(); }).catch(() => {});
})();
`;
