import { Simulation } from '../shared/simulation';
import { rivalForDay, runRival } from '../shared/rival';
import type { Challenge } from '../shared/simulation';

addEventListener('message', (event: MessageEvent<Challenge>) => {
  const rival = rivalForDay(event.data.date);
  const result = runRival(new Simulation(event.data), rival.style);
  postMessage(result, { targetOrigin: '*' });
});
