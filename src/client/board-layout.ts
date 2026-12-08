import { plotPosition as simulationPlotPosition } from '../shared/simulation';
import { features } from './features';

// Presentation-only mapping. Simulation distances and positions stay unchanged.
export function boardX(x: number) { return features.compactLayout ? Math.max(10, Math.min(420, 215 + (x - 215) * 1.155)) : x; }
export function boardY(y: number) { return features.compactLayout ? Math.max(10, Math.min(450, 240 + (y - 240) * 1.13)) : y; }

const plots = Array.from({ length: 9 }, (_, plot) => {
  const position = simulationPlotPosition(plot);
  return { x: boardX(position.x), y: boardY(position.y) };
});
export function plotPosition(plot: number) { return plots[plot]!; }
