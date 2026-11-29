/** Szacunek dla robots.txt: nie pobieramy stron, których sklep sobie nie życzy. */
export const BOT_NAME = 'MonitorCenBot';
export const USER_AGENT = `Mozilla/5.0 (compatible; ${BOT_NAME}/0.1)`;

interface Group { agents: string[]; allow: string[]; disallow: string[] }

export function parseRobots(txt: string): Group[] {
  const groups: Group[] = [];
  let cur: Group | null = null;
  let lastWasAgent = false;
  for (const raw of txt.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, '').trim();
    const m = line.match(/^([a-z-]+)\s*:\s*(.*)$/i);
    if (!m) continue;
    const key = m[1].toLowerCase(), val = m[2].trim();
    if (key === 'user-agent') {
      if (!cur || !lastWasAgent) groups.push((cur = { agents: [], allow: [], disallow: [] }));
      cur.agents.push(val.toLowerCase());
      lastWasAgent = true;
      continue;
    }
    lastWasAgent = false;
    if (!cur) continue;
    if (key === 'disallow' && val) cur.disallow.push(val);
    if (key === 'allow' && val) cur.allow.push(val);
  }
  return groups;
}

const toRe = (rule: string) =>
  new RegExp('^' + rule.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\\\$$/, '$'));

/** Najdłuższa pasująca reguła wygrywa (jak u Google); remis → allow. */
export function isAllowed(groups: Group[], path: string, bot = BOT_NAME): boolean {
  const name = bot.toLowerCase();
  const g = groups.find((x) => x.agents.some((a) => a !== '*' && name.includes(a)))
    ?? groups.find((x) => x.agents.includes('*'));
  if (!g) return true;
  let best = { len: -1, allow: true };
  for (const r of g.allow) if (toRe(r).test(path) && r.length >= best.len) best = { len: r.length, allow: true };
  for (const r of g.disallow) if (toRe(r).test(path) && r.length > best.len) best = { len: r.length, allow: false };
  return best.allow;
}

const cache = new Map<string, Group[]>();

export async function robotsAllows(url: string): Promise<boolean> {
  const u = new URL(url);
  if (!cache.has(u.origin)) {
    let groups: Group[] = [];
    try {
      const res = await fetch(`${u.origin}/robots.txt`, { headers: { 'user-agent': USER_AGENT }, signal: AbortSignal.timeout(10_000) });
      if (res.ok) groups = parseRobots(await res.text());
    } catch { /* brak robots.txt = wolno */ }
    cache.set(u.origin, groups);
  }
  return isAllowed(cache.get(u.origin)!, u.pathname + u.search);
}
