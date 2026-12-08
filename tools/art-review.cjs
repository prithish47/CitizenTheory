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
    for (const [width, height] of [[390, 844], [360, 640], [1280, 800]]) {
      const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
      await page.route('**/api/daily', route => route.fulfill({ json: { date: '2026-12-08', seed: 123, scenario: 0, modifier: 'wages' } }));
      await page.route('**/api/progress', route => route.fulfill({ json: { streak: 3, best: 412 } }));
      await page.route('**/api/council', route => route.fulfill({ json: { date: '2026-12-08', counts: { wages: 1, entertainment: 3, construction: 2 }, choice: 'entertainment' } }));
      page.on('pageerror', error => console.log(`${width}x${height} PAGE ERROR ${error.message}`));
      await page.goto('http://127.0.0.1:4178/splash.html'); await page.screenshot({ path: path.join(output, `${width}x${height}-splash.png`) });
      await page.clock.install();
      await page.goto('http://127.0.0.1:4178/game.html');
      await page.waitForSelector('#begin', { timeout: 15000 }); await page.clock.runFor(500);
      await page.screenshot({ path: path.join(output, `${width}x${height}-ready.png`) });
      await page.click('#begin'); await page.clock.runFor(1000); await page.screenshot({ path: path.join(output, `${width}x${height}-empty.png`) });
      const canvas = page.locator('canvas'); const box = await canvas.boundingBox();
      if (!box) throw new Error('Canvas is missing');
      await page.mouse.click(box.x + box.width * 105 / 430, box.y + box.height * 125 / 470);
      await page.click('[data-build="cafe"]'); await page.clock.runFor(20000);
      await page.screenshot({ path: path.join(output, `${width}x${height}-mid.png`) });
      await page.clock.runFor(42000); await page.screenshot({ path: path.join(output, `${width}x${height}-lunch.png`) });
      await page.clock.runFor(61000); await page.waitForSelector('#replay', { timeout: 10000 });
      await page.screenshot({ path: path.join(output, `${width}x${height}-result.png`), fullPage: true });
      await page.click('#replay');
      await page.waitForSelector('#begin', { state: 'detached', timeout: 1000 });
      await page.clock.runFor(200);
      await page.screenshot({ path: path.join(output, `${width}x${height}-retry.png`) });
      const retryBox = await canvas.boundingBox();
      if (!retryBox) throw new Error('Canvas is missing after retry');
      await page.mouse.click(retryBox.x + retryBox.width * 105 / 430, retryBox.y + retryBox.height * 125 / 470);
      await page.waitForSelector('[data-build="cafe"]', { timeout: 1000 });
      console.log(`${width}x${height}: one-tap retry accepts a build`);
      console.log(`${width}x${height}: captured all states`);
      await page.close();
    }
  } finally { await browser.close(); server.close(); }
});
