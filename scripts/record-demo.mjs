import { chromium } from '@playwright/test';
import { mkdirSync, readdirSync, renameSync } from 'node:fs';
import { join } from 'node:path';

const base = process.argv[2] ?? 'http://localhost:5180';
const videoDir = '.recordings';
const shots = 'docs/screenshots';
mkdirSync(videoDir, { recursive: true });
mkdirSync(shots, { recursive: true });

const pause = (page, ms) => page.waitForTimeout(ms);

async function glide(page, locator) {
  const box = await locator.boundingBox();
  if (box) await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 18 });
}

async function writeArticle(page, { linger }) {
  for (let slot = 0; slot < 4; slot++) {
    const cards = page.locator('.option-card');
    await cards.first().waitFor();
    const count = await cards.count();
    let best = 0;
    let bestValue = -1;
    for (let i = 0; i < count; i++) {
      if (linger) {
        await glide(page, cards.nth(i));
        await pause(page, linger);
      }
      const value = Number(await cards.nth(i).locator('[role=meter]').getAttribute('aria-valuenow'));
      if (value > bestValue) [best, bestValue] = [i, value];
    }
    await glide(page, cards.nth(best));
    if (slot === 1) await page.screenshot({ path: join(shots, 'writing.png') });
    await cards.nth(best).click();
    await pause(page, linger ? 700 : 150);
  }
}

async function chatAndDecide(page, { linger, shot }) {
  await page.getByRole('button', { name: /Send to Leo/ }).click();
  await pause(page, linger ? 1600 : 200);
  const claims = page.locator('.claim');
  for (const i of [1, 2, 3]) {
    await glide(page, claims.nth(i));
    await claims.nth(i).click();
    await pause(page, linger ? 1100 : 120);
  }
  if (shot) await page.screenshot({ path: join(shots, 'chat.png') });
  await page.getByRole('button', { name: /Hold/ }).click();
}

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1280, height: 800 },
  recordVideo: { dir: videoDir, size: { width: 1280, height: 800 } },
});
const page = await context.newPage();

await page.goto(base);
await pause(page, 1500);
for (const [x, y] of [[1100, 300], [900, 650], [1180, 700], [700, 400]]) {
  await page.mouse.move(x, y, { steps: 20 });
  await pause(page, 350);
}
await page.screenshot({ path: join(shots, 'landing.png') });
await glide(page, page.getByRole('button', { name: 'Play the game' }));
await pause(page, 400);
await page.getByRole('button', { name: 'Play the game' }).click();
await pause(page, 900);
await page.screenshot({ path: join(shots, 'menu.png') });
await page.getByRole('button', { name: /Story/ }).click();
await pause(page, 1300);
await page.getByRole('button', { name: 'Start writing' }).click();
await pause(page, 600);
await writeArticle(page, { linger: 420 });
await pause(page, 2200);
await page.screenshot({ path: join(shots, 'article.png') });
await chatAndDecide(page, { linger: true, shot: true });
await pause(page, 2600);
await page.screenshot({ path: join(shots, 'reveal.png') });
await page.mouse.wheel(0, 500);
await pause(page, 2400);
await context.close();

const recorded = readdirSync(videoDir).filter((f) => f.endsWith('.webm'));
renameSync(join(videoDir, recorded.at(-1)), join(videoDir, 'demo.webm'));

const quick = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const fast = await quick.newPage();
await fast.goto(`${base}/#play`);
await fast.getByRole('button', { name: /Daily/ }).click();
await fast.getByRole('button', { name: 'Start writing' }).click();
await writeArticle(fast, { linger: 0 });
await chatAndDecide(fast, { linger: false, shot: false });
await fast.getByRole('button', { name: /See your results/ }).click();
await pause(fast, 1600);
await fast.screenshot({ path: join(shots, 'end.png'), fullPage: true });
await quick.close();

const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const mobile = await phone.newPage();
await mobile.goto(base);
await pause(mobile, 1200);
await mobile.screenshot({ path: join(shots, 'mobile.png') });
await phone.close();
const extra = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const tour = await extra.newPage();
await tour.goto(base);
await tour.locator('#tutorial').scrollIntoViewIfNeeded();
await tour.locator('.tutorial .option-card').first().click();
await pause(tour, 700);
await tour.locator('#tutorial').screenshot({ path: join(shots, 'tutorial.png') });
await tour.getByRole('button', { name: /Open Pip/ }).first().click();
await pause(tour, 900);
await tour.screenshot({ path: join(shots, 'locker.png') });
await tour.goto(`${base}/#royale`);
await tour.reload();
await tour.getByRole('button', { name: 'Create room' }).click();
await tour.locator('.lobby__code').waitFor({ timeout: 20000 });
const code = await tour.locator('.lobby__code').innerText();
const guest = await extra.browser().newContext({ viewport: { width: 390, height: 844 } });
const guestPage = await guest.newPage();
await guestPage.goto(`${base}/#royale/${code}`);
await guestPage.locator('.lobby__wait').waitFor({ timeout: 20000 });
await pause(tour, 2500);
await tour.screenshot({ path: join(shots, 'online-lobby.png') });
await guestPage.screenshot({ path: join(shots, 'online-phone.png') });
await guest.close();
await tour.goto(`${base}/#make`);
await tour.reload();
await pause(tour, 1200);
await tour.screenshot({ path: join(shots, 'maker.png') });
await extra.close();
await browser.close();
console.log('recorded', join(videoDir, 'demo.webm'));
