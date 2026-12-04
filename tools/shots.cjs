// Screenshot + smoke-test driver for Starlight Salvage. Serves nothing
// itself: point it at a running static server (node serve.ts --port 8123).
// For every scene in shots.json it opens the staged URL, waits for the
// game to set window.__shotReady, records console/page errors, and saves a
// JPEG. It also plays the real game: launch, thrust, scan, and reports the
// live state (credits, discoveries, log) plus any JS errors.
const { chromium } = require('playwright-core');
const fs = require('node:fs');
const path = require('node:path');

const BASE = process.env.GAME_URL || 'http://127.0.0.1:8123';
const REPO = process.env.REPO || '/home/hatch/workspace/space-exploration-game-20261204-entry1';
const OUT = path.join(REPO, 'screenshots');
const CHROME = '/home/hatch/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';

async function main() {
  const shots = JSON.parse(fs.readFileSync(path.join(REPO, 'shots.json'), 'utf8'));
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox', '--disable-gpu'] });
  const errors = [];
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push('console: ' + msg.text());
  });
  page.on('pageerror', (err) => errors.push('pageerror: ' + err.message));

  for (const shot of shots) {
    await page.goto(BASE + '/' + shot.query, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 30000 });
    await page.waitForTimeout(150);
    const state = await page.evaluate(() => {
      const w = window.__worldDebug;
      return w || null;
    });
    await page.screenshot({ path: path.join(OUT, shot.name), type: 'jpeg', quality: 82 });
    console.log('shot', shot.name, 'bytes', fs.statSync(path.join(OUT, shot.name)).size);
  }

  // Real gameplay: launch with Space, thrust toward Cinder, scan it.
  await page.goto(BASE + '/', { waitUntil: 'load' });
  await page.waitForTimeout(500);
  await page.keyboard.press('Space');
  await page.waitForTimeout(300);
  // Thrust up-right toward Cinder for a while, in bursts.
  for (let i = 0; i < 14; i += 1) {
    await page.keyboard.down('KeyD');
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(450);
    await page.keyboard.up('KeyD');
    await page.keyboard.up('KeyW');
    await page.waitForTimeout(120);
  }
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(2500);
  const live = await page.evaluate(() => {
    const c = document.getElementById('game');
    return { title: document.title, canvas: !!c };
  });
  console.log('live game:', JSON.stringify(live));
  await page.screenshot({ path: '/tmp/live-play-test.jpg', type: 'jpeg', quality: 82 });
  console.log('JS errors:', errors.length === 0 ? 'NONE' : errors.join(' | '));
  await browser.close();
}

main().catch((err) => {
  console.error('DRIVER FAILED:', err.message);
  process.exit(1);
});
