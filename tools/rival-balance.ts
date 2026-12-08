import { Simulation } from '../src/shared/simulation.ts';
import { runRival } from '../src/shared/rival.ts';
import type { RivalStyle } from '../src/shared/rival.ts';

for (let scenario = 0; scenario < 3; scenario++) {
  for (const style of ['cheap', 'premium', 'adaptive'] satisfies RivalStyle[]) {
    const scores = Array.from({ length: 10 }, (_, index) => runRival(new Simulation({ date: '2026-12-08', seed: index + 1, scenario, modifier: 'wages' }), style).score).sort((a, b) => a - b);
    console.log(`${['Student', 'Tourist', 'Recession'][scenario]} ${style}: median ${(scores[4]! + scores[5]!) / 2}, range ${scores[0]}–${scores[9]}`);
  }
}
