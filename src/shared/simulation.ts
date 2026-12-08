export type BusinessType = 'cafe' | 'restaurant' | 'arcade';
export type Choice = 'wages' | 'entertainment' | 'construction';
export type Challenge = { date: string; seed: number; scenario: number; modifier: Choice };
export const businesses = {
  cafe: { name: 'Café', cost: 100, operating: 2, prices: [4, 7, 10], relief: [15, 45, 5], duration: 8, color: 0xe99e78 },
  restaurant: { name: 'Restaurant', cost: 160, operating: 4, prices: [7, 11, 16], relief: [65, 15, 0], duration: 12, color: 0xe4bd66 },
  arcade: { name: 'Arcade', cost: 200, operating: 3, prices: [5, 9, 14], relief: [0, 5, 65], duration: 10, color: 0x9b8bd4 },
};
export type Citizen = { id: number; wallet: number; needs: number[]; frugality: number; preferences: number[]; x: number; y: number; homeX: number; homeY: number; target: number | null; state: 'idle' | 'walking' | 'waiting' | 'service'; commitment: number; reason: string };
export type Shop = { type: BusinessType; plot: number; paid: number; tier: number; queue: { id: number; price: number }[]; active: { id: number; price: number; remaining: number } | null; revenue: number; costs: number; served: number };
export type Action = { tick: number; kind: 'build' | 'price'; plot: number; value: BusinessType | number };
export const plotPosition = (plot: number) => ({ x: 105 + (plot % 3) * 110, y: 125 + Math.floor(plot / 3) * 115 });
export class Simulation {
  tick = 0;
  cash = 700;
  citizens: Citizen[] = [];
  shops: Shop[] = [];
  actions: Action[] = [];
  satisfaction = [0, 0, 0];
  private randomState: number;
  challenge: Challenge;
  constructor(challenge: Challenge) {
    this.challenge = challenge;
    this.randomState = challenge.seed || 1;
    for (let id = 0; id < 30; id++) {
      const homeX = id < 22 ? 25 : 405;
      const homeY = 60 + Math.floor(this.random() * 360);
      this.citizens.push({ id, wallet: Math.round((8 + this.random() * 16) * [0.8, 1.4, 0.7][challenge.scenario]!), needs: [30 + this.random() * 30, 30 + this.random() * 30, 30 + this.random() * 30], frugality: (0.7 + this.random() * 0.6) * (challenge.scenario === 0 ? 1.25 : 1), preferences: [0.85 + this.random() * 0.3, 0.85 + this.random() * 0.3, 0.85 + this.random() * 0.3], x: homeX, y: homeY, homeX, homeY, target: null, state: 'idle', commitment: 0, reason: 'Looking for a place to visit.' });
    }
  }
  private random() { this.randomState = (Math.imul(this.randomState, 1664525) + 1013904223) >>> 0; return this.randomState / 4294967296; }
  build(plot: number, type: BusinessType) {
    const cost = Math.round(businesses[type].cost * (this.challenge.modifier === 'construction' ? 0.85 : 1));
    if (this.tick >= 480 || plot < 0 || plot > 8 || this.shops.some(s => s.plot === plot) || this.cash - cost < 2) return false;
    this.cash -= cost;
    this.shops.push({ type, plot, paid: cost, tier: 1, queue: [], active: null, revenue: 0, costs: 0, served: 0 });
    this.actions.push({ tick: this.tick, kind: 'build', plot, value: type });
    return true;
  }
  price(plot: number, tier: number) {
    const shop = this.shops.find(s => s.plot === plot);
    if (!shop || this.tick >= 480 || !Number.isInteger(tier) || tier < 0 || tier > 2) return false;
    shop.tier = tier; this.actions.push({ tick: this.tick, kind: 'price', plot, value: tier });
    return true;
  }
  step() {
    if (this.tick >= 480) return;
    this.tick++;
    if (this.tick % 80 === 0) for (const c of this.citizens) c.wallet += Math.round(6 * [0.8, 1.4, 0.7][this.challenge.scenario]! * (this.challenge.modifier === 'wages' ? 1.25 : 1));
    for (const shop of this.shops) {
      if (shop.active && --shop.active.remaining <= 0) {
        const customer = this.citizens[shop.active.id]!;
        if (customer.wallet >= shop.active.price) {
          customer.wallet -= shop.active.price; this.cash += shop.active.price; shop.revenue += shop.active.price; shop.served++;
          customer.needs = customer.needs.map((need, i) => Math.max(0, need - businesses[shop.type].relief[i]!));
        }
        customer.state = 'idle'; customer.target = null; shop.active = null;
      }
      if (!shop.active && shop.queue.length && this.cash >= businesses[shop.type].operating) {
        const next = shop.queue.shift()!; this.cash -= businesses[shop.type].operating; shop.costs += businesses[shop.type].operating;
        shop.active = { ...next, remaining: businesses[shop.type].duration }; this.citizens[next.id]!.state = 'service';
      }
      if (!shop.active && this.cash < businesses[shop.type].operating) {
        for (const entry of shop.queue) { const c = this.citizens[entry.id]!; c.state = 'idle'; c.target = null; }
        shop.queue = [];
      }
    }
    for (const c of this.citizens) {
      const growth = this.challenge.scenario === 1 ? 1.25 : 1;
      c.needs = c.needs.map((n, i) => Math.min(100, n + 0.12 * growth * (i === 0 && this.challenge.scenario === 2 ? 1.5 : 1) * (i === 2 && this.challenge.scenario === 0 ? 1.5 : 1) * (i === 2 && this.challenge.modifier === 'entertainment' ? 1.25 : 1) * (i === 0 && this.tick >= 240 && this.tick < 320 ? 2 : 1) + (i === 0 && this.tick === 240 ? 20 : 0)));
      if ((c.state === 'idle' || c.state === 'walking') && this.tick >= c.commitment && (this.tick + c.id) % 4 === 0) this.decide(c);
      if (c.state === 'walking' && c.target !== null) {
        const shop = this.shops.find(s => s.plot === c.target);
        if (shop) {
          const pos = plotPosition(shop.plot); const dx = pos.x - c.x; const dy = pos.y - c.y; const distance = Math.hypot(dx, dy);
          if (distance <= 8) {
            const price = businesses[shop.type].prices[shop.tier]!;
            if (shop.queue.length < 3 && c.wallet >= price) { shop.queue.push({ id: c.id, price }); c.state = 'waiting'; c.reason = `Waiting at ${businesses[shop.type].name} for $${price}.`; }
            else { c.state = 'idle'; c.target = null; c.reason = 'The queue is full or the price is unaffordable.'; }
          } else { c.x += dx / distance * 8; c.y += dy / distance * 8; }
        }
      }
      c.needs.forEach((n, i) => { this.satisfaction[i]! += (1 - n / 100) / 30; });
    }
  }
  private decide(c: Citizen) {
    let best = -Infinity; let chosen: Shop | null = null; let explanation = '';
    let unavailable = 'There are no businesses yet.';
    const alternatives: { shop: Shop; price: number; travel: number; utility: number }[] = [];
    for (const shop of this.shops) {
      const spec = businesses[shop.type]; const price = spec.prices[shop.tier]!;
      if (price > c.wallet) { unavailable = `Cannot afford ${spec.name}: $${price} with $${c.wallet} available.`; continue; }
      if (shop.queue.length >= 3) { unavailable = `${spec.name} has a full queue.`; continue; }
      const pos = plotPosition(shop.plot); const travel = Math.hypot(pos.x - c.x, pos.y - c.y) / 8;
      const wait = (shop.active?.remaining ?? 0) + shop.queue.length * spec.duration;
      const benefit = spec.relief.reduce((sum, relief, i) => sum + c.needs[i]! * relief / 100, 0) * c.preferences[['cafe', 'restaurant', 'arcade'].indexOf(shop.type)]!;
      const utility = benefit - 2.5 * price * c.frugality - 0.5 * travel - 0.75 * wait;
      alternatives.push({ shop, price, travel, utility });
      if (utility > best) { best = utility; chosen = shop; explanation = `${spec.name}: need benefit ${benefit.toFixed(1)}, price penalty ${(2.5 * price * c.frugality).toFixed(1)} ($${price}), travel penalty ${(0.5 * travel).toFixed(1)} (${travel.toFixed(1)} ticks), wait penalty ${(0.75 * wait).toFixed(1)} (${wait} ticks). Utility ${utility.toFixed(1)}.`; }
    }
    if (chosen && best > 0 && (c.target === null || c.target === chosen.plot || best > this.utilityForCurrent(c) + 3)) {
      const winner = chosen;
      const alternative = alternatives.filter(option => option.shop !== winner).sort((a, b) => a.travel - b.travel || a.shop.plot - b.shop.plot)[0];
      if (alternative) explanation += ` Compared with ${businesses[alternative.shop.type].name} at plot ${alternative.shop.plot + 1}, utility is ${(best - alternative.utility).toFixed(1)} higher; it costs $${alternative.price} and is ${alternative.travel.toFixed(1)} ticks away.`;
      if (c.target !== chosen.plot) c.commitment = this.tick + 4;
      c.target = chosen.plot; c.state = 'walking'; c.reason = explanation;
    } else if (!chosen || best <= 0) { c.target = null; c.state = 'idle'; c.reason = chosen ? `No shop has positive utility. Best option: ${explanation}` : unavailable; }
    else { c.reason = `Staying with the current destination. The alternative must beat it by more than 3 utility points. Best alternative: ${explanation}`; }
  }
  private utilityForCurrent(c: Citizen) {
    const shop = this.shops.find(s => s.plot === c.target); if (!shop) return -Infinity;
    const spec = businesses[shop.type]; const price = spec.prices[shop.tier]!; if (price > c.wallet || shop.queue.length >= 3) return -Infinity;
    const pos = plotPosition(shop.plot); const benefit = spec.relief.reduce((sum, relief, i) => sum + c.needs[i]! * relief / 100, 0) * c.preferences[['cafe', 'restaurant', 'arcade'].indexOf(shop.type)]!;
    return benefit - 2.5 * price * c.frugality - 0.5 * Math.hypot(pos.x - c.x, pos.y - c.y) / 8 - 0.75 * ((shop.active?.remaining ?? 0) + shop.queue.length * spec.duration);
  }
  score() {
    const values = this.satisfaction.map(v => v / Math.max(1, this.tick)); const weights = [[1, 1, 2], [1, 1, 1], [2, 1, 1]][this.challenge.scenario]!;
    const mean = values.reduce((sum, v, i) => sum + v * weights[i]!, 0) / weights.reduce((a, b) => a + b, 0);
    const gain = this.cash + Math.floor(this.shops.reduce((sum, s) => sum + s.paid, 0) * 0.7) - 700;
    return { score: Math.max(0, Math.round(100 + gain / 4 + 250 * mean + 100 * Math.min(...values))), gain, welfare: mean, served: this.shops.reduce((n, s) => n + s.served, 0) };
  }
}
