import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';

const SEND = 'Send to Leo’s chat';
const LOCKER = /Pip’s locker/;

function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text()}`);
  });
  return errors;
}

const seed = (page: Page, items: Record<string, string>) =>
  page.addInitScript((kv) => {
    for (const [k, v] of Object.entries(kv)) localStorage.setItem(k, v);
  }, items);

const progressWith = (over: Record<string, unknown>) =>
  JSON.stringify({
    streak: 0,
    bestStreak: 0,
    lastDay: null,
    totalStars: 0,
    roundsPlayed: 0,
    badges: [],
    ...over,
  });

async function openLockerFromLanding(page: Page) {
  const opener = page.getByRole('button', { name: 'Open Pip’s locker' });
  await opener.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  return { opener, dialog };
}

const item = (page: Page, name: string) =>
  page.getByRole('dialog').getByRole('button', { name: new RegExp(`^${name}`) });

async function tabTo(page: Page, loc: Locator, max = 10) {
  const on = () => loc.evaluate((e) => e === document.activeElement);
  for (let i = 0; i < max && !(await on()); i++) await page.keyboard.press('Tab');
  for (let i = 0; i < max && !(await on()); i++) await page.keyboard.press('Shift+Tab');
  await expect(loc).toBeFocused();
}

async function writeToChat(page: Page) {
  await page.getByRole('button', { name: 'Start writing' }).click();
  for (let i = 1; i <= 4; i++) {
    await expect(page.locator('.progress-dots')).toHaveAttribute(
      'aria-label',
      `Sentence ${i} of 4`,
    );
    await page.locator('.option-card').first().click();
  }
  await page.getByRole('button', { name: SEND }).click();
  await expect(page.locator('.claim')).toHaveCount(4);
}

/** Checks 3 claims and makes the call that matches the evidence. Returns stars earned. */
async function playMatchingRound(page: Page) {
  await writeToChat(page);
  for (let i = 0; i < 3; i++)
    await page.locator('.claim:not([aria-disabled="true"])').first().click();
  const verdicts = await page.locator('.clue__verdict').allInnerTexts();
  const hasFake = verdicts.some((v) => /Not found/.test(v));
  const allFound = verdicts.every((v) => /Found/.test(v) && !/Not found/.test(v));
  const name = hasFake ? /Hold/ : allFound ? /Post it/ : /Ask someone/;
  await page.getByRole('button', { name }).click();
  await expect(page.locator('.score')).toBeVisible();
  return page.locator('.rules li.rule--on').count();
}

// ---------- A. tutorial ----------
test('A tutorial gating, back, try again', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/#tutorial');
  const sec = page.locator('#tutorial');
  await sec.scrollIntoViewIfNeeded();
  const next = sec.getByRole('button', { name: 'Next', exact: true });
  const steps = sec.locator('.tutorial__steps');
  await expect(steps).toHaveAttribute('aria-label', 'Step 1 of 4');
  await expect(next).toBeDisabled();
  await sec.locator('.option-card').first().click();
  await expect(next).toBeEnabled();
  await next.click();
  await expect(steps).toHaveAttribute('aria-label', 'Step 2 of 4');
  await expect(next).toBeDisabled();
  await sec.getByRole('button', { name: 'Back' }).click();
  await expect(steps).toHaveAttribute('aria-label', 'Step 1 of 4');
  await next.click();
  await sec.locator('.claim').click();
  await expect(next).toBeEnabled();
  await next.click();
  await expect(steps).toHaveAttribute('aria-label', 'Step 3 of 4');
  await expect(next).toBeDisabled();
  await sec.getByRole('button', { name: 'Hold', exact: true }).click();
  await expect(next).toBeEnabled();
  await next.click();
  await expect(steps).toHaveAttribute('aria-label', 'Step 4 of 4');
  await sec.getByRole('button', { name: 'Try again' }).click();
  await expect(steps).toHaveAttribute('aria-label', 'Step 1 of 4');
  await expect(next).toBeDisabled();
  await expect(sec.locator('.option-card[aria-pressed="true"]')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('A tutorial keyboard only', async ({ page }) => {
  await page.goto('/#tutorial');
  const sec = page.locator('#tutorial');
  await sec.scrollIntoViewIfNeeded();
  const steps = sec.locator('.tutorial__steps');
  const next = sec.getByRole('button', { name: 'Next', exact: true });
  // Pressing Next disables it for the next step; focus must not fall back to <body>.
  const expectFocusKept = async () => {
    await page.waitForTimeout(200);
    expect
      .soft(
        await page.locator('#tutorial :focus').count(),
        'focus stays inside the tutorial after Next',
      )
      .toBe(1);
  };
  // Re-anchor focus (so the rest of the flow still runs) when the app dropped it.
  const resume = () => sec.locator('[role="slider"]').focus();
  await resume();
  await page.keyboard.press('Tab');
  await expect(sec.locator('.option-card').first()).toBeFocused();
  await page.keyboard.press('Enter');
  await tabTo(page, next);
  await page.keyboard.press('Space');
  await expect(steps).toHaveAttribute('aria-label', 'Step 2 of 4');
  await expectFocusKept();
  await resume();
  await tabTo(page, sec.locator('.claim'));
  await page.keyboard.press('Enter');
  await tabTo(page, next);
  await page.keyboard.press('Enter');
  await expect(steps).toHaveAttribute('aria-label', 'Step 3 of 4');
  await expectFocusKept();
  await resume();
  await tabTo(page, sec.getByRole('button', { name: 'Ask', exact: true }));
  await page.keyboard.press('Enter');
  await tabTo(page, next);
  await page.keyboard.press('Enter');
  await expect(steps).toHaveAttribute('aria-label', 'Step 4 of 4');
  await expectFocusKept();
  await resume();
  await tabTo(page, sec.getByRole('button', { name: 'Try again' }));
  await page.keyboard.press('Enter');
  await expect(steps).toHaveAttribute('aria-label', 'Step 1 of 4');
});

// ---------- B. locker ----------
test('B locked items cannot be applied; unlocked persist', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  const { dialog } = await openLockerFromLanding(page);
  const crown = item(page, 'Crown');
  await expect(crown).toHaveAttribute('aria-disabled', 'true');
  await crown.click({ force: true });
  await crown.focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Space');
  await expect(crown).toHaveAttribute('aria-pressed', 'false');
  await expect(item(page, 'Crest')).toHaveAttribute('aria-pressed', 'true');
  expect(await page.evaluate(() => localStorage.getItem('sr:pip') ?? '')).not.toContain('crown');
  await item(page, 'Coral').click();
  await expect(item(page, 'Coral')).toHaveAttribute('aria-pressed', 'true');
  await item(page, 'Antenna').click();
  await dialog.getByRole('button', { name: 'Close' }).click();
  await page.reload();
  await openLockerFromLanding(page);
  await expect(item(page, 'Coral')).toHaveAttribute('aria-pressed', 'true');
  await expect(item(page, 'Antenna')).toHaveAttribute('aria-pressed', 'true');
  expect(errors).toEqual([]);
});

for (const [label, value] of [
  ['crown with 0 stars', '{"topper":"crown","body":"midnight","eyes":"ring"}'],
  ['garbage JSON', 'not json{{{'],
  ['wrong types', '{"topper":42,"body":null,"eyes":["orb"],"glow":{}}'],
  ['JSON null', 'null'],
  ['prototype keys', '{"__proto__":{"topper":"crown"},"constructor":"x"}'],
] as const) {
  test(`B tampered sr:pip falls back: ${label}`, async ({ page }) => {
    const errors = watchErrors(page);
    await seed(page, { 'sr:pip': value });
    await page.goto('/');
    await expect(page.locator('#root')).not.toBeEmpty();
    await openLockerFromLanding(page);
    for (const n of ['Crown', 'Midnight', 'Ring'])
      await expect(item(page, n)).toHaveAttribute('aria-pressed', 'false');
    for (const n of ['Mint', 'Orb', 'Cyan', 'Crest'])
      await expect(item(page, n)).toHaveAttribute('aria-pressed', 'true');
    expect(errors).toEqual([]);
  });
}

test('B 30 stars unlocks Crown; Escape closes and restores focus', async ({ page }) => {
  await seed(page, { 'sr:progress': progressWith({ totalStars: 30 }) });
  await page.goto('/');
  const { opener } = await openLockerFromLanding(page);
  const crown = item(page, 'Crown');
  await expect(crown).toHaveAttribute('aria-disabled', 'false');
  await crown.click();
  await expect(crown).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(opener).toBeFocused();
});

test('B locker from the menu card; Escape returns focus to the card', async ({ page }) => {
  await page.goto('/#play');
  const card = page.getByRole('button', { name: LOCKER });
  await card.click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(card).toBeFocused();
});

// ---------- C. 3D Pip ----------
test('C Pip slider: arrow keys, drag, touch-action', async ({ page }) => {
  await page.goto('/');
  const slider = page.locator('#pip [role="slider"]');
  await slider.scrollIntoViewIfNeeded();
  await slider.focus();
  const val = async () => Number(await slider.getAttribute('aria-valuenow'));
  const a = await val();
  await page.keyboard.press('ArrowRight');
  expect(await val()).toBe((a + 15) % 360);
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  expect(await val()).toBe((a - 15 + 360) % 360);
  const box = (await slider.boundingBox())!;
  const before = await val();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 60, box.y + box.height / 2, { steps: 5 });
  await page.mouse.up();
  expect(await val()).not.toBe(before);
});

test('C Pip slider does not trap vertical touch scroll (mobile)', async ({ browser }) => {
  const ctx = await browser.newContext({
    viewport: { width: 375, height: 812 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await ctx.newPage();
  await page.goto('/');
  const slider = page.locator('#pip [role="slider"]');
  await slider.scrollIntoViewIfNeeded();
  expect(await slider.evaluate((e) => getComputedStyle(e).touchAction)).toContain('pan-y');
  const box = (await slider.boundingBox())!;
  const cdp = await ctx.newCDPSession(page);
  const y0 = await page.evaluate(() => scrollY);
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  expect(
    await page.evaluate((pt) => !!document.elementFromPoint(pt.x, pt.y)?.closest('.pip3d'), {
      x,
      y,
    }),
  ).toBe(true);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  for (let i = 1; i <= 10; i++)
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x, y: y - i * 25 }],
    });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(y0 + 50);
  await ctx.close();
});

// ---------- D. class codes ----------
async function joinClass(page: Page, code: string) {
  await page.goto('/#play');
  await page.locator('#class-code').fill(code);
  await page.getByRole('button', { name: 'Join', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Start writing' })).toBeVisible();
  const topic = await page.locator('main.stage h1').innerText();
  const bar = await page.locator('.game-bar__title').innerText();
  await page.getByRole('button', { name: 'Start writing' }).click();
  const options = await page.locator('.option-card .option-card__text').allInnerTexts();
  return { topic, bar, options };
}

test('D class code Join validation', async ({ page }) => {
  await page.goto('/#play');
  const join = page.getByRole('button', { name: 'Join', exact: true });
  const input = page.locator('#class-code');
  await expect(join).toBeDisabled();
  for (const bad of ['A', 'AB', 'ABC', '!!!!', '   ', 'AB C']) {
    await input.fill(bad);
    await expect(join, `code "${bad}"`).toBeDisabled();
  }
  await input.fill('ABCD');
  await expect(join).toBeEnabled();
  await input.fill('ABCDEFGHIJ');
  await expect(join, '10 chars exceeds the 8 limit').toBeDisabled();
  await input.fill('<b>x</b>');
  await expect(join).toBeDisabled();
});

test('D same code, separate contexts: same topic and slot-1 order', async ({ browser }) => {
  const results = [];
  for (const code of ['ABC12', 'abc12']) {
    const ctx = await browser.newContext();
    results.push(await joinClass(await ctx.newPage(), code));
    await ctx.close();
  }
  const [a, b] = results;
  expect(a!.bar).toContain('Class ABC12');
  expect(b!.bar).toContain('Class ABC12');
  expect(b!.topic).toBe(a!.topic);
  expect(b!.options).toEqual(a!.options);
});

test('D different codes give more than one first round (informational)', async ({ browser }) => {
  const seen = new Set<string>();
  for (const code of ['ABC12', 'ZZZ99', 'QRS45', 'MNP67']) {
    const ctx = await browser.newContext();
    const r = await joinClass(await ctx.newPage(), code);
    seen.add(`${r.topic}|${r.options.join(',')}`);
    await ctx.close();
  }
  expect(seen.size).toBeGreaterThan(1);
});

// ---------- E. unlock card ----------
test('E end screen shows New for Pip after crossing 3 stars', async ({ page }) => {
  await seed(page, { 'sr:progress': progressWith({ totalStars: 2 }) });
  await page.goto('/');
  await page
    .getByRole('button', { name: /Today’s round/ })
    .first()
    .click();
  await expect(page.getByRole('button', { name: 'Start writing' })).toBeVisible();
  const earned = await playMatchingRound(page);
  expect(earned, 'a matching call over 3 checks should earn a star').toBeGreaterThanOrEqual(1);
  await page.getByRole('button', { name: /See your results/ }).click();
  await expect(page.getByRole('heading', { name: 'New for Pip!' })).toBeVisible();
  const text = await page.locator('#unlocks-title').locator('xpath=..').innerText();
  expect(text).toContain('Grape');
  expect(text).toContain('Visor');
});

// ---------- F. axe ----------
async function scan(page: Page, label: string) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze();
  return violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map(
      (v) =>
        `${label}: ${v.id} (${v.impact}) -> ${v.nodes
          .map((n) => n.target.join(' '))
          .slice(0, 4)
          .join(' ; ')}`,
    );
}

test('F axe: landing, tutorial, menu, game screens, locker', async ({ page }) => {
  test.setTimeout(120_000);
  const bad: string[] = [];
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  bad.push(...(await scan(page, 'landing')));
  await page.goto('/#tutorial');
  await page.locator('#tutorial').scrollIntoViewIfNeeded();
  await page.locator('#tutorial .option-card').first().click();
  bad.push(...(await scan(page, 'tutorial')));
  await page.goto('/');
  await openLockerFromLanding(page);
  bad.push(...(await scan(page, 'locker-dialog')));
  await page.keyboard.press('Escape');
  await page.goto('/#play');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Pick your game' })).toBeVisible();
  bad.push(...(await scan(page, 'menu')));
  await page.getByRole('button', { name: /Daily/ }).click();
  await page.getByRole('button', { name: 'Start writing' }).click();
  await expect(page.locator('.option-card').first()).toBeVisible();
  bad.push(...(await scan(page, 'writing')));
  for (let i = 1; i <= 4; i++) {
    await expect(page.locator('.progress-dots')).toHaveAttribute(
      'aria-label',
      `Sentence ${i} of 4`,
    );
    await page.locator('.option-card').first().click();
  }
  await page.getByRole('button', { name: SEND }).click();
  await page.locator('.claim').first().click();
  bad.push(...(await scan(page, 'chat')));
  await page.getByRole('button', { name: /Hold/ }).click();
  await expect(page.locator('.score')).toBeVisible();
  await expect(page.locator('.stamp').last()).toBeVisible();
  await page.waitForTimeout(1500); // let stamp/slam animations finish so contrast is measured on final colours
  bad.push(...(await scan(page, 'reveal')));
  await page.getByRole('button', { name: /See your results/ }).click();
  await expect(page.getByRole('heading', { name: 'The 10-second check' })).toBeVisible();
  bad.push(...(await scan(page, 'end')));
  expect(bad).toEqual([]);
});

// ---------- G. horizontal scroll ----------
for (const vp of [
  { name: 'mobile', width: 375, height: 812 },
  { name: 'ipad', width: 768, height: 1024 },
]) {
  test(`G no horizontal scroll ${vp.name}: landing, tutorial, pip, locker, menu`, async ({
    page,
  }) => {
    await page.setViewportSize(vp);
    const problems: string[] = [];
    const audit = async (label: string) => {
      const w = await page.evaluate(() => ({
        sw: document.scrollingElement!.scrollWidth,
        iw: innerWidth,
      }));
      if (w.sw > w.iw) problems.push(`${label}: scrollWidth ${w.sw} > ${w.iw}`);
      const small = await page.evaluate(() =>
        [...document.querySelectorAll('button:not([disabled])')]
          .filter((b) => {
            const r = b.getBoundingClientRect();
            return r.width > 0 && r.height > 0 && r.height < 44;
          })
          .map(
            (b) =>
              `${(b.getAttribute('aria-label') || b.textContent || '').trim().slice(0, 25)}=${Math.round(b.getBoundingClientRect().height)}`,
          ),
      );
      if (small.length) problems.push(`${label}: buttons <44px: ${small.join(' | ')}`);
    };
    const tut = page.locator('#tutorial');
    const next = tut.getByRole('button', { name: 'Next', exact: true });
    await page.goto('/');
    await audit('landing-top');
    await tut.scrollIntoViewIfNeeded();
    await audit('tutorial-1');
    await tut.locator('.option-card').first().click();
    await next.click();
    await tut.locator('.claim').click();
    await audit('tutorial-2');
    await next.click();
    await tut.getByRole('button', { name: 'Hold', exact: true }).click();
    await audit('tutorial-3');
    await next.click();
    await audit('tutorial-4');
    await page.locator('#pip').scrollIntoViewIfNeeded();
    await audit('pip-section');
    await openLockerFromLanding(page);
    await audit('locker');
    const dlg = await page.getByRole('dialog').boundingBox();
    if (dlg && dlg.x + dlg.width > vp.width + 1)
      problems.push(`locker dialog right edge ${Math.round(dlg.x + dlg.width)} > ${vp.width}`);
    await page.keyboard.press('Escape');
    await page.goto('/#play');
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Pick your game' })).toBeVisible();
    await audit('menu');
    expect(problems).toEqual([]);
  });
}
