import { readFile } from 'node:fs/promises';
import { config } from './config.ts';
import { USER_AGENT, robotsAllows } from './robots.ts';

const lastHit = new Map<string, number>();

/** Grzeczne pobieranie: robots.txt + odstęp między zapytaniami do tego samego sklepu. */
export async function politeGet(url: string): Promise<string> {
  if (!(await robotsAllows(url))) throw new Error('robots.txt nie pozwala na pobieranie tej strony');
  const host = new URL(url).host;
  const wait = (lastHit.get(host) ?? 0) + config.hostDelayMs - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastHit.set(host, Date.now());
  const res = await fetch(url, {
    headers: { 'user-agent': USER_AGENT, accept: 'text/html', 'accept-language': 'pl-PL,pl;q=0.9' },
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

/**
 * Feed partnerski: plik udostępniony partnerom do pobierania, więc bez robots.txt,
 * ale z naszym User-Agentem i odstępem. Ścieżka lokalna (np. pobrany ręcznie plik) też działa.
 */
export async function getFeed(url: string): Promise<string> {
  if (!/^https?:\/\//i.test(url)) return readFile(url, 'utf8');
  const host = new URL(url).host;
  const wait = (lastHit.get(host) ?? 0) + config.hostDelayMs - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastHit.set(host, Date.now());
  const res = await fetch(url, { headers: { 'user-agent': USER_AGENT }, signal: AbortSignal.timeout(120_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}
