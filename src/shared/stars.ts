import type { Simulation } from './simulation';

export const balancedThresholds = [0.58, 0.63, 0.55];

export function starMask(game: Simulation, rivalScore: number): number {
  if (game.tick === 0) return 0;
  const score = game.score().score;
  const threshold = balancedThresholds[game.challenge.scenario] ?? 0.5;
  const balanced = game.satisfaction.every(value => value / game.tick >= threshold);
  return (score >= 380 ? 1 : 0) | (score > rivalScore ? 2 : 0) | (balanced ? 4 : 0);
}

export function mergeStarMasks(previous: number, earned: number) { return (previous | earned) & 7; }
export function countStars(mask: number) { return (mask & 1) + ((mask >> 1) & 1) + ((mask >> 2) & 1); }
