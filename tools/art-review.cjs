const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright-core');

const root = path.resolve('dist/client');
const server = http.createServer((req, res) => {
  const requested = decodeURIComponent((req.url || '/').split('?')[0]);
  const file = path.resolve(root, '.' + requested);
  if (!file.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
  const ext = path.extname(file);
  res.setHeader('Content-Type', { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png' }[ext] || 'application/octet-stream');
  fs.createReadStream(file).on('error', () => { if (!res.headersSent) res.writeHead(404); res.end(); }).pipe(res);
});
server.listen(4178, '127.0.0.1', async () => {
  const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--no-sandbox'] });
  const output = process.argv[2] || path.join(process.env.TEMP, 'citizentheory-art-review');
  fs.mkdirSync(output, { recursive: true });
  try {
    const sizes = process.argv.includes('--one') ? [[390, 844]] : [[390, 844], [360, 640], [900, 745], [1280, 800]];
    for (const [width, height] of sizes) {
      const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
      await page.route('**/api/daily', route => route.fulfill({ json: { date: '2026-12-08', seed: 123, scenario: 0, modifier: 'wages' } }));
      await page.route('**/api/progress', route => route.fulfill({ json: { streak: 3, best: 412 } }));
      let savedStarMask = 0;
      await page.route('**/api/stars**', route => {
        if (route.request().method() === 'POST') {
          const input = route.request().postDataJSON();
          if (input.date !== '2026-12-08' || !Number.isInteger(input.mask) || input.mask < 0 || input.mask > 7) return route.fulfill({ status: 400 });
          savedStarMask |= input.mask;
          return route.fulfill({ json: { mask: savedStarMask } });
        }
        return route.fulfill({ json: { mask: savedStarMask, total: 0, authenticated: true } });
      });
      await page.route('**/api/council', route => route.fulfill({ json: { date: '2026-12-08', counts: { wages: 1, entertainment: 3, construction: 2 }, choice: 'entertainment' } }));
      page.on('pageerror', error => console.log(`${width}x${height} PAGE ERROR ${error.message}`));
      await page.goto('http://127.0.0.1:4178/splash.html'); await page.screenshot({ path: path.join(output, `${width}x${height}-splash.png`) });
      await page.clock.install();
      await page.goto('http://127.0.0.1:4178/game.html');
      await page.waitForSelector('#begin', { timeout: 15000 }); await page.clock.runFor(500);
      if (await page.locator('#stars-ready').count()) console.log(`${width}x${height}: daily stars rendered`);
      const rivalReady = page.locator('#rival-ready');
      if (await rivalReady.count()) {
        await rivalReady.filter({ hasText: "Today's rival:" }).waitFor({ timeout: 10000 });
        console.log(`${width}x${height}: rival worker completed`);
      }
      await page.screenshot({ path: path.join(output, `${width}x${height}-ready.png`) });
      await page.click('#begin'); await page.clock.runFor(1000); await page.screenshot({ path: path.join(output, `${width}x${height}-empty.png`) });
      const canvas = page.locator('canvas'); const box = await canvas.boundingBox();
      if (!box) throw new Error('Canvas is missing');
      const boardBefore = await page.locator('#game-container').boundingBox();
      const firstPlot = { x: 215 + (105 - 215) * 1.155, y: 240 + (125 - 240) * 1.13 };
      await page.mouse.click(box.x + box.width * firstPlot.x / 430, box.y + box.height * firstPlot.y / 470);
      const boardSelected = await page.locator('#game-container').boundingBox();
      if (!boardBefore || !boardSelected) throw new Error('Board region missing');
      const changed = ['x', 'y', 'width', 'height'].some(key => Math.abs(boardBefore[key] - boardSelected[key]) > 1);
      console.log(`${width}x${height}: canvas ${box.width.toFixed(1)}x${box.height.toFixed(1)}, plot ${(116 * box.width / 430).toFixed(1)} CSS px, board ${changed ? 'MOVED' : 'stable'}`);
      await page.click('[data-build="cafe"]'); await page.clock.runFor(4000);
      const gossipLine = page.locator('#gossip button:not([hidden]):not([disabled])').first();
      if (await gossipLine.count()) {
        await gossipLine.click();
        const selectedFromGossip = (await page.locator('#panel').textContent()).includes('spender');
        console.log(`${width}x${height}: gossip tap ${selectedFromGossip ? 'selected a citizen' : 'FAILED'}`);
        await page.clock.runFor(700);
      }
      // Repeat the exact deterministic actions to locate a visible pedestrian.
      const { Simulation } = await import('../src/shared/simulation.ts');
      const game = new Simulation({ date: '2026-12-08', seed: 123, scenario: 0, modifier: 'wages' });
      for (let i = 0; i < 4; i++) game.step();
      game.build(0, 'cafe');
      const clock = await page.locator('#time').textContent();
      const [minutes, seconds] = clock.split(':').map(Number);
      const ticks = Math.max(0, (120 - (minutes * 60 + seconds)) * 4);
      for (let i = 4; i < ticks; i++) game.step();
      const candidates = game.citizens.filter(c => (c.state === 'walking' || (c.state === 'idle' && (Math.abs(c.x - c.homeX) >= 2 || Math.abs(c.y - c.homeY) >= 2))) && Math.hypot(c.x - 105, c.y - 125) > 70);
      let citizenSelected = false;
      for (const candidate of candidates) {
        const rect = await canvas.boundingBox(); const x = Math.max(10, Math.min(420, 215 + (candidate.x - 215) * 1.155)); const y = Math.max(10, Math.min(450, 240 + (candidate.y - 240) * 1.13));
        await page.mouse.click(rect.x + rect.width * x / 430, rect.y + rect.height * y / 470);
        if ((await page.locator('#panel').textContent()).includes('spender')) { citizenSelected = true; break; }
      }
      console.log(`${width}x${height}: citizen inspector ${citizenSelected ? 'selected' : 'NOT SELECTED'}`);
      await page.screenshot({ path: path.join(output, `${width}x${height}-citizen.png`) });
      if (process.argv.includes('--inspect-only')) { await page.close(); continue; }
      await page.mouse.click(box.x + box.width * firstPlot.x / 430, box.y + box.height * firstPlot.y / 470);
      await page.clock.runFor(16000);
      const boardAfterBuild = await page.locator('#game-container').boundingBox();
      if (!boardAfterBuild || ['x', 'y', 'width', 'height'].some(key => Math.abs(boardBefore[key] - boardAfterBuild[key]) > 1)) throw new Error('Board moved after selecting a shop');
      await page.screenshot({ path: path.join(output, `${width}x${height}-shop.png`) });
      await page.clock.runFor(42000); await page.screenshot({ path: path.join(output, `${width}x${height}-lunch.png`) });
      await page.clock.runFor(61000); await page.waitForSelector('#replay', { timeout: 10000 });
      await page.screenshot({ path: path.join(output, `${width}x${height}-result.png`), fullPage: true });
      const rivalToggle = page.locator('#rival-toggle');
      if (await rivalToggle.count()) {
        await rivalToggle.click();
        if (await page.locator('.rival-grid span').count() !== 9) throw new Error('Rival town did not render nine plots');
        await rivalToggle.click();
        console.log(`${width}x${height}: rival town toggles`);
      }
      if (await page.locator('#stars-result .star').count() === 3) console.log(`${width}x${height}: result stars rendered`);
      await page.click('#replay');
      await page.waitForSelector('#begin', { state: 'detached', timeout: 1000 });
      await page.clock.runFor(200);
      await page.screenshot({ path: path.join(output, `${width}x${height}-retry.png`) });
      const retryBox = await canvas.boundingBox();
      if (!retryBox) throw new Error('Canvas is missing after retry');
      await page.mouse.click(retryBox.x + retryBox.width * firstPlot.x / 430, retryBox.y + retryBox.height * firstPlot.y / 470);
      await page.waitForSelector('[data-build="cafe"]', { timeout: 1000 });
      console.log(`${width}x${height}: one-tap retry accepts a build`);
      console.log(`${width}x${height}: captured all states`);
      await page.close();
    }
    const highDensity = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    await highDensity.route('**/api/daily', route => route.fulfill({ json: { date: '2026-12-08', seed: 123, scenario: 0, modifier: 'wages' } }));
    await highDensity.route('**/api/progress', route => route.fulfill({ json: { streak: 0, best: 0 } }));
    await highDensity.goto('http://127.0.0.1:4178/game.html'); await highDensity.waitForSelector('#begin'); await highDensity.click('#begin');
    const hidpiCanvas = highDensity.locator('canvas'); const bounds = await hidpiCanvas.boundingBox();
    const backing = await hidpiCanvas.evaluate(canvas => ({ width: canvas.width, height: canvas.height }));
    await highDensity.mouse.click(bounds.x + bounds.width * (215 + (105 - 215) * 1.155) / 430, bounds.y + bounds.height * (240 + (125 - 240) * 1.13) / 470);
    await highDensity.waitForSelector('[data-build="cafe"]', { timeout: 1000 });
    console.log(`HiDPI: ${backing.width}x${backing.height} backing pixels, tap successful`);
    await highDensity.close();
  } finally { await browser.close(); server.close(); }
});
