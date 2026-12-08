import type Phaser from 'phaser';
import type { BusinessType } from '../shared/simulation';
import { features } from './features';

// Shared colors for the hand-painted town and its interface.
export const palette = {
  ink: 0x2a1a14, paper: 0xf4e9d2, grass: 0x5e8c4a, grassLight: 0x7fae5f,
  grassShade: 0x456d38, road: 0x4a4a55, sidewalk: 0xc9b99a, lane: 0xf3dfb4,
  cafe: 0xd96b4a, cafeShade: 0x98452f, cafeLight: 0xefaa85,
  restaurant: 0xe9b23a, restaurantShade: 0x9d681d, roof: 0xb3392f,
  arcade: 0x2e2a6b, arcadeShade: 0x1d1946, magenta: 0xff4fa3, cyan: 0x35e0e6,
  gold: 0xffc933, danger: 0xe5484d, success: 0x3fbf7f,
  table: 0x84583c, tableShade: 0x503426, white: 0xfff8e7,
};

export function drawIcon(g: Phaser.GameObjects.Graphics, kind: 'cup' | 'plate' | 'game' | 'coin' | 'heart' | 'bolt' | 'clock', x: number, y: number, size: number, color = palette.paper) {
  const s = size / 20; g.lineStyle(Math.max(1.5, 2 * s), color);
  if (kind === 'cup') { g.strokeRoundedRect(x - 7 * s, y - 5 * s, 12 * s, 10 * s, 2 * s); g.beginPath(); g.arc(x + 5 * s, y - s, 4 * s, -Math.PI / 2, Math.PI / 2); g.strokePath(); g.lineBetween(x - 8 * s, y + 7 * s, x + 7 * s, y + 7 * s); }
  if (kind === 'plate') { g.strokeCircle(x, y, 6 * s); g.strokeCircle(x, y, 3 * s); g.lineBetween(x - 9 * s, y - 6 * s, x - 9 * s, y + 7 * s); g.lineBetween(x + 9 * s, y - 6 * s, x + 9 * s, y + 7 * s); }
  if (kind === 'game') { g.strokeRoundedRect(x - 9 * s, y - 5 * s, 18 * s, 11 * s, 4 * s); g.lineBetween(x - 6 * s, y, x - 2 * s, y); g.lineBetween(x - 4 * s, y - 2 * s, x - 4 * s, y + 2 * s); g.strokeCircle(x + 4 * s, y, s); }
  if (kind === 'coin') { g.strokeCircle(x, y, 7 * s); g.lineBetween(x, y - 4 * s, x, y + 4 * s); }
  if (kind === 'heart') { g.beginPath(); g.moveTo(x, y + 7 * s); g.lineTo(x - 7 * s, y); g.arc(x - 4 * s, y - 2 * s, 3 * s, Math.PI, 0); g.arc(x + 4 * s, y - 2 * s, 3 * s, Math.PI, 0); g.lineTo(x, y + 7 * s); g.strokePath(); }
  if (kind === 'bolt') { g.beginPath(); g.moveTo(x + s, y - 8 * s); g.lineTo(x - 5 * s, y + s); g.lineTo(x, y + s); g.lineTo(x - s, y + 8 * s); g.lineTo(x + 6 * s, y - 2 * s); g.lineTo(x + s, y - 2 * s); g.strokePath(); }
  if (kind === 'clock') { g.strokeCircle(x, y, 7 * s); g.lineBetween(x, y, x, y - 4 * s); g.lineBetween(x, y, x + 4 * s, y + 2 * s); }
}

