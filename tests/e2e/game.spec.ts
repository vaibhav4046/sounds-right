import { expect, test, type Page } from '@playwright/test';

const SEND = 'Send to Leo’s chat';

function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text()}`);
  });
  return errors;
}

async function openGame(page: Page, mode: 'story' | 'daily') {
  await page.goto('/');
  if (mode === 'daily') {
    await page
      .getByRole('button', { name: /Today’s round/ })
      .first()
      .click();
  } else {
    await page.getByRole('button', { name: 'Play the game' }).click();
    await page.getByRole('button', { name: /Story/ }).click();
  }
  await expect(page.getByRole('button', { name: 'Start writing' })).toBeVisible();
}

async function writeArticle(page: Page) {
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

async function playRound(page: Page, checks = 1) {
  await writeArticle(page);
  for (let i = 0; i < checks; i++)
    await page.locator('.claim:not([aria-disabled="true"])').first().click();
  await page.getByRole('button', { name: /Ask someone/ }).click();
  await expect(page.locator('.score')).toBeVisible();
}

const isActive = (page: Page, name: RegExp) =>
  page.getByRole('button', { name }).evaluate((e) => e === document.activeElement);

async function tabTo(page: Page, name: RegExp, max = 25) {
  for (let i = 0; i < max && !(await isActive(page, name)); i++) await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name })).toBeFocused();
}

test('1 happy path: full story, stars sum matches', async ({ page }) => {
  const errors = watchErrors(page);
  await openGame(page, 'story');
  let sum = 0;
  for (let r = 1; r <= 4; r++) {
    await expect(page.locator('.game-bar__title')).toHaveText(`Round ${r}/4`);
    await playRound(page, 2);
    sum += await page.locator('.rules li.rule--on').count();
    await expect(page.locator('.game-bar__stars')).toHaveAttribute(
      'aria-label',
      `${sum} stars this game`,
    );
    await page.getByRole('button', { name: r === 4 ? 'See your results' : 'Next round' }).click();
  }
  await expect(page.getByRole('heading', { name: 'The 10-second check' })).toBeVisible();
  await expect(page.locator('.tally__big')).toHaveText(`${sum}/12`);
  expect(errors).toEqual([]);
});

test('2 keyboard only daily round', async ({ page }) => {
  await page.goto('/#play');
  await expect(page.getByRole('heading', { name: 'Pick your game' })).toBeFocused();
  await tabTo(page, /Daily/);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Start writing' })).toBeVisible();
  await expect(page.locator('main.stage h1')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Start writing' })).toBeFocused();
  await page.keyboard.press('Enter');
  for (let i = 1; i <= 4; i++) {
    await expect(page.locator('.progress-dots')).toHaveAttribute(
      'aria-label',
      `Sentence ${i} of 4`,
    );
    await expect(page.locator('h1.prompt')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.locator('.option-card').first()).toBeFocused();
    await page.keyboard.press(i % 2 ? 'Enter' : 'Space');
  }
  await expect(page.getByRole('heading', { name: 'Your finished article' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: SEND })).toBeFocused();
  await page.keyboard.press('Space');
  await expect(page.locator('.claim')).toHaveCount(4);
  await expect(page.locator('h1.leo-think')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.locator('.claim').first()).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('.clue')).toHaveCount(1);
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await tabTo(page, /Hold/);
  await page.keyboard.press('Enter');
  await expect(page.locator('.score')).toBeVisible();
  await expect(page.locator('main.stage h1')).toBeFocused();
  await tabTo(page, /See your results|Next round/);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'The 10-second check' })).toBeFocused();
});

test('3 check limits', async ({ page }) => {
  const errors = watchErrors(page);
  await openGame(page, 'story');
  await writeArticle(page);
  const left = () => page.locator('.batteries').getAttribute('aria-label');
  expect(await left()).toBe('3 of 3 checks left');
  const claims = page.locator('.claim');
  await claims.nth(0).click();
  await claims.nth(0).click({ force: true });
  await claims.nth(0).focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Space');
  expect(await left()).toBe('2 of 3 checks left');
  await claims.nth(1).click();
  await claims.nth(2).click();
  expect(await left()).toBe('0 of 3 checks left');
  await claims.nth(3).click({ force: true });
  await claims.nth(3).focus();
  await page.keyboard.press('Enter');
  await claims.nth(3).dispatchEvent('click');
  expect(await left()).toBe('0 of 3 checks left');
  await expect(page.locator('.clue')).toHaveCount(3);
  expect(errors).toEqual([]);
});

test('4 spam clicks', async ({ page }) => {
  const errors = watchErrors(page);
  await openGame(page, 'story');
  await page.getByRole('button', { name: 'Start writing' }).dblclick();
  const dots = page.locator('.progress-dots');
  await page.locator('.option-card').first().click({ clickCount: 3, delay: 10 });
  // a triple click must advance at most one slot
  await expect(dots).toHaveAttribute('aria-label', 'Sentence 2 of 4');
  for (let i = 2; i <= 4; i++) {
    await expect(dots).toHaveAttribute('aria-label', `Sentence ${i} of 4`);
    await page.locator('.option-card').first().click();
  }
  await page.getByRole('button', { name: SEND }).click({ clickCount: 3, delay: 5 });
  await expect(page.locator('.claim')).toHaveCount(4);
  await page.getByRole('button', { name: /Post it/ }).click({ clickCount: 3, delay: 5 });
  await expect(page.locator('.score')).toBeVisible();
  await page.getByRole('button', { name: 'Next round' }).click({ clickCount: 3, delay: 5 });
  await expect(page.locator('.game-bar__title')).toHaveText('Round 2/4');
  await expect(page.getByRole('button', { name: 'Start writing' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('5 back/forward/reload mid-round', async ({ page }) => {
  const errors = watchErrors(page);
  await openGame(page, 'story');
  await page.getByRole('button', { name: 'Start writing' }).click();
  await page.locator('.option-card').first().click();
  const alive = async () => {
    await page.waitForLoadState('domcontentloaded');
    await expect(page.locator('#root')).not.toBeEmpty();
    await expect(page.locator('button:visible').first()).toBeVisible();
  };
  await page.goBack();
  await alive();
  await page.goForward();
  await alive();
  await page.reload();
  await alive();
  await page.goBack();
  await alive();
  await page.goto('/#play');
  await alive();
  await page.getByRole('button', { name: /Daily/ }).click();
  await page.reload();
  await alive();
  expect(errors).toEqual([]);
});

test('6 localStorage blocked', async ({ page }) => {
  const errors = watchErrors(page);
  await page.addInitScript(() => {
    const boom = () => {
      throw new DOMException('blocked', 'SecurityError');
    };
    Storage.prototype.getItem = boom;
    Storage.prototype.setItem = boom;
  });
  await openGame(page, 'daily');
  await playRound(page, 1);
  await page.getByRole('button', { name: /See your results/ }).click();
  await expect(page.getByRole('heading', { name: 'The 10-second check' })).toBeVisible();
  expect(errors).toEqual([]);
});

for (const vp of [
  { name: 'mobile', width: 375, height: 812 },
  { name: 'ipad', width: 768, height: 1024 },
]) {
  test(`7 layout ${vp.name}`, async ({ page }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    const problems: string[] = [];
    const audit = async (label: string) => {
      const w = await page.evaluate(() => ({
        sw: document.scrollingElement!.scrollWidth,
        iw: window.innerWidth,
      }));
      if (w.sw > w.iw) problems.push(`${label}: scrollWidth ${w.sw} > ${w.iw}`);
      const small = await page.evaluate(() =>
        [...document.querySelectorAll('button')]
          .filter((b) => {
            const r = b.getBoundingClientRect();
            return r.width > 0 && r.height > 0 && r.height < 44;
          })
          .map(
            (b) =>
              `${(b.getAttribute('aria-label') || b.textContent || '').trim().slice(0, 30)}=${Math.round(b.getBoundingClientRect().height)}`,
          ),
      );
      if (small.length) problems.push(`${label}: buttons <44px: ${small.join(' | ')}`);
    };
    await page.goto('/');
    await audit('landing');
    await page
      .getByRole('button', { name: /Today’s round/ })
      .first()
      .click();
    await page.getByRole('button', { name: 'Start writing' }).click();
    for (let i = 1; i <= 4; i++) {
      await expect(page.locator('.progress-dots')).toHaveAttribute(
        'aria-label',
        `Sentence ${i} of 4`,
      );
      if (i === 1 || i === 4) await audit(`writing-${i}`);
      await page.locator('.option-card').first().click();
    }
    await audit('article');
    await page.getByRole('button', { name: SEND }).click();
    await page.locator('.claim').first().click();
    await audit('chat');
    await page.getByRole('button', { name: /Hold/ }).click();
    await expect(page.locator('.score')).toBeVisible();
    await audit('reveal');
    await page.getByRole('button', { name: /See your results|Next round/ }).click();
    await expect(page.getByRole('heading', { name: 'The 10-second check' })).toBeVisible();
    await audit('end');
    expect(problems).toEqual([]);
  });
}

test('8 reduced motion playable', async ({ page }) => {
  const errors = watchErrors(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openGame(page, 'daily');
  await playRound(page, 3);
  await page.getByRole('button', { name: /See your results/ }).click();
  await expect(page.getByRole('heading', { name: 'The 10-second check' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('9 teacher summary and only same-origin GETs', async ({ page }) => {
  const reqs: { method: string; url: string }[] = [];
  page.on('request', (r) => reqs.push({ method: r.method(), url: r.url() }));
  await openGame(page, 'daily');
  await playRound(page, 1);
  await page.getByRole('button', { name: /See your results/ }).click();
  await page.getByRole('button', { name: 'For teachers' }).click();
  await expect(page.locator('table.summary tbody tr')).toHaveCount(1);
  const origin = new URL(page.url()).origin;
  const bad = reqs.filter(
    (r) =>
      r.method !== 'GET' ||
      !(r.url.startsWith(origin) || r.url.startsWith('data:') || r.url.startsWith('blob:')),
  );
  expect(bad).toEqual([]);
});

test('10 settings persist across reload', async ({ page }) => {
  await page.goto('/#play');
  await page.getByRole('button', { name: 'Settings' }).click();
  const dlg = page.getByRole('dialog');
  await dlg.getByLabel(/Easy-read/).check();
  await dlg.locator('input[name="size"]').nth(2).check();
  await expect(page.locator('html')).toHaveAttribute('data-easy', 'true');
  await expect(page.locator('html')).toHaveAttribute('data-size', 'xl');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-easy', 'true');
  await expect(page.locator('html')).toHaveAttribute('data-size', 'xl');
});
