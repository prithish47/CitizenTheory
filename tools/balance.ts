import { Simulation } from '../src/shared/simulation.ts';
import type { BusinessType, Choice } from '../src/shared/simulation.ts';

type Policy = 'idle' | 'restaurant' | 'cheap' | 'expensive' | 'mixed' | 'adaptive';
const policies: Policy[] = ['idle', 'restaurant', 'cheap', 'expensive', 'mixed', 'adaptive'];
const shops: { plot: number; type: BusinessType }[] = [
  { plot: 0, type: 'cafe' }, { plot: 3, type: 'restaurant' },
  { plot: 6, type: 'arcade' }, { plot: 5, type: 'restaurant' },
];
const median = (numbers: number[]) => { const values = [...numbers].sort((a, b) => a - b); return (values[4]! + values[5]!) / 2; };
for (let scenario = 0; scenario < 3; scenario++) {
  console.log(`\n${['Student Town', 'Tourist Boom', 'Recession'][scenario]}`);
  for (const policy of policies) {
    const scores: number[] = []; const customers: number[] = []; const welfare: number[] = []; const cash: number[] = [];
    for (let seed = 1; seed <= 10; seed++) {
      const modifier: Choice = 'wages';
      const game = new Simulation({ date: '2026-12-08', seed, scenario, modifier });
      for (let tick = 0; tick < 480; tick++) {
        if (policy === 'restaurant' && tick === 0) game.build(3, 'restaurant');
        if (policy !== 'idle' && policy !== 'restaurant' && tick < shops.length) {
          const shop = shops[tick]!;
          if (game.build(shop.plot, shop.type) && (policy === 'cheap' || policy === 'expensive')) game.price(shop.plot, policy === 'cheap' ? 0 : 2);
        }
        if (policy === 'adaptive' && tick % 40 === 0) for (const shop of game.shops) game.price(shop.plot, shop.queue.length >= 2 ? 2 : shop.queue.length === 0 ? 0 : 1);
        game.step();
      }
      const result = game.score(); scores.push(result.score); customers.push(result.served); welfare.push(result.welfare * 100); cash.push(game.cash);
    }
    console.log(`${policy.padEnd(10)} score ${median(scores).toFixed(1).padStart(6)} | customers ${median(customers).toFixed(1).padStart(5)} | welfare ${median(welfare).toFixed(1).padStart(5)}% | cash ${median(cash).toFixed(1).padStart(6)} | scores ${scores.join(',')}`);
  }
}
let runsWithVisitors = 0;
for (let scenario = 0; scenario < 3; scenario++) for (let seed = 1; seed <= 10; seed++) {
  const game = new Simulation({ date: '2026-12-08', seed, scenario, modifier: 'wages' }); game.build(0, 'cafe');
  const visitors = new Set<number>();
  for (let tick = 0; tick < 20; tick++) { game.step(); for (const citizen of game.citizens) if (citizen.target === 0) visitors.add(citizen.id); }
  if (visitors.size >= 3) runsWithVisitors++;
}
console.log(`\nAt least three café visitors within five seconds: ${runsWithVisitors}/30 runs`);
