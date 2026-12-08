import { test } from 'node:test';
import { deepStrictEqual, equal, ok } from 'node:assert/strict';
import { Simulation } from './simulation.ts';
import { runRival } from './rival.ts';
import { countStars, mergeStarMasks, starMask } from './stars.ts';
import { GossipFeed, gossipSnapshot } from './gossip.ts';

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

test('rival runs are repeatable and do not change a separate player simulation', () => {
  const challenge = { date: '2026-12-08', seed: 11, scenario: 1, modifier: 'wages' } satisfies ConstructorParameters<typeof Simulation>[0];
  const player = new Simulation(challenge);
  const control = new Simulation(challenge);
  ok(player.build(0, 'cafe')); ok(control.build(0, 'cafe'));
  const first = runRival(new Simulation(challenge), 'adaptive');
  const second = runRival(new Simulation(challenge), 'adaptive');
  deepStrictEqual(first, second);
  for (let i = 0; i < 480; i++) { player.step(); control.step(); }
  deepStrictEqual(player, control);
  deepStrictEqual(player.score(), control.score());
});

test('reading stars does not affect the run or score', () => {
  const challenge = { date: '2026-12-08', seed: 19, scenario: 2, modifier: 'wages' } satisfies ConstructorParameters<typeof Simulation>[0];
  const observed = new Simulation(challenge); const control = new Simulation(challenge);
  ok(observed.build(0, 'cafe')); ok(control.build(0, 'cafe'));
  for (let tick = 0; tick < 480; tick++) { observed.step(); starMask(observed, 380); control.step(); }
  deepStrictEqual(observed, control);
  deepStrictEqual(observed.score(), control.score());
});

test('daily star masks retain earlier achievements across retries', () => {
  equal(mergeStarMasks(1, 4), 5);
  equal(mergeStarMasks(5, 1), 5);
  equal(countStars(mergeStarMasks(5, 2)), 3);
});

test('gossip observes real events without changing simulation outcomes', () => {
  const challenge = { date: '2026-12-08', seed: 123, scenario: 0, modifier: 'wages' } satisfies ConstructorParameters<typeof Simulation>[0];
  const observed = new Simulation(challenge); const control = new Simulation(challenge); const feed = new GossipFeed();
  ok(observed.build(0, 'cafe')); ok(control.build(0, 'cafe'));
  let displayed = 0; let lastNew = -100; let lastText = ''; const lastCitizen = new Map<number, number>();
  for (let tick = 0; tick < 480; tick++) {
    const before = gossipSnapshot(observed); observed.step(); feed.observe(before, observed);
    if (observed.tick % 2 === 0 && feed.advance(observed.tick)) {
      displayed++;
      const newest = feed.lines[0];
      if (newest && newest.text !== lastText && newest.tick === observed.tick) {
        ok(observed.tick - lastNew >= 6);
        if (newest.citizen !== null) { ok(observed.tick - (lastCitizen.get(newest.citizen) ?? -100) >= 32); lastCitizen.set(newest.citizen, observed.tick); }
        lastNew = observed.tick; lastText = newest.text;
      }
    }
    control.step();
  }
  ok(displayed > 0);
  deepStrictEqual(observed, control);
  deepStrictEqual(observed.score(), control.score());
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
