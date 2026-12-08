import Phaser from 'phaser';
import { context, showToast } from '@devvit/web/client';
import { businesses, Simulation } from '../shared/simulation';
import { boardX, boardY, plotPosition } from './board-layout';
import { drawBoard, drawIcon, makeShopTexture, palette } from './theme';
import { icon } from './icons';
import { features } from './features';
import type { RivalResult } from '../shared/rival';
import { GossipFeed, gossipSnapshot } from '../shared/gossip';
import { balancedThresholds, starMask } from '../shared/stars';
import type { Citizen } from '../shared/simulation';
import type { Challenge, Choice } from '../shared/simulation';

const root = document.getElementById('app');
if (!root) throw new Error('Missing app');
root.innerHTML = `<header><details class="scenario-chip"><summary><span id="scenario">Loading town…</span></summary><p id="effect"></p><p id="attempt"></p></details><div class="stats"><b id="money">$700</b><b id="worth">Net $700</b><b id="time">2:00</b></div></header><div id="welfare" aria-label="Citizen welfare"><span title="Food welfare">${icon('plate')} <strong id="food">—</strong></span><span title="Energy welfare">${icon('bolt')} <strong id="energy">—</strong></span><span title="Entertainment welfare">${icon('game')} <strong id="fun">—</strong></span><details class="settings"><summary aria-label="Settings">${icon('settings')}</summary><div><button id="motion" aria-pressed="false">Motion</button><button id="sound" aria-pressed="false">Sound</button></div></details></div><div id="score-meter"><span id="score-label">Score 100</span><progress id="score-progress" max="500" value="100" aria-label="Projected score"></progress><span id="rival-marker"></span></div><div id="game-container" role="img" aria-label="Town with nine buildable plots and moving citizens"></div><div id="message" role="status"></div><section id="panel"><h2>Preparing your town</h2><p>Loading today’s challenge…</p></section>`;
const el = (id: string) => { const node = document.getElementById(id); if (!node) throw new Error(`Missing ${id}`); return node; };
const names: Record<Choice, string> = { wages: 'Higher wages', entertainment: 'More entertainment demand', construction: 'Lower construction costs' };
const citizenNames = ['Mira', 'Ari', 'Bea', 'Ravi', 'Tess', 'Omar', 'Jun', 'Nia', 'Leo', 'Ivy'];
const effects: Record<Choice, string> = { wages: 'Citizens earn 25% more wages.', entertainment: 'Entertainment demand grows 25% faster.', construction: 'Businesses cost 15% less to build.' };
function rating(score: number) { return score >= 405 ? 'Gold' : score >= 380 ? 'Silver' : score >= 240 ? 'Bronze' : 'Keep building'; }
let sim: Simulation;
let town: Town;
let elapsed = 0;
let finished = false;
let skipFrame = false;
document.addEventListener('visibilitychange', () => { if (!document.hidden) skipFrame = true; });
let selectedPlot: number | null = null;
let messageTimeout: number | undefined;
function showMessage(message: string, duration = 3500, event = false) {
  window.clearTimeout(messageTimeout);
  const node = el('message'); node.textContent = message; node.classList.toggle('event', event); node.classList.add('visible');
  messageTimeout = window.setTimeout(() => { node.classList.remove('visible', 'event'); node.textContent = ''; }, duration);
}
let started = false;
let impact: { plot: number; oldTier: number; oldPrice: number; newPrice: number; endTick: number; citizens: Set<number> } | null = null;
const rings = new Map<number, number>();
let bestMove: { count: number; text: string } | null = null;
let daily: { date: string; attempts: number; best: number; plots: number[] } = { date: '', attempts: 0, best: 0, plots: [] };
let personalBest = 0;
let showGhost = true;
let lastSaleTick = -100;
let combo = 0;
let gossip = new GossipFeed();
const pixelRatio = Math.min(Math.max(window.devicePixelRatio || 1, 1), 2.5);
let rival: RivalResult | null = null;
let rivalKey = '';
let savedStars = 0;
let totalStars = 0;
function starRow(mask: number) {
  return ['Reach Silver', 'Beat the rival', 'Balanced town'].map((label, index) => `<span class="star ${mask & (1 << index) ? 'earned' : ''}" title="${label}" aria-label="${label}${mask & (1 << index) ? ', earned' : ', not yet earned'}">${icon('star')}</span>`).join('');
}
function updateStars() {
  if (!features.stars) return;
  const mask = starMask(sim, rival?.score ?? Infinity);
  const row = document.getElementById('star-row'); if (row && row.dataset.mask !== String(mask)) { row.dataset.mask = String(mask); row.innerHTML = starRow(mask); }
  const result = document.getElementById('stars-result'); if (result) result.innerHTML = `${starRow(mask)} <span>Today's goals</span>`;
}
function saveStars() {
  if (!features.stars) return;
  const mask = starMask(sim, rival?.score ?? Infinity);
  void fetch('/api/stars', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ date: sim.challenge.date, mask }) }).catch(() => {});
}
function loadStars(day: string) {
  if (!features.stars) return;
  savedStars = 0; totalStars = 0;
  void fetch(`/api/stars?date=${encodeURIComponent(day)}`).then(response => response.ok ? response.json() : null).then((data: { mask: number; total: number } | null) => {
    if (!data || sim.challenge.date !== day) return;
    savedStars = data.mask; totalStars = data.total;
    const ready = document.getElementById('stars-ready'); if (ready) ready.innerHTML = `${starRow(savedStars)} <span>${totalStars} total stars</span>`;
  }).catch(() => {});
}
if (features.stars) el('score-meter').insertAdjacentHTML('beforeend', '<span id="star-row" class="star-row" aria-label="Daily goals"></span>');
function updateRival() {
  const ready = document.getElementById('rival-ready');
  const marker = document.getElementById('rival-marker');
  const result = document.getElementById('rival-result');
  if (ready) ready.textContent = rival ? `Today's rival: ${rival.name}. ${rival.blurb} Beat ${rival.score}.` : 'Your rival is scouting the town…';
  if (marker) {
    marker.textContent = rival ? `${rival.name} ${rival.score}` : '';
    const progress = document.getElementById('score-progress');
    const meter = document.getElementById('score-meter');
    if (rival && progress && meter) marker.style.left = `${progress.offsetLeft + progress.offsetWidth * Math.min(rival.score / 500, 1)}px`;
  }
  if (result && rival) { const difference = sim.score().score - rival.score; result.textContent = difference >= 0 ? `You beat ${rival.name} by ${difference}.` : `${rival.name} wins by ${-difference}. One more try?`; }
}
function prepareRival(challenge: Challenge) {
  if (!features.rival) return;
  const key = `${challenge.date}:${challenge.seed}:${challenge.scenario}:${challenge.modifier}`;
  if (key === rivalKey) { updateRival(); return; }
  rivalKey = key; rival = null; updateRival();
  requestAnimationFrame(() => {
    try {
      const worker = new Worker(new URL('./rival-worker.ts', import.meta.url), { type: 'module' });
      worker.addEventListener('message', (event: MessageEvent<RivalResult>) => { if (rivalKey === key) { rival = event.data; updateRival(); updateStars(); if (finished) saveStars(); } worker.terminate(); });
      worker.addEventListener('error', () => { worker.terminate(); const ready = document.getElementById('rival-ready'); if (ready) ready.textContent = 'Rival unavailable today.'; });
      worker.postMessage(challenge);
    } catch { const ready = document.getElementById('rival-ready'); if (ready) ready.textContent = 'Rival unavailable today.'; }
  });
}
function loadDailyProgress(date: string) {
  try {
    const raw = localStorage.getItem('citizentheory-daily');
    if (raw) { const saved: { date?: unknown; attempts?: unknown; best?: unknown; plots?: unknown } = JSON.parse(raw); if (saved.date === date && typeof saved.attempts === 'number' && typeof saved.best === 'number') return { date, attempts: saved.attempts, best: saved.best, plots: Array.isArray(saved.plots) ? saved.plots.filter((plot): plot is number => typeof plot === 'number' && Number.isInteger(plot) && plot >= 0 && plot < 9) : [] }; }
  } catch { /* Storage is optional. */ }
  return { date, attempts: 0, best: 0, plots: [] };
}
function saveDailyProgress() { try { localStorage.setItem('citizentheory-daily', JSON.stringify(daily)); } catch { /* Storage is optional. */ } }
function updateAttempt() { el('attempt').textContent = `TRY ${started ? daily.attempts : daily.attempts + 1}${daily.best ? ` · TODAY’S BEST ${daily.best}` : ''}`; }
let audio: AudioContext | null = null;
let muted = false;
try { muted = localStorage.getItem('citizentheory-muted') === 'true'; } catch { /* Storage is optional. */ }
function updateSoundButton() { el('sound').textContent = muted ? 'Sound off' : 'Sound on'; el('sound').setAttribute('aria-pressed', String(muted)); }
updateSoundButton();
el('sound').addEventListener('click', () => { muted = !muted; updateSoundButton(); try { localStorage.setItem('citizentheory-muted', String(muted)); } catch { /* Storage is optional. */ } });
function sound(frequency: number, duration = 0.1) {
  if (muted) return;
  try { audio ??= new AudioContext(); void audio.resume(); const oscillator = audio.createOscillator(); const gain = audio.createGain(); oscillator.frequency.value = frequency; gain.gain.setValueAtTime(0.05, audio.currentTime); gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + duration); oscillator.connect(gain); gain.connect(audio.destination); oscillator.start(); oscillator.stop(audio.currentTime + duration); } catch { /* Audio is optional. */ }
}
function feedback(frequency: number) { sound(frequency); try { navigator.vibrate?.(20); } catch { /* Haptics are optional. */ } }
function inspectCitizen(c: Citizen) {
  selectedPlot = null;
  const commitment = c.state === 'walking' && sim.tick < c.commitment ? ` Committed to this destination for ${c.commitment - sim.tick} more ticks.` : '';
  const trait = c.frugality > 1.1 ? 'Careful spender' : 'Easygoing spender';
  el('panel').innerHTML = `<h2>${citizenNames[c.id % citizenNames.length]} · ${trait}</h2><p>${c.state} · Wallet $${c.wallet}</p><p>${c.reason}${commitment}</p><p>Hunger ${Math.round(c.needs[0]!)} · Energy need ${Math.round(c.needs[1]!)} · Fun need ${Math.round(c.needs[2]!)}</p>`;
}
function renderGossip() {
  for (let index = 0; index < 4; index++) {
    const button = document.getElementById(`gossip-${index}`); if (!(button instanceof HTMLButtonElement)) continue;
    const item = gossip.lines[index]; button.hidden = !item; button.textContent = item?.text ?? ''; button.disabled = item?.citizen == null;
  }
}
if (features.gossip) {
  root.insertAdjacentHTML('beforeend', `<aside id="gossip" aria-label="Town gossip">${Array.from({ length: 4 }, (_, index) => `<button id="gossip-${index}" hidden></button>`).join('')}</aside>`);
  for (let index = 0; index < 4; index++) el(`gossip-${index}`).addEventListener('click', () => {
    const citizenId = gossip.lines[index]?.citizen;
    if (citizenId == null) return;
    const citizen = sim.citizens[citizenId]; if (!citizen) return;
    inspectCitizen(citizen);
    if (!reducedMotion && town.citizenVisible[citizenId]) {
      const position = town.citizenPositions[citizenId]!; const camera = town.cameras.main;
      town.tweens.add({ targets: camera, scrollX: camera.scrollX + (position.x - camera.midPoint.x) * 0.2, scrollY: camera.scrollY + (position.y - camera.midPoint.y) * 0.2, duration: 300, yoyo: true, ease: 'Sine.easeInOut' });
    }
  });
}
let reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
try { const stored = localStorage.getItem('citizentheory-reduced-motion'); if (stored !== null) reducedMotion = stored === 'true'; } catch { /* Storage is optional. */ }
function updateMotionButton() { root?.classList.toggle('reduce-motion', reducedMotion); el('motion').setAttribute('aria-pressed', String(reducedMotion)); el('motion').textContent = reducedMotion ? 'Motion off' : 'Reduce motion'; }
updateMotionButton();
el('motion').addEventListener('click', () => { reducedMotion = !reducedMotion; updateMotionButton(); try { localStorage.setItem('citizentheory-reduced-motion', String(reducedMotion)); } catch { /* Storage is optional. */ } });
class Town extends Phaser.Scene {
  graphics!: Phaser.GameObjects.Graphics;
  board!: Phaser.GameObjects.Image;
  plotLabels: Phaser.GameObjects.Text[] = [];
  queueLabels: Phaser.GameObjects.Text[] = [];
  citizenLabels: Phaser.GameObjects.Text[] = [];
  coinLabels: Phaser.GameObjects.Text[] = [];
  shopSprites: Phaser.GameObjects.Image[] = [];
  citizenPositions = Array.from({ length: 30 }, () => ({ x: 0, y: 0 }));
  citizenVisible = Array<boolean>(30).fill(false);
  renderedShops = Array<boolean>(9).fill(false);
  seenSales = Array<number>(9).fill(0);
  constructor() { super('Town'); }
  nudge() {
    if (reducedMotion) return;
    const camera = this.cameras.main;
    this.tweens.killTweensOf(camera);
    this.tweens.add({ targets: camera, zoom: pixelRatio * 1.035, duration: 180, yoyo: true, ease: 'Sine.easeOut' });
  }
  create() {
    // The UI calls the active scene when a replay begins.
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    town = this; this.cameras.main.setZoom(pixelRatio).centerOn(215, 235); for (let scenario = 0; scenario < 3; scenario++) drawBoard(this, `town-board-${scenario}`, scenario); this.board = this.add.image(215, 235, 'town-board-0');
    for (const type of ['cafe', 'restaurant', 'arcade'] as const) { makeShopTexture(this, type, false); makeShopTexture(this, type, true); }
    for (let i = 0; i < 9; i++) { const p = plotPosition(i); this.shopSprites.push(this.add.image(p.x, p.y - 2, 'shop-cafe-open').setVisible(false)); }
    this.graphics = this.add.graphics();
    for (let i = 0; i < 9; i++) {
      const p = plotPosition(i);
      this.plotLabels.push(this.add.text(p.x, p.y, '', { fontFamily: 'Barlow Condensed', fontSize: '14px', color: '#fff8e7', align: 'center', fontStyle: 'bold', stroke: '#2a1a14', strokeThickness: 3 }).setOrigin(0.5));
      this.queueLabels.push(this.add.text(p.x + 33, p.y - 28, '', { fontFamily: 'Barlow Condensed', fontSize: '12px', color: '#2a1a14', fontStyle: 'bold' }).setOrigin(0.5).setVisible(false));
      this.coinLabels.push(this.add.text(p.x, p.y - 35, '', { fontFamily: 'Arial', fontSize: '16px', color: '#355d37', fontStyle: 'bold', stroke: '#fff7e5', strokeThickness: 3 }).setOrigin(0.5).setVisible(false));
    }
    for (let i = 0; i < 30; i++) this.citizenLabels.push(this.add.text(0, 0, '', { fontFamily: 'Arial', fontSize: '12px', backgroundColor: '#fff9e8' }).setOrigin(0.5));
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (!sim || finished || !started) return;
      const hitRadius = features.compactLayout ? 58 : 45;
      for (const shop of sim.shops) { const p = plotPosition(shop.plot); if (Math.abs(pointer.worldX - p.x) < hitRadius && Math.abs(pointer.worldY - p.y) < hitRadius) { showPlot(shop.plot); return; } }
      const citizen = sim.citizens.filter(c => this.citizenVisible[c.id]).map(c => ({ c, d: Math.hypot(this.citizenPositions[c.id]!.x - pointer.worldX, this.citizenPositions[c.id]!.y - pointer.worldY) })).sort((a, b) => a.d - b.d || a.c.id - b.c.id)[0];
      if (citizen && citizen.d < 20) { inspectCitizen(citizen.c); return; }
      for (let i = 0; i < 9; i++) { const p = plotPosition(i); if (Math.abs(pointer.worldX - p.x) < hitRadius && Math.abs(pointer.worldY - p.y) < hitRadius) { showPlot(i); break; } }
    });
  }
  override update(_time: number, delta: number) {
    if (!sim || finished || !started || document.hidden) return;
    if (skipFrame) { skipFrame = false; return; }
    elapsed += delta;
    let advanced = false;
    for (let n = 0; elapsed >= 250 && n < 8 && sim.tick < 480; n++) {
      const before = impact ? sim.citizens.map(c => c.target) : [];
      const gossipBefore = features.gossip ? gossipSnapshot(sim) : null;
      let counterfactual: Simulation | null = null;
      if (impact) { counterfactual = Object.assign(new Simulation(sim.challenge), structuredClone(sim)); const shop = counterfactual.shops.find(item => item.plot === impact?.plot); if (shop) shop.tier = impact.oldTier; counterfactual.step(); }
      sim.step(); elapsed -= 250; advanced = true;
      if (gossipBefore) { gossip.observe(gossipBefore, sim); if (sim.tick % 2 === 0 && gossip.advance(sim.tick)) renderGossip(); }
      if (impact && counterfactual) {
        for (const citizen of sim.citizens) if (citizen.target === impact.plot && before[citizen.id] !== impact.plot && counterfactual.citizens[citizen.id]?.target !== impact.plot) { impact.citizens.add(citizen.id); rings.set(citizen.id, sim.tick + 8); }
        if (sim.tick >= impact.endTick) { const count = impact.citizens.size; const shop = sim.shops.find(item => item.plot === impact?.plot); const difference = impact.newPrice - impact.oldPrice; const change = difference < 0 ? `$${-difference} price cut` : `$${difference} price increase`; const text = count && shop ? `Your ${change} drew ${count} ${count === 1 ? 'citizen' : 'citizens'} to your ${businesses[shop.type].name}.` : 'No one changed their mind. Try a bigger change or another location.'; showMessage(text); if (count && (!bestMove || count > bestMove.count)) bestMove = { count, text }; impact = null; }
      }
      if (sim.tick === 32 && sim.shops.length === 0) showMessage('Tap a plot to build.');
      if (sim.tick === 240) { showMessage('Lunch rush! Everyone’s getting hungry.', 3500, true); sound(640, 0.25); }
    }
    this.drawTown();
    if (!advanced) return;
    el('money').textContent = `$${sim.cash}`;
    for (const [index, id] of ['food', 'energy', 'fun'].entries()) { const mean = sim.citizens.reduce((sum, citizen) => sum + citizen.needs[index]!, 0) / sim.citizens.length; const value = `${Math.round(100 - mean)}%`; el(id).textContent = value; el(id).parentElement?.setAttribute('aria-label', `${['Food', 'Energy', 'Entertainment'][index]} welfare ${value}`); }
    el('worth').textContent = `Net $${sim.cash + Math.floor(sim.shops.reduce((sum, shop) => sum + shop.paid, 0) * 0.7)}`;
    if (selectedPlot !== null) updateShopStats(selectedPlot);
    const score = sim.score().score; el('score-label').textContent = `Score ${score}${daily.best ? ` · Best ${daily.best}` : ''}`; const progress = document.getElementById('score-progress'); if (progress instanceof HTMLProgressElement) progress.value = score;
    if (features.stars && sim.tick % 2 === 0) updateStars();
    const seconds = Math.ceil((480 - sim.tick) / 4); el('time').textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`; el('time').style.setProperty('--remaining', `${seconds / 120 * 100}%`); el('time').classList.toggle('urgent', seconds <= 15);
    if (sim.tick === 480) { finished = true; sound(760, 0.4); void results(); }
  }
  drawTown() {
    const g = this.graphics; g.clear();
    const boardTexture = `town-board-${sim.challenge.scenario}`; if (this.board.texture.key !== boardTexture) this.board.setTexture(boardTexture);
    for (let i = 0; i < 9; i++) {
      const p = plotPosition(i); const shop = sim.shops.find(s => s.plot === i); const label = this.plotLabels[i]!;
      const sprite = this.shopSprites[i]!;
      if (shop) {
        sprite.setVisible(true); const texture = `shop-${shop.type}-${shop.active ? 'busy' : 'open'}`; if (sprite.texture.key !== texture) sprite.setTexture(texture);
        if (!this.renderedShops[i]) { const scale = features.compactLayout ? 1.38 : 1; this.renderedShops[i] = true; if (!reducedMotion) { sprite.setScale(scale * 0.7, scale * 1.1); this.tweens.add({ targets: sprite, scaleX: scale, scaleY: scale, duration: 220, ease: 'Back.Out' }); } else sprite.setScale(scale); }
        const status = sim.cash < businesses[shop.type].operating && !shop.active ? 'CLOSED' : shop.active ? 'BUSY' : 'OPEN';
        const caption = `$${businesses[shop.type].prices[shop.tier]} ${status}`;
        g.fillStyle(palette.ink); g.fillRoundedRect(p.x - 29, p.y + 24, 58, 16, 4);
        this.queueLabels[i]!.setText(String(shop.queue.length)).setVisible(shop.queue.length > 0);
        if (shop.queue.length) { g.fillStyle(palette.gold); g.fillCircle(p.x + 33, p.y - 28, 8); g.lineStyle(1, palette.ink); g.strokeCircle(p.x + 33, p.y - 28, 8); }
        if (label.text !== caption) label.setText(caption); label.setPosition(p.x, p.y + 31).setFontSize(14); sprite.setAlpha(status === 'CLOSED' ? 0.55 : 1);
        if (shop.active) { g.lineStyle(3, 0x3f7454); g.beginPath(); g.arc(p.x + 27, p.y - 24, 7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - shop.active.remaining / businesses[shop.type].duration)); g.strokePath(); }
        if (shop.served > this.seenSales[i]!) {
          const revenue = shop.revenue; const previous = Number(this.coinLabels[i]!.getData('revenue') ?? 0); const coin = this.coinLabels[i]!;
          if (previous < revenue) { combo = sim.tick - lastSaleTick <= 8 ? combo + shop.served - this.seenSales[i]! : 1; lastSaleTick = sim.tick; sound(Math.min(1200, 760 + combo * 55), 0.08); if (!reducedMotion) { this.tweens.killTweensOf(coin); coin.setText(`+$${revenue - previous}${combo > 1 ? `  x${combo}` : ''}`).setPosition(p.x, p.y - 35).setAlpha(1).setVisible(true); this.tweens.add({ targets: coin, y: p.y - 65, alpha: 0, duration: 900, ease: 'Sine.easeOut', onComplete: () => coin.setVisible(false) }); el('money').animate([{ transform: 'scale(1)' }, { transform: 'scale(1.12)' }, { transform: 'scale(1)' }], { duration: 350, easing: 'ease-out' }); } }
          coin.setData('revenue', revenue); this.seenSales[i] = shop.served;
        }
      } else {
        sprite.setVisible(false); this.queueLabels[i]!.setVisible(false); this.renderedShops[i] = false;
        const half = features.compactLayout ? 58 : 42;
        g.fillStyle(palette.ink, 0.24); g.fillRoundedRect(p.x - half + 2, p.y - half + 8, half * 2, half * 2, 8);
        g.fillStyle(palette.grass); g.fillRoundedRect(p.x - half, p.y - half, half * 2, half * 2, 8);
        if (showGhost && daily.plots.includes(i)) { g.fillStyle(palette.paper, 0.15); g.fillRoundedRect(p.x - 23, p.y - 23, 46, 43, 5); g.lineStyle(2, palette.paper, 0.55); g.strokeRoundedRect(p.x - 23, p.y - 23, 46, 43, 5); }
        const chalk = half - 8;
        g.lineStyle(2, palette.paper, 0.85); for (let x = p.x - chalk; x < p.x + chalk; x += 12) { g.lineBetween(x, p.y - chalk, x + 6, p.y - chalk); g.lineBetween(x, p.y + chalk, x + 6, p.y + chalk); } for (let y = p.y - chalk + 5; y < p.y + chalk - 5; y += 12) { g.lineBetween(p.x - chalk, y, p.x - chalk, y + 6); g.lineBetween(p.x + chalk, y, p.x + chalk, y + 6); }
        if (label.text !== '+') label.setText('+'); label.setPosition(p.x, p.y).setFontSize(!reducedMotion && sim.shops.length === 0 && i === 0 && Math.floor(this.time.now / 600) % 2 === 0 ? 38 : 30);
      }
    }
    for (const c of sim.citizens) {
      let x = boardX(c.x); let y = boardY(c.y);
      if (c.state === 'waiting') { const shop = sim.shops.find(s => s.plot === c.target); const index = shop?.queue.findIndex(entry => entry.id === c.id) ?? -1; if (shop && index >= 0) { const p = plotPosition(shop.plot); x = p.x + 20 + index * 13; y = p.y + 43; } }
      const indoors = c.state === 'idle' && Math.abs(c.x - c.homeX) < 2 && Math.abs(c.y - c.homeY) < 2;
      this.citizenVisible[c.id] = c.state !== 'service' && !indoors;
      if (!this.citizenVisible[c.id]) { this.citizenLabels[c.id]!.setVisible(false); continue; }
      this.citizenPositions[c.id]!.x = x; this.citizenPositions[c.id]!.y = y;
      const sway = reducedMotion ? 0 : Math.sin(this.time.now / 250 + c.id) * (c.state === 'walking' ? 2 : 0.7);
      if (!reducedMotion && (rings.get(c.id) ?? 0) > sim.tick && c.target !== null) { const destination = plotPosition(c.target); g.lineStyle(2, 0xf5b746); g.strokeCircle(x, y, 12); g.lineBetween(x, y, x + (destination.x - x) * 0.15, y + (destination.y - y) * 0.15); }
      g.fillStyle(palette.ink, 0.2); g.fillEllipse(x + 2, y + 8, 15, 6);
      g.lineStyle(2, palette.ink); g.fillStyle([palette.cafe, palette.restaurant, palette.arcade, palette.grassShade][c.id % 4]!); g.fillRoundedRect(x - 6, y - 2 + sway, 12, 11, 4); g.strokeRoundedRect(x - 6, y - 2 + sway, 12, 11, 4);
      g.fillStyle(palette.paper); g.fillCircle(x, y - 5 + sway, 5); g.strokeCircle(x, y - 5 + sway, 5);
      if (c.id % 3 === 0) { g.fillStyle(palette.ink); g.fillRect(x - 5, y - 10 + sway, 10, 3); }
      if (c.id % 4 === 0) { g.fillStyle(palette.gold); g.fillCircle(x + 6, y + 3 + sway, 2); }
      const need = Math.max(...c.needs); const bubble = c.wallet < 4 ? 'coin' : need > 75 && c.id % 2 === 0 ? (['plate', 'cup', 'game'] as const)[c.needs.indexOf(need)] : undefined;
      this.citizenLabels[c.id]!.setVisible(false);
      if (bubble) { g.fillStyle(palette.paper); g.fillCircle(x, y - 22 + sway, 8); g.lineStyle(1, palette.ink); g.strokeCircle(x, y - 22 + sway, 8); drawIcon(g, bubble, x, y - 22 + sway, 13, palette.ink); }
    }
    if (sim.tick > 0) { const dusk = sim.tick / 480; g.fillStyle(dusk < 0.5 ? palette.gold : palette.arcade, dusk < 0.5 ? 0.035 + dusk * 0.08 : (dusk - 0.5) * 0.25); g.fillRoundedRect(8, 8, 414, 438, 10); }
  }
}
function showPlot(plot: number) {
  selectedPlot = plot;
  const panel = el('panel'); const shop = sim.shops.find(s => s.plot === plot);
  if (!shop) {
    panel.innerHTML = `<h2>Pick a shop</h2><div class="buttons">${Object.entries(businesses).map(([key, b]) => `<button data-build="${key}">${key === 'cafe' ? icon('cup') : key === 'restaurant' ? icon('plate') : icon('game')} ${b.name}<span>$${Math.round(b.cost * (sim.challenge.modifier === 'construction' ? 0.85 : 1))}</span></button>`).join('')}</div>`;
    panel.querySelectorAll<HTMLButtonElement>('[data-build]').forEach(button => button.addEventListener('click', () => { const key = button.dataset.build; if (key === 'cafe' || key === 'restaurant' || key === 'arcade') { if (!sim.build(plot, key)) showMessage('Not enough cash to open this shop.'); else { showMessage('Doors open. Let’s see who stops by.'); feedback(540); town.nudge(); } showPlot(plot); } }));
  } else {
    const spec = businesses[shop.type]; panel.innerHTML = `<div class="dock-heading"><strong>${spec.name}</strong><span id="shop-stats"></span></div><div class="buttons">${spec.prices.map((price, tier) => `<button data-tier="${tier}" class="${shop.tier === tier ? 'active' : ''}">${['Cheap', 'Standard', 'Expensive'][tier]} ${tier === 0 ? icon('down') : tier === 2 ? icon('up') : ''}<span>$${price}</span></button>`).join('')}</div>`;
    updateShopStats(plot);
    panel.querySelectorAll<HTMLButtonElement>('[data-tier]').forEach(button => button.addEventListener('click', () => { const oldTier = shop.tier; const tier = Number(button.dataset.tier); if (tier !== oldTier && sim.price(plot, tier)) { impact = { plot, oldTier, oldPrice: spec.prices[oldTier]!, newPrice: spec.prices[tier]!, endTick: sim.tick + 24, citizens: new Set() }; feedback(420); town.nudge(); } showPlot(plot); showMessage('New price. Who’s coming in?'); }));
  }
}
function updateShopStats(plot: number) {
  const shop = sim.shops.find(s => s.plot === plot); const stats = document.getElementById('shop-stats');
  if (shop && stats) stats.textContent = `${shop.served} customers · $${shop.revenue} revenue · ${shop.queue.length} waiting`;
}
async function results() {
  root?.classList.add('results');
  root?.scrollTo(0, 0);
  const r = sim.score(); const top = [...sim.shops].sort((a, b) => b.revenue - b.costs - (a.revenue - a.costs))[0];
  const needValues = sim.satisfaction.map(value => value / sim.tick); const weakest = needValues.indexOf(Math.min(...needValues));
  const moneyPoints = Math.round(r.gain / 4); const welfarePoints = r.score - 100 - moneyPoints;
  const next = [240, 380, 405].find(threshold => r.score < threshold);
  const nearMiss = next ? `${next - r.score} ${next - r.score === 1 ? 'point' : 'points'} to ${rating(next)}. One more try?` : 'Gold secured. Nice work.';
  const previousBest = personalBest;
  if (r.score > daily.best) { daily.best = r.score; daily.plots = sim.shops.map(shop => shop.plot); }
  saveDailyProgress();
  el('panel').innerHTML = `<div class="result-stamp">${rating(r.score)}</div><h2><span id="result-score">${r.score}</span> points</h2><p class="near-miss">${nearMiss}</p><p>Base 100 · Money ${moneyPoints >= 0 ? '+' : ''}${moneyPoints} · Happiness +${welfarePoints}</p><div class="result-stats"><span>${icon('people')} ${r.served} customers</span><span>${icon('plate')} ${Math.round(needValues[0]! * 100)}% · ${icon('bolt')} ${Math.round(needValues[1]! * 100)}% · ${icon('game')} ${Math.round(needValues[2]! * 100)}%</span><span>${icon('trophy')} ${top ? businesses[top.type].name : 'No shop yet'}</span></div><p><strong>Your best move</strong> ${bestMove?.text ?? 'No price redirect measured this time.'}</p><p><strong>Try next time</strong> ${['Build a restaurant to help with hunger.', 'Build a café to help with energy.', 'Build an arcade to help with entertainment.'][weakest]}</p>${features.rival ? '<p id="rival-result"></p><button id="rival-toggle">See rival town</button><div id="rival-town" hidden></div>' : ''}${features.stars ? '<p id="stars-result"></p>' : ''}<p id="progress-result"></p><h2>Community Council</h2><p>Vote on tomorrow’s town.</p><div id="votes">Loading Council…</div><div class="buttons result-actions"><button id="replay">PLAY AGAIN</button><button id="share">Copy result</button></div><p>Scores are self-reported.</p><div id="share-fallback"></div>`;
  el('panel').scrollTop = 0;
  if (features.rival) {
    updateRival();
    el('rival-toggle').addEventListener('click', () => {
      const panel = el('rival-town');
      if (!rival) { panel.hidden = false; panel.textContent = 'Rival unavailable.'; return; }
      panel.hidden = !panel.hidden;
      if (!panel.hidden) {
        const layout = Array.from({ length: 9 }, (_, plot) => {
          const shop = rival?.plots.find(item => item.plot === plot);
          return `<span aria-label="${shop ? businesses[shop.type].name : 'Empty plot'}">${shop ? icon(shop.type === 'cafe' ? 'cup' : shop.type === 'restaurant' ? 'plate' : 'game') : '·'}</span>`;
        }).join('');
        panel.innerHTML = `<div class="rival-grid">${layout}</div><p>${rival.moves.join(' ')}</p>`;
      }
    });
  }
  if (features.stars) { const row = document.getElementById('stars-result'); if (row) row.innerHTML = `${starRow(starMask(sim, rival?.score ?? Infinity))} <span>Today's goals</span>`; saveStars(); }
  if (!reducedMotion) { const scoreNode = el('result-score'); const animation = { value: 0 }; town.tweens.add({ targets: animation, value: r.score, duration: 700, onUpdate: () => { scoreNode.textContent = String(Math.round(animation.value)); } }); }
  el('replay').addEventListener('click', () => start(sim.challenge, true));
  el('share').addEventListener('click', () => { const grid = Array.from({ length: 9 }, (_, i) => { const s = sim.shops.find(shop => shop.plot === i); return s ? ({ cafe: '☕', restaurant: '🍽️', arcade: '🎮' })[s.type] : '🌿'; }); const scenario = ['Student Town', 'Tourist Boom', 'Recession'][sim.challenge.scenario]; const link = context.postId ? `https://www.reddit.com/comments/${context.postId.replace(/^t3_/, '')}/` : 'https://developers.reddit.com/apps/citizentheory'; const text = `CitizenTheory ${sim.challenge.date} · ${scenario}\n${grid.slice(0, 3).join('')}\n${grid.slice(3, 6).join('')}\n${grid.slice(6).join('')}\n${r.score} points · ${rating(r.score)} (self-reported)\n${link}`; const fallback = () => { const area = el('share-fallback'); area.innerHTML = '<label for="share-text">Copy your result</label><textarea id="share-text" readonly></textarea>'; const field = document.getElementById('share-text'); if (field instanceof HTMLTextAreaElement) { field.value = text; field.select(); } }; if (!navigator.clipboard) { fallback(); return; } void navigator.clipboard.writeText(text).then(() => showToast('Result copied')).catch(fallback); });
  void fetch('/api/progress', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ score: r.score }) }).then(response => response.ok ? response.json() : null).then((progress: { streak: number; best: number } | null) => { const target = document.getElementById('progress-result'); if (progress && target) { const delta = previousBest ? ` · ${r.score - previousBest >= 0 ? '+' : ''}${r.score - previousBest} vs previous best` : ''; target.textContent = `Day ${progress.streak} · Personal best ${progress.best}${delta}`; } }).catch(() => {});
  await loadVotes();
}
async function loadVotes() {
  const area = el('votes');
  const retry = (message: string) => { area.innerHTML = `<p>${message}</p><button id="retry-votes">Retry Council</button>`; area.querySelector('#retry-votes')?.addEventListener('click', () => { void loadVotes(); }); };
  try { const response = await fetch('/api/council'); if (!response.ok) throw new Error(); const data: { date: string; counts: Record<Choice, number>; choice: Choice | null } = await response.json(); const tomorrow = new Date(`${data.date}T00:00:00Z`); tomorrow.setUTCDate(tomorrow.getUTCDate() + 1); const scenario = ['Student Town', 'Tourist Boom', 'Recession'][Math.floor(tomorrow.getTime() / 86400000) % 3]; area.innerHTML = `<p>Tomorrow: ${scenario}</p><div class="buttons">${(['wages', 'entertainment', 'construction'] as const).map(key => `<button data-vote="${key}" class="${key === data.choice ? 'active' : ''}">${names[key]}<span>${effects[key]}</span><span>${data.counts[key]} ${data.counts[key] === 1 ? 'vote' : 'votes'}</span></button>`).join('')}</div>`; area.querySelectorAll<HTMLButtonElement>('[data-vote]').forEach(button => button.addEventListener('click', () => { void fetch('/api/council', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ date: data.date, choice: button.dataset.vote }) }).then(response => { if (!response.ok) throw new Error(); return loadVotes(); }).catch(() => retry('Vote could not be saved. Sign in and try again.')); })); } catch { retry('Council unavailable.'); }
}
function start(challenge: Challenge, retry = false) {
  sim = new Simulation(challenge);
  daily = loadDailyProgress(challenge.date);
  elapsed = 0; finished = false; started = false; selectedPlot = null; window.clearTimeout(messageTimeout);
  impact = null; bestMove = null; rings.clear(); lastSaleTick = -100; combo = 0; showGhost = true; gossip = new GossipFeed(); if (features.gossip) renderGossip(); el('message').classList.remove('event');
  if (town) {
    town.seenSales.fill(0);
    for (const coin of town.coinLabels) { town.tweens.killTweensOf(coin); coin.setVisible(false).setData('revenue', 0); }
    town.drawTown();
  }
  root?.classList.remove('results');
  root?.classList.add('ready');
  el('money').textContent = '$700'; el('worth').textContent = 'Net $700'; el('time').textContent = '2:00';
  el('scenario').textContent = `${['Student Town', 'Tourist Boom', 'Recession'][challenge.scenario] ?? 'Town'} · ${challenge.date.slice(5)}`;
  el('effect').textContent = `Council: ${names[challenge.modifier]}`;
  el('message').textContent = ''; el('message').classList.remove('visible'); updateAttempt();
  el('panel').innerHTML = `<h2>Ready?</h2><p>Earn money and keep everyone fed, rested and entertained.</p><p>${effects[challenge.modifier]}</p><p id="progress-ready"></p>${features.stars ? `<p id="stars-ready">${starRow(savedStars)} <span>0 total stars</span></p><p class="stars-legend">Silver · Beat rival · Each need ${Math.round((balancedThresholds[challenge.scenario] ?? 0.5) * 100)}%</p>` : ''}${features.rival ? '<p id="rival-ready">Your rival is scouting the town...</p>' : ''}<div class="buttons"><button id="begin">Start today's town</button></div>`;
  prepareRival(challenge);
  loadStars(challenge.date);
  void fetch('/api/progress').then(response => response.ok ? response.json() : null).then((progress: { streak: number; best: number } | null) => {
    const target = document.getElementById('progress-ready');
    if (progress) personalBest = progress.best;
    if (progress && progress.streak && target) target.textContent = `Day ${progress.streak} / Best ${progress.best}`;
  }).catch(() => {});
  const begin = () => {
    daily.attempts++; saveDailyProgress(); started = true; updateAttempt(); root?.classList.remove('ready'); sound(480);
    showMessage('Pick a plot. Open for business.', 6000);
    el('panel').innerHTML = `<h2>Pick a plot</h2><p>Open a shop. See who stops by.</p>${daily.plots.length ? '<button id="ghost-toggle" aria-pressed="true">Hide best-town hint</button>' : ''}`;
    document.getElementById('ghost-toggle')?.addEventListener('click', () => { showGhost = !showGhost; const button = el('ghost-toggle'); button.setAttribute('aria-pressed', String(showGhost)); button.textContent = showGhost ? 'Hide best-town hint' : 'Show best-town hint'; });
  };
  if (retry) { begin(); if (!reducedMotion) { const beat = document.createElement('div'); beat.className = 'retry-beat'; beat.textContent = '3  2  1'; root?.append(beat); window.setTimeout(() => beat.remove(), 700); } }
  else el('begin').addEventListener('click', begin);
}
const game = new Phaser.Game({ type: Phaser.AUTO, parent: 'game-container', width: Math.round(430 * pixelRatio), height: Math.round(470 * pixelRatio), backgroundColor: '#12313a', scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH }, scene: [Town] });
if (features.compactLayout) {
  root.classList.add('compact');
  const observer = new ResizeObserver(entries => {
    const bounds = entries[0]?.contentRect;
    if (!bounds) return;
    root.classList.toggle('wide', bounds.width >= bounds.height * 1.15);
    game.scale.refresh();
    if (features.rival) updateRival();
  });
  observer.observe(root);
}
function loadDaily() {
  el('panel').innerHTML = '<h2>Preparing your town</h2><p>Loading today’s challenge…</p>';
  void fetch('/api/daily').then(response => { if (!response.ok) throw new Error(); return response.json() as Promise<Challenge>; }).then(start).catch(() => { el('panel').innerHTML = '<h2>Town unavailable</h2><p>Could not load today’s challenge.</p><button id="retry-daily">Try again</button>'; el('retry-daily').addEventListener('click', loadDaily); });
}
loadDaily();
