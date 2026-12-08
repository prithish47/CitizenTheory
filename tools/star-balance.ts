import { Simulation } from '../src/shared/simulation.ts';
import { rivalForDay, runRival } from '../src/shared/rival.ts';
import { starMask } from '../src/shared/stars.ts';
import type { BusinessType } from '../src/shared/simulation.ts';

const openings: { plot: number; type: BusinessType }[] = [{ plot: 0, type: 'cafe' }, { plot: 3, type: 'restaurant' }, { plot: 6, type: 'arcade' }, { plot: 5, type: 'restaurant' }];
for (let scenario = 0; scenario < 3; scenario++) {
  for (const policy of ['idle', 'restaurant', 'cheap', 'expensive', 'mixed', 'adaptive']) {
    const stars = [0, 0, 0, 0];
    for (let seed = 1; seed <= 10; seed++) {
      const challenge = { date: '2026-12-08', seed, scenario, modifier: 'wages' } satisfies ConstructorParameters<typeof Simulation>[0];
      const rival = runRival(new Simulation(challenge), rivalForDay(challenge.date).style);
      const game = new Simulation(challenge);
      for (let tick = 0; tick < 480; tick++) {
        if (policy === 'restaurant' && tick === 0) game.build(3, 'restaurant');
        if (policy !== 'idle' && policy !== 'restaurant' && openings[tick]) { const shop = openings[tick]!; if (game.build(shop.plot, shop.type) && (policy === 'cheap' || policy === 'expensive')) game.price(shop.plot, policy === 'cheap' ? 0 : 2); }
        if (policy === 'adaptive' && tick % 40 === 0) for (const shop of game.shops) game.price(shop.plot, shop.queue.length >= 2 ? 2 : shop.queue.length === 0 ? 0 : 1);
        game.step();
      }
      const mask = starMask(game, rival.score);
      if (mask & 1) stars[0]!++; if (mask & 2) stars[1]!++; if (mask & 4) stars[2]!++; if (mask === 7) stars[3]!++;
    }
    console.log(`${['Student', 'Tourist', 'Recession'][scenario]} ${policy}: silver ${stars[0]}/10, rival ${stars[1]}/10, balanced ${stars[2]}/10, all ${stars[3]}/10`);
  }
}
