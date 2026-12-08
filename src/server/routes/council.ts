import { Hono } from 'hono';
import { context, redis } from '@devvit/web/server';
import type { Choice, Challenge } from '../../shared/simulation';
import { serverFeatures } from '../features';
import { countStars, mergeStarMasks } from '../../shared/stars';

export const council = new Hono();
const choices: Choice[] = ['wages', 'entertainment', 'construction'];
const date = (offset = 0) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);
const hash = (value: string) => Array.from(value).reduce((n, char) => (Math.imul(n, 31) + char.charCodeAt(0)) >>> 0, 2166136261);
const ballotKey = (day: string) => `council:ballots:${day}`;
const challengeKey = (day: string) => `council:challenge:${day}`;
const countsFor = (votes: Record<string, string>) => { const counts: Record<Choice, number> = { wages: 0, entertainment: 0, construction: 0 }; for (const vote of Object.values(votes)) if (vote === 'wages' || vote === 'entertainment' || vote === 'construction') counts[vote]++; return counts; };
async function challenge(day: string): Promise<Challenge> {
  const previous = new Date(`${day}T00:00:00Z`); previous.setUTCDate(previous.getUTCDate() - 1); const prior = previous.toISOString().slice(0, 10);
  const key = challengeKey(day); const ballot = ballotKey(prior);
  for (let attempt = 0; attempt < 5; attempt++) {
    const tx = await redis.watch(key, ballot);
    try {
      const existing = await redis.get(key);
      if (existing) { await tx.unwatch(); return JSON.parse(existing) as Challenge; }
      const counts = countsFor(await redis.hGetAll(ballot)); const order = hash(day) % 3;
      const ranked = [...choices].sort((a, b) => counts[b] - counts[a] || ((choices.indexOf(a) - order + 3) % 3) - ((choices.indexOf(b) - order + 3) % 3));
      const result: Challenge = { date: day, seed: hash(`citizentheory-v1:${day}`), scenario: Math.floor(Date.parse(`${day}T00:00:00Z`) / 86400000) % 3, modifier: ranked[0]! };
      await tx.multi(); await tx.set(key, JSON.stringify(result)); const committed = await tx.exec(); if (committed.length) return result;
    } catch (error) { try { await tx.unwatch(); } catch { /* transaction already closed */ } if (attempt === 4) throw error; }
  }
  throw new Error('Could not resolve daily challenge');
}
council.get('/daily', async c => { try { return c.json(await challenge(date())); } catch { return c.json({ error: 'Challenge unavailable' }, 503); } });
council.get('/council', async c => { const day = date(); const votes = await redis.hGetAll(ballotKey(day)); const user = context.userId; const vote = user ? votes[user] : undefined; return c.json({ date: day, counts: countsFor(votes), choice: choices.find(choice => choice === vote) ?? null }); });
council.get('/stars', async c => {
  if (!serverFeatures.stars) return c.json({ error: 'Stars unavailable' }, 404);
  const user = context.userId; if (!user) return c.json({ mask: 0, total: 0, authenticated: false });
  const day = c.req.query('date');
  if (day !== date() && day !== date(-1)) return c.json({ error: 'Invalid day' }, 400);
  const stored = await redis.hGetAll(`stars:${user}`);
  return c.json({ mask: Number(stored[day] ?? 0), total: Object.values(stored).reduce((sum, value) => sum + countStars(Number(value)), 0), authenticated: true });
});
council.post('/stars', async c => {
  if (!serverFeatures.stars) return c.json({ error: 'Stars unavailable' }, 404);
  const user = context.userId; if (!user) return c.json({ error: 'Sign in' }, 401);
  const input: unknown = await c.req.json().catch(() => null);
  if (!input || typeof input !== 'object' || !('date' in input) || !('mask' in input) || (input.date !== date() && input.date !== date(-1)) || typeof input.mask !== 'number' || !Number.isInteger(input.mask) || input.mask < 0 || input.mask > 7) return c.json({ error: 'Invalid stars' }, 400);
  const day = input.date; const mask = input.mask; const key = `stars:${user}`;
  for (let attempt = 0; attempt < 5; attempt++) {
    const tx = await redis.watch(key);
    try {
      const votes = await redis.hGetAll(key); const combined = mergeStarMasks(Number(votes[day] ?? 0), mask);
      await tx.multi(); await tx.hSet(key, { [day]: String(combined) });
      if ((await tx.exec()).length) return c.json({ mask: combined });
    } catch { try { await tx.unwatch(); } catch { /* Already closed. */ } }
  }
  return c.json({ error: 'Try again' }, 503);
});
council.get('/progress', async c => {
  const user = context.userId;
  if (!user) return c.json({ streak: 0, best: 0 });
  const raw = await redis.get(`progress:${user}`);
  if (!raw) return c.json({ streak: 0, best: 0 });
  const value: { date: string; streak: number; best: number } = JSON.parse(raw);
  return c.json({ streak: value.streak, best: value.best });
});
council.post('/progress', async c => {
  const user = context.userId;
  if (!user) return c.json({ error: 'Sign in' }, 401);
  const input: unknown = await c.req.json().catch(() => null);
  if (!input || typeof input !== 'object' || !('score' in input) || typeof input.score !== 'number' || !Number.isInteger(input.score) || input.score < 0 || input.score > 100000) return c.json({ error: 'Invalid score' }, 400);
  const key = `progress:${user}`;
  for (let attempt = 0; attempt < 5; attempt++) {
    const tx = await redis.watch(key);
    try {
      const day = date(); const raw = await redis.get(key);
      const old: { date: string; streak: number; best: number } = raw ? JSON.parse(raw) : { date: '', streak: 0, best: 0 };
      const streak = old.date === day ? old.streak : old.date === date(-1) ? old.streak + 1 : 1;
      const progress = { date: day, streak, best: Math.max(old.best, input.score) };
      await tx.multi(); await tx.set(key, JSON.stringify(progress));
      if ((await tx.exec()).length) return c.json(progress);
    } catch { try { await tx.unwatch(); } catch { /* Already closed. */ } }
  }
  return c.json({ error: 'Try again' }, 503);
});
council.post('/council', async c => {
  const user = context.userId; if (!user) return c.json({ error: 'Sign in to vote' }, 401);
  const input: unknown = await c.req.json().catch(() => null);
  if (!input || typeof input !== 'object' || !('date' in input) || !('choice' in input) || (input.choice !== 'wages' && input.choice !== 'entertainment' && input.choice !== 'construction') || input.date !== date()) return c.json({ error: 'Invalid ballot' }, 400);
  const day = input.date; const choice = input.choice; const next = challengeKey(date(1));
  for (let attempt = 0; attempt < 5; attempt++) {
    const tx = await redis.watch(next);
    try {
      if (day !== date() || await redis.get(next)) { await tx.unwatch(); return c.json({ error: 'Ballot closed' }, 409); }
      await tx.multi(); await tx.hSet(ballotKey(day), { [user]: choice }); const result = await tx.exec(); if (result.length) return c.json({ ok: true });
    } catch (error) { try { await tx.unwatch(); } catch { /* transaction already closed */ } if (attempt === 4) return c.json({ error: 'Try again' }, 503); }
  }
  return c.json({ error: 'Try again' }, 503);
});
