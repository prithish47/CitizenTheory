import { test } from 'node:test';
import { deepStrictEqual, equal, ok } from 'node:assert/strict';
import { Simulation } from './simulation.ts';

test('identical actions replay identically and preserve money and queue invariants', () => {
  const challenge = { date: '2026-12-07', seed: 123, scenario: 0, modifier: 'wages' } satisfies ConstructorParameters<typeof Simulation>[0];
  const games = [new Simulation(challenge), new Simulation(challenge)];
  for (const game of games) {
    ok(game.build(0, 'cafe')); equal(game.build(0, 'arcade'), false); ok(game.build(4, 'restaurant'));
    for (let tick = 0; tick < 500; tick++) {
      if (tick === 30) ok(game.price(0, 0));
      game.step();
      ok(game.cash >= 0);
      for (const citizen of game.citizens) ok(citizen.wallet >= 0);
      for (const shop of game.shops) ok(shop.queue.length <= 3);
    }
    equal(game.tick, 480);
    equal(game.cash, 700 - game.shops.reduce((sum, shop) => sum + shop.paid + shop.costs - shop.revenue, 0));
  }
  deepStrictEqual(games[0], games[1]);
});

test('citizen explanations distinguish affordability and utility', () => {
  const game = new Simulation({ date: '2026-12-07', seed: 123, scenario: 0, modifier: 'wages' });
  ok(game.build(0, 'arcade'));
  const citizen = game.citizens[0]!;
  citizen.wallet = 1;
  for (let i = 0; i < 4; i++) game.step();
  ok(citizen.reason.includes('Cannot afford'));
  citizen.wallet = 100;
  citizen.needs = [0, 0, 0];
  for (let i = 0; i < 4; i++) game.step();
  ok(citizen.reason.includes('No shop has positive utility'));
  ok(citizen.reason.includes('price penalty'));
});
