import type { BusinessType, Simulation } from './simulation';

export type RivalStyle = 'cheap' | 'premium' | 'adaptive';
export type RivalResult = { name: string; style: RivalStyle; blurb: string; score: number; served: number; welfare: number[]; plots: { plot: number; type: BusinessType }[]; moves: string[] };

export function rivalForDay(date: string): { name: string; style: RivalStyle; blurb: string } {
  const day = Number(date.replaceAll('-', ''));
  const rivals: { name: string; style: RivalStyle; blurb: string }[] = [
    { name: 'Mira', style: 'cheap', blurb: 'Keeps prices low.' },
    { name: 'Ravi', style: 'premium', blurb: 'Looks for a better margin.' },
    { name: 'Gloria', style: 'adaptive', blurb: 'Changes prices with the queue.' },
  ];
  return rivals[day % rivals.length] ?? rivals[0]!;
}

/** Run this only on a fresh simulation created for the rival. */
export function runRival(game: Simulation, style: RivalStyle): RivalResult {
  const info = { cheap: { name: 'Mira', blurb: 'Keeps prices low.' }, premium: { name: 'Ravi', blurb: 'Looks for a better margin.' }, adaptive: { name: 'Gloria', blurb: 'Changes prices with the queue.' } }[style];
  const openings: { plot: number; type: BusinessType }[] = [
    { plot: 0, type: 'cafe' }, { plot: 3, type: 'restaurant' },
    { plot: 6, type: 'arcade' }, { plot: 5, type: 'restaurant' },
  ];
  const moves: string[] = [];
  for (let tick = 0; tick < 480; tick++) {
    const opening = style === 'premium' && tick >= 2
      ? (game.challenge.scenario === 0 && tick === 120 ? openings[2] : undefined)
      : openings[tick];
    if (opening && game.build(opening.plot, opening.type)) {
      if (moves.length < 3) moves.push(`Opened ${opening.type} on plot ${opening.plot + 1}.`);
      if (style === 'cheap') game.price(opening.plot, 0);
      if (style === 'premium') game.price(opening.plot, opening.type === 'cafe' ? 2 : 1);
    }
    if (style === 'adaptive' && tick % 40 === 0) {
      for (const shop of game.shops) {
        const tier = shop.queue.length >= 2 ? 2 : shop.queue.length === 0 ? 0 : 1;
        if (tier !== shop.tier) game.price(shop.plot, tier);
      }
    }
    game.step();
  }
  const result = game.score();
  return { name: info.name, style, blurb: info.blurb, score: result.score, served: result.served, welfare: game.satisfaction.map(value => value / game.tick), plots: game.shops.map(shop => ({ plot: shop.plot, type: shop.type })), moves };
}