export function makeShopTexture(scene: Phaser.Scene, type: BusinessType, busy: boolean) {
  const g = scene.make.graphics({ x: 0, y: 0 }); const p = palette;
  const body = type === 'cafe' ? p.cafe : type === 'restaurant' ? p.restaurant : p.arcade;
  const shade = type === 'cafe' ? p.cafeShade : type === 'restaurant' ? p.restaurantShade : p.arcadeShade;
  g.fillStyle(p.ink, 0.25); g.fillRoundedRect(5, 15, 76, 62, 7);
  g.fillStyle(shade); g.fillRoundedRect(2, 13, 76, 62, 6);
  g.lineStyle(2, p.ink); g.strokeRoundedRect(2, 13, 76, 62, 6);
  g.fillStyle(body); g.fillRoundedRect(2, 5, 76, 59, 6); g.strokeRoundedRect(2, 5, 76, 59, 6);
  g.lineStyle(2, p.paper, 0.45); g.lineBetween(7, 10, 72, 10);
  if (type === 'cafe') {
    g.fillStyle(p.paper); g.fillRect(6, 14, 68, 12);
    g.fillStyle(p.cafeShade); for (let i = 0; i < 5; i++) g.fillRect(6 + i * 14, 14, 7, 12);
    g.fillStyle(p.ink); g.fillRect(11, 59, 2, 10); g.fillRect(66, 59, 2, 10);
    g.fillStyle(p.white); g.fillCircle(12, 60, 6); g.fillCircle(67, 60, 6);
    g.lineStyle(1, p.ink); g.strokeCircle(12, 60, 6); g.strokeCircle(67, 60, 6);
    g.fillStyle(p.cafe); g.fillTriangle(12, 54, 12, 60, 6, 60); g.fillTriangle(67, 54, 67, 60, 61, 60);
  } else if (type === 'restaurant') {
    g.fillStyle(p.roof); g.fillTriangle(0, 18, 40, 0, 80, 18); g.lineStyle(2, p.ink); g.beginPath(); g.moveTo(0, 18); g.lineTo(40, 0); g.lineTo(80, 18); g.closePath(); g.strokePath();
    g.fillStyle(p.ink); g.fillRect(57, 2, 9, 10); g.fillStyle(p.roof); g.fillRect(59, 1, 5, 10);
  } else {
    g.fillStyle(p.magenta); g.fillRoundedRect(5, 8, 70, 12, 4); g.lineStyle(2, p.cyan); g.strokeRoundedRect(6, 9, 68, 10, 3);
  }
  g.fillStyle(busy ? p.gold : p.road); g.fillRoundedRect(10, 31, 19, 19, 2); g.fillRoundedRect(51, 31, 19, 19, 2);
  g.lineStyle(1, p.ink); g.strokeRoundedRect(10, 31, 19, 19, 2); g.strokeRoundedRect(51, 31, 19, 19, 2);
  g.fillStyle(p.ink); g.fillRoundedRect(32, 37, 16, 27, 2); g.fillStyle(p.paper); g.fillCircle(44, 51, 1.5);
  g.fillStyle(p.ink); g.fillCircle(40, 26, 10); drawIcon(g, type === 'cafe' ? 'cup' : type === 'restaurant' ? 'plate' : 'game', 40, 26, 15);
  g.generateTexture(`shop-${type}-${busy ? 'busy' : 'open'}`, 84, 80); g.destroy();
}

