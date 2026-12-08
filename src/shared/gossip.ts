import type { Simulation } from './simulation';

export type GossipItem = { citizen: number | null; text: string; priority: number; tick: number };
type Snapshot = {
  citizens: { state: string; target: number | null; reason: string }[];
  shops: { plot: number; served: number; activeId: number | null; activePrice: number }[];
};
const names = ['Mira', 'Ari', 'Bea', 'Ravi', 'Tess', 'Omar', 'Jun', 'Nia', 'Leo', 'Ivy'];
const shopNames = { cafe: 'Café', restaurant: 'Restaurant', arcade: 'Arcade' };

export function gossipSnapshot(game: Simulation): Snapshot {
  return {
    citizens: game.citizens.map(citizen => ({ state: citizen.state, target: citizen.target, reason: citizen.reason })),
    shops: game.shops.map(shop => ({ plot: shop.plot, served: shop.served, activeId: shop.active?.id ?? null, activePrice: shop.active?.price ?? 0 })),
  };
}

export class GossipFeed {
  private pending: GossipItem[] = [];
  private lastShown = -100;
  private recent = Array<number>(30).fill(-100);
  lines: GossipItem[] = [];

  observe(before: Snapshot, game: Simulation) {
    const tick = game.tick;
    const recentAction = tick - (game.actions[game.actions.length - 1]?.tick ?? -100) <= 40;
    if (tick === 240) this.pending.push({ citizen: null, text: 'Lunch rush! Hunger is rising.', priority: 3, tick });
    for (const citizen of game.citizens) {
      const old = before.citizens[citizen.id]; if (!old) continue;
      const name = names[citizen.id % names.length];
      if (citizen.target !== null && citizen.target !== old.target) {
        const shop = game.shops.find(item => item.plot === citizen.target);
        if (shop) {
          const detail = citizen.reason.match(/\(\$(\d+)\).*?\((\d+) ticks\)/);
          const reason = detail ? `: $${detail[1]}, wait ${detail[2]} ticks` : '';
          this.pending.push({ citizen: citizen.id, text: `${name} chose the ${shopNames[shop.type]}${reason}.`, priority: recentAction ? 3 : 1, tick });
        }
      } else if (citizen.reason !== old.reason && (citizen.reason.startsWith('Cannot afford') || citizen.reason.includes('full queue'))) {
        this.pending.push({ citizen: citizen.id, text: `${name}: ${citizen.reason}`, priority: 2, tick });
      }
    }
    for (const shop of game.shops) {
      const old = before.shops.find(item => item.plot === shop.plot);
      if (old && shop.served > old.served && old.activeId !== null) this.pending.push({ citizen: old.activeId, text: `${names[old.activeId % names.length]} spent $${old.activePrice} at the ${shopNames[shop.type]}.`, priority: 1, tick });
    }
    // Bound the visual queue and discard events that are no longer timely.
    this.pending = this.pending.filter(item => tick - item.tick <= 40).slice(-60);
  }

  advance(tick: number): boolean {
    const oldLength = this.lines.length;
    this.lines = this.lines.filter(item => tick - item.tick < 24);
    let changed = oldLength !== this.lines.length;
    if (tick - this.lastShown < 6) return changed;
    this.pending.sort((a, b) => b.priority - a.priority || a.tick - b.tick);
    const index = this.pending.findIndex(item => item.citizen === null || tick - this.recent[item.citizen]! >= 32);
    if (index >= 0) {
      const item = this.pending.splice(index, 1)[0]!;
      if (item.citizen !== null) this.recent[item.citizen] = tick;
      this.lines.unshift({ ...item, tick }); this.lines = this.lines.slice(0, 4);
      this.lastShown = tick; changed = true;
    }
    return changed;
  }
}
