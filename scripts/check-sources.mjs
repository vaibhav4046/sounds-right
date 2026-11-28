import { chromium } from '@playwright/test';
import { readdirSync, readFileSync } from 'node:fs';
const dir = 'src/content/rounds/';
const urls = new Map();
for (const f of readdirSync(dir)) {
  const r = JSON.parse(readFileSync(dir + f, 'utf8'));
  for (const s of r.slots) for (const o of s.options) if (o.source) urls.set(o.source, `${f.slice(0, 2)} ${o.id}`);
}
const browser = await chromium.launch();
const ctx = await browser.newContext({ userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36' });
const page = await ctx.newPage();
let ok = 0;
for (const [url, where] of urls) {
  try {
    const res = await page.goto(url, { timeout: 25000, waitUntil: 'domcontentloaded' });
    const title = (await page.title()).slice(0, 60);
    const good = res && res.status() < 400 && !/not found|404|access denied/i.test(title);
    if (good) ok++;
    console.log(`${good ? 'OK ' : 'BAD'} ${res?.status()} ${where} | ${title}`);
  } catch (e) {
    console.log(`ERR ${where} ${url} ${String(e).slice(0, 60)}`);
  }
}
console.log(`${ok}/${urls.size} sources opened`);
await browser.close();
