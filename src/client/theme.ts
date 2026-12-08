import type Phaser from 'phaser';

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

export function drawBoard(scene: Phaser.Scene, key: string) {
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
  for (const x of [50, 160, 270, 380]) {
    g.lineStyle(27, p.sidewalk); g.lineBetween(x, 20, x, 430);
    g.lineStyle(19, p.road); g.lineBetween(x, 20, x, 430);
    g.lineStyle(1, p.lane, 0.8); for (let y = 26; y < 430; y += 18) g.lineBetween(x, y, x, y + 7);
  }
  for (const y of [70, 185, 300, 415]) {
    g.lineStyle(27, p.sidewalk); g.lineBetween(16, y, 414, y);
    g.lineStyle(19, p.road); g.lineBetween(16, y, 414, y);
    g.lineStyle(1, p.lane, 0.8); for (let x = 20; x < 410; x += 18) g.lineBetween(x, y, x + 7, y);
    for (const x of [50, 160, 270, 380]) { g.fillStyle(p.lane, 0.85); for (let k = -6; k <= 6; k += 4) g.fillRect(x + k, y - 12, 2, 5); }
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
  g.generateTexture(key, 430, 470); g.destroy();
}