export function drawBoard(scene: Phaser.Scene, key: string, scenario: number) {
  const g = scene.make.graphics({ x: 0, y: 0 });
  const p = palette;
  g.fillStyle(p.tableShade); g.fillRoundedRect(0, 8, 430, 462, 16);
  g.fillStyle(p.table); g.fillRoundedRect(0, 0, 430, 458, 16);
  g.lineStyle(3, p.ink); g.strokeRoundedRect(2, 2, 426, 452, 14);
  g.fillStyle(p.grass); g.fillRoundedRect(8, 8, 414, 438, 10);
  g.fillStyle(p.grassLight); g.fillRoundedRect(10, 10, 410, 428, 8);
  // A fixed visual pattern keeps the board identical on every replay.
  for (let i = 0; i < 190; i++) {
    const x = 12 + (i * 71 + 17) % 405; const y = 14 + (i * 113 + 29) % 420;
    g.fillStyle(i % 4 === 0 ? p.paper : p.grassShade, i % 4 === 0 ? 0.5 : 0.24);
    g.fillCircle(x, y, i % 7 === 0 ? 2 : 1);
  }
  const roadsX = features.compactLayout ? [24, 151, 279, 406] : [50, 160, 270, 380];
  const roadsY = features.compactLayout ? [48, 178, 308, 438] : [70, 185, 300, 415];
  for (const x of roadsX) {
    g.lineStyle(27, p.sidewalk); g.lineBetween(x, 20, x, 430);
    g.lineStyle(19, p.road); g.lineBetween(x, 20, x, 430);
    g.lineStyle(1, p.lane, 0.8); for (let y = 26; y < 430; y += 18) g.lineBetween(x, y, x, y + 7);
  }
  for (const y of roadsY) {
    g.lineStyle(27, p.sidewalk); g.lineBetween(16, y, 414, y);
    g.lineStyle(19, p.road); g.lineBetween(16, y, 414, y);
    g.lineStyle(1, p.lane, 0.8); for (let x = 20; x < 410; x += 18) g.lineBetween(x, y, x + 7, y);
    for (const x of roadsX) { g.fillStyle(p.lane, 0.85); for (let k = -6; k <= 6; k += 4) g.fillRect(x + k, y - 12, 2, 5); }
  }
  for (const x of [8, 401]) for (const y of [28, 200, 390]) {
    g.fillStyle(p.ink, 0.25); g.fillEllipse(x + 12, y + 27, 24, 7);
    g.fillStyle(p.ink); g.fillTriangle(x, y + 11, x + 11, y - 1, x + 23, y + 11);
    g.fillStyle(y === 200 ? p.roof : p.cafeShade); g.fillTriangle(x + 2, y + 10, x + 11, y + 1, x + 21, y + 10);
    g.fillStyle(p.paper); g.fillRect(x + 3, y + 10, 17, 15);
    g.lineStyle(1, p.ink); g.strokeRect(x + 3, y + 10, 17, 15);
    g.fillStyle(p.ink); g.fillRect(x + 10, y + 16, 5, 9);
  }
  // Tiny trees and street furniture frame the plots without obscuring taps.
  for (const [x, y] of [[24, 160], [405, 150], [25, 335], [405, 335], [25, 58], [405, 56]]) {
    g.fillStyle(p.ink, 0.25); g.fillEllipse(x! + 3, y! + 8, 17, 7);
    g.fillStyle(p.tableShade); g.fillRect(x! - 2, y! - 4, 4, 12);
    g.lineStyle(1.5, p.ink); g.fillStyle(p.grassShade); g.fillCircle(x!, y! - 7, 8); g.strokeCircle(x!, y! - 7, 8);
    g.fillStyle(p.grassLight); g.fillCircle(x! - 3, y! - 10, 4);
  }
  for (const [x, y] of [[24, 110], [405, 250], [24, 280], [405, 380]]) {
    g.fillStyle(p.ink); g.fillRoundedRect(x! - 6, y!, 12, 5, 2); g.fillRect(x! - 5, y! + 4, 2, 4); g.fillRect(x! + 3, y! + 4, 2, 4);
    g.fillStyle(p.cafeLight); g.fillRect(x! - 5, y! + 1, 10, 2);
  }
  if (scenario === 0) {
    // Student Town has strings of warm lights and paper notices.
    g.lineStyle(1, p.ink); g.lineBetween(60, 24, 365, 24);
    for (let x = 70; x < 365; x += 22) { g.fillStyle(p.gold); g.fillCircle(x, 27, 2); }
    g.fillStyle(p.paper); g.fillRect(15, 238, 12, 15); g.lineStyle(1, p.ink); g.strokeRect(15, 238, 12, 15);
  } else if (scenario === 1) {
    // Tourist Town has a little bus stop and balloon clusters.
    g.fillStyle(p.paper); g.fillRoundedRect(165, 28, 98, 29, 4); g.lineStyle(2, p.ink); g.strokeRoundedRect(165, 28, 98, 29, 4);
    g.fillStyle(p.cafe); g.fillRect(169, 34, 90, 9); g.fillStyle(p.road); g.fillCircle(178, 56, 4); g.fillCircle(248, 56, 4);
    for (const x of [300, 311, 322]) { g.fillStyle(x === 311 ? p.gold : p.cafe); g.fillCircle(x, 34 + x % 3, 5); g.lineStyle(1, p.ink); g.lineBetween(x, 39, x - 2, 53); }
  } else {
    // Recession adds subdued notices and sparse rain marks.
    g.fillStyle(p.sidewalk); g.fillRect(180, 28, 70, 25); g.lineStyle(2, p.ink); g.strokeRect(180, 28, 70, 25);
    g.lineBetween(186, 34, 244, 48); g.lineBetween(244, 34, 186, 48);
    g.lineStyle(1, p.paper, 0.6); for (let x = 72; x < 365; x += 24) g.lineBetween(x, 27, x - 3, 34);
  }
  g.generateTexture(key, 430, 470); g.destroy();
}
