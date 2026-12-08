import Phaser from 'phaser';
import { businesses, plotPosition, Simulation } from '../shared/simulation';
import type { Challenge, Choice } from '../shared/simulation';

const root = document.getElementById('app');
if (!root) throw new Error('Missing app');
root.innerHTML = `<header><div><small>CITIZENTHEORY</small><h1 id="scenario">Loading town…</h1><p id="effect"></p></div><div class="stats"><b id="money">Cash $700</b><b id="worth">Net worth $700</b><b id="time">2:00</b></div></header><div id="game-container" aria-label="Town with nine plots and moving citizens"></div><div id="message" role="status">Tap an empty plot to build.</div><section id="panel"><h2>Your town is waiting</h2><p>Build a business, set prices, and watch citizens choose.</p></section>`;
const el = (id: string) => { const node = document.getElementById(id); if (!node) throw new Error(`Missing ${id}`); return node; };
const names: Record<Choice, string> = { wages: 'Higher wages', entertainment: 'More entertainment demand', construction: 'Lower construction costs' };
let sim: Simulation;
let town: Town;
let elapsed = 0;
let finished = false;
let selectedPlot: number | null = null;
let clearMessageAt = 0;
class Town extends Phaser.Scene {
  graphics!: Phaser.GameObjects.Graphics;
  constructor() { super('Town'); }
  create() {
    // The UI calls the active scene when a replay begins.
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    town = this; this.graphics = this.add.graphics();
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (!sim || finished) return;
      for (const shop of sim.shops) { const p = plotPosition(shop.plot); if (Math.abs(pointer.worldX - p.x) < 46 && Math.abs(pointer.worldY - p.y) < 45) { showPlot(shop.plot); return; } }
      const citizen = sim.citizens.map(c => ({ c, d: Math.hypot(c.x - pointer.worldX, c.y - pointer.worldY) })).sort((a, b) => a.d - b.d || a.c.id - b.c.id)[0];
      if (citizen && citizen.d < 20) { selectedPlot = null; const c = citizen.c; const commitment = c.state === 'walking' && sim.tick < c.commitment ? ` Committed to this destination for ${c.commitment - sim.tick} more ticks.` : ''; el('panel').innerHTML = `<h2>Citizen ${c.id + 1}</h2><p>${c.state} · Wallet $${c.wallet}</p><p>${c.reason}${commitment}</p><p>Hunger ${Math.round(c.needs[0]!)} · Energy need ${Math.round(c.needs[1]!)} · Fun need ${Math.round(c.needs[2]!)}</p>`; return; }
      for (let i = 0; i < 9; i++) { const p = plotPosition(i); if (Math.abs(pointer.worldX - p.x) < 45 && Math.abs(pointer.worldY - p.y) < 45) { showPlot(i); break; } }
    });
  }
  override update(_time: number, delta: number) {
    if (!sim || finished || document.hidden) return;
    elapsed += delta;
    for (let n = 0; elapsed >= 250 && n < 8 && sim.tick < 480; n++) { sim.step(); elapsed -= 250; if (sim.tick === 240) el('message').textContent = 'Lunch rush! Hunger is rising.'; }
    this.drawTown(); el('money').textContent = `Cash $${sim.cash}`;
    el('worth').textContent = `Net worth $${sim.cash + Math.floor(sim.shops.reduce((sum, shop) => sum + shop.paid, 0) * 0.7)}`;
    if (selectedPlot !== null) updateShopStats(selectedPlot);
    if (clearMessageAt && sim.tick >= clearMessageAt) { el('message').textContent = ''; clearMessageAt = 0; }
    const seconds = Math.ceil((480 - sim.tick) / 4); el('time').textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    if (sim.tick === 480) { finished = true; void results(); }
  }
  drawTown() {
    const g = this.graphics; g.clear(); g.fillStyle(0xe3edca); g.fillRoundedRect(0, 0, 430, 470, 20);
    g.lineStyle(24, 0xd2c5aa); for (const x of [50, 160, 270, 380]) g.lineBetween(x, 30, x, 440); for (const y of [70, 185, 300, 415]) g.lineBetween(20, y, 410, y);
    for (let i = 0; i < 9; i++) { const p = plotPosition(i); const shop = sim.shops.find(s => s.plot === i); g.fillStyle(0x889c78, 0.25); g.fillRoundedRect(p.x - 42, p.y - 35, 84, 78, 12); g.fillStyle(shop ? businesses[shop.type].color : 0xf7f1df); g.fillRoundedRect(p.x - 42, p.y - 40, 84, 76, 12); if (shop) { g.fillStyle(0xffffff, 0.65); g.fillRect(p.x - 30, p.y - 20, 60, 9); g.fillStyle(0x453c38); g.fillRoundedRect(p.x - 10, p.y + 6, 20, 30, 3); } }
    for (const c of sim.citizens) { g.fillStyle(0x363d40, 0.2); g.fillCircle(c.x + 1, c.y + 4, 5); g.fillStyle([0x5d7e8c, 0xc06d5a, 0xe1a348, 0x78669a][c.id % 4]!); g.fillCircle(c.x, c.y, 5); g.fillStyle(0xffe1bf); g.fillCircle(c.x, c.y - 4, 3); }
  }
}
function showPlot(plot: number) {
  selectedPlot = plot;
  const panel = el('panel'); const shop = sim.shops.find(s => s.plot === plot);
  if (!shop) {
    panel.innerHTML = `<h2>Build a business</h2><div class="buttons">${Object.entries(businesses).map(([key, b]) => `<button data-build="${key}">${b.name}<span>$${Math.round(b.cost * (sim.challenge.modifier === 'construction' ? 0.85 : 1))}</span></button>`).join('')}</div>`;
    panel.querySelectorAll<HTMLButtonElement>('[data-build]').forEach(button => button.addEventListener('click', () => { const key = button.dataset.build; if (key === 'cafe' || key === 'restaurant' || key === 'arcade') { if (!sim.build(plot, key)) el('message').textContent = 'Not enough cash to build and operate this business.'; else el('message').textContent = 'Your business is open. Watch who visits!'; showPlot(plot); } }));
  } else {
    const spec = businesses[shop.type]; panel.innerHTML = `<h2>${spec.name}</h2><p id="shop-stats"></p><div class="buttons">${spec.prices.map((price, tier) => `<button data-tier="${tier}" class="${shop.tier === tier ? 'active' : ''}">${['Cheap', 'Standard', 'Expensive'][tier]}<span>$${price}</span></button>`).join('')}</div>`;
    updateShopStats(plot);
    panel.querySelectorAll<HTMLButtonElement>('[data-tier]').forEach(button => button.addEventListener('click', () => { sim.price(plot, Number(button.dataset.tier)); showPlot(plot); el('message').textContent = 'Price updated. Citizens are reconsidering.'; clearMessageAt = sim.tick + 8; }));
  }
}
function updateShopStats(plot: number) {
  const shop = sim.shops.find(s => s.plot === plot); const stats = document.getElementById('shop-stats');
  if (shop && stats) stats.textContent = `${shop.served} customers · $${shop.revenue} revenue · ${shop.queue.length} waiting`;
}
async function results() {
  root?.classList.add('results');
  const r = sim.score(); const top = [...sim.shops].sort((a, b) => b.revenue - b.costs - (a.revenue - a.costs))[0];
  el('panel').innerHTML = `<h2>Town complete · ${r.score} points</h2><p>Economic gain $${r.gain} · Welfare ${Math.round(r.welfare * 100)}% · ${r.served} customers</p><p>Top business ${top ? businesses[top.type].name : 'None yet'}. Scores are self-reported.</p><div class="buttons"><button id="replay">Play again</button><button id="share">Copy result</button></div><h2>Community Council</h2><p>Choose what changes tomorrow’s town.</p><div id="votes">Loading Council…</div>`;
  el('replay').addEventListener('click', () => start(sim.challenge));
  el('share').addEventListener('click', () => { const grid = Array.from({ length: 9 }, (_, i) => { const s = sim.shops.find(shop => shop.plot === i); return s ? ({ cafe: '☕', restaurant: '🍽️', arcade: '🎮' })[s.type] : '🌿'; }); const text = `CitizenTheory ${sim.challenge.date}\n${grid.slice(0, 3).join('')}\n${grid.slice(3, 6).join('')}\n${grid.slice(6).join('')}\n${r.score} points`; void navigator.clipboard.writeText(text).then(() => { el('message').textContent = 'Result copied.'; }).catch(() => { el('message').textContent = text; }); });
  await loadVotes();
}
async function loadVotes() {
  const area = el('votes');
  try { const response = await fetch('/api/council'); if (!response.ok) throw new Error(); const data: { date: string; counts: Record<Choice, number>; choice: Choice | null } = await response.json(); area.innerHTML = `<div class="buttons">${(['wages', 'entertainment', 'construction'] as const).map(key => `<button data-vote="${key}" class="${key === data.choice ? 'active' : ''}">${names[key]}<span>${data.counts[key]} ${data.counts[key] === 1 ? 'vote' : 'votes'}</span></button>`).join('')}</div>`; area.querySelectorAll<HTMLButtonElement>('[data-vote]').forEach(button => button.addEventListener('click', () => { void fetch('/api/council', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ date: data.date, choice: button.dataset.vote }) }).then(response => { if (!response.ok) throw new Error(); return loadVotes(); }).catch(() => { area.textContent = 'Vote could not be saved. Sign in and try again.'; }); })); } catch { area.textContent = 'Council unavailable. Please try again later.'; }
}
function start(challenge: Challenge) { sim = new Simulation(challenge); elapsed = 0; finished = false; selectedPlot = null; clearMessageAt = 0; if (town) town.drawTown(); root?.classList.remove('results'); el('money').textContent = 'Cash $700'; el('worth').textContent = 'Net worth $700'; el('time').textContent = '2:00'; el('scenario').textContent = ['Student Town', 'Tourist Boom', 'Recession'][challenge.scenario] ?? 'Town'; el('effect').textContent = `Yesterday’s Council: ${names[challenge.modifier]}`; el('message').textContent = 'Tap an empty plot to build your first business.'; el('panel').innerHTML = '<h2>Your town is waiting</h2><p>Build a business, set its price, and watch citizens choose.</p>'; }
new Phaser.Game({ type: Phaser.AUTO, parent: 'game-container', width: 430, height: 470, backgroundColor: '#e3edca', scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH }, scene: [Town] });
fetch('/api/daily').then(response => { if (!response.ok) throw new Error(); return response.json() as Promise<Challenge>; }).then(start).catch(() => { el('panel').innerHTML = '<h2>Town unavailable</h2><p>Could not load today’s challenge. Please reopen the game to retry.</p>'; });
