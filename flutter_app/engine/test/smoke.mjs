import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
const folder = new URL('../artifacts/', import.meta.url);
await mkdir(folder, { recursive: true });
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL ?? 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage({ viewport: { width: 1000, height: 480 }, hasTouch: true });
  const errors = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
    console.log(m.type(), m.text().slice(0, 800));
  });
  page.on('pageerror', (e) => {
    errors.push(e.message);
    console.error(e.stack);
  });
  await page.addInitScript(() => {
    window.messages = [];
    window.Apex = { postMessage: (value) => window.messages.push(JSON.parse(value)) };
  });
  await page.goto(new URL('../../assets/game/apex.html', import.meta.url).href);
  const send = (data) => page.evaluate((cmd) => window.receive(cmd), data);
  const shot = async (name) => {
    await page.waitForTimeout(450);
    await page.screenshot({ path: new URL(name + '.png', folder).pathname });
  };
  const opts = { track: 0, car: 0, low: false, paint: '#ff5041', mode: 0 };
  assert.equal(await page.evaluate(() => window.messages[0]?.type), 'ready');
  await send({ ...opts, type: 'studio', anchor: 0.65 });
  await shot('studio');
  await send({ ...opts, type: 'race' });
  await shot('start');
  await page.waitForFunction(() => Number(document.querySelector('#kph').textContent) > 60);
  await page.tap('#nitro');
  await shot('race');
  await page.tap('#stop');
  assert.equal(await page.isVisible('#pause'), true);
  await page.tap('#resume');
  await page.tap('#cam');
  await shot('close');
  // Simultaneous contacts must stay independent while drifting.
  const touch = await page.context().newCDPSession(page);
  const points = await page.evaluate(() =>
    ['right', 'brake'].map((id, n) => {
      const box = document.getElementById(id).getBoundingClientRect();
      return { x: box.x + box.width / 2, y: box.y + box.height / 2, id: n + 1 };
    }),
  );
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: points });
  await page.waitForFunction(() => document.getElementById('prompt').textContent.includes('DRIFT'), null, {
    timeout: 8000,
  });
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  if (process.env.FULL) {
    await page.waitForFunction(() => window.messages.some((m) => m.type === 'finish'), null, {
      timeout: 180000,
    });
    const result = await page.evaluate(() => window.messages.find((m) => m.type === 'finish'));
    console.log(result);
    assert.ok(result.time > 20 && result.position >= 1 && result.drift > 0);
  }
  for (const track of [1, 2]) {
    await send({ ...opts, type: 'race', track, car: track, mode: 1, low: true });
    await page.waitForFunction(() => Number(document.querySelector('#kph').textContent) > 35);
    await shot('track' + track);
  }
  await send({ type: 'pause' });
  await page.tap('#quit');
  assert.equal(await page.evaluate(() => window.messages.at(-1).type), 'quit');
  assert.deepEqual(errors, []);
  console.log('3D bridge, all tracks, pause, camera, quit OK');
} finally {
  await browser.close();
}
