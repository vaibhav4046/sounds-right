import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';

type Role = 'ai' | 'human';

function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  return errors;
}

async function newPlayers(browser: Browser, n: number) {
  const contexts: BrowserContext[] = [];
  const pages: Page[] = [];
  for (let i = 0; i < n; i++) {
    const ctx = await browser.newContext();
    contexts.push(ctx);
    pages.push(await ctx.newPage());
  }
  return { contexts, pages, close: () => Promise.all(contexts.map((c) => c.close())) };
}

/** Host creates a room, the others join by link. Returns the room code. */
async function openRoom(pages: Page[], rounds = 2) {
  const [host, ...guests] = pages as [Page, ...Page[]];
  await host.goto('/#royale');
  await host.locator('#royale-rounds').fill(String(rounds));
  await host.getByRole('button', { name: 'Create room' }).click();
  await expect(host.locator('.lobby__code')).toBeVisible();
  const code = (await host.locator('.lobby__code').innerText()).trim();
  for (const guest of guests) {
    await guest.goto(`/#royale/${code}`);
    await expect(guest.locator('.lobby__code')).toHaveText(code);
  }
  await expect(host.locator('.player-chips li')).toHaveCount(pages.length);
  return code;
}

/** Plays whatever each player can do now until every page shows the leaderboard. */
async function driveToResults(pages: Page[], roles: Map<Page, Role>) {
  const deadline = Date.now() + 75_000;
  const done = new Set<Page>();
  while (done.size < pages.length) {
    if (Date.now() > deadline) throw new Error('Timed out: not every player reached the results');
    for (const page of pages) {
      if (done.has(page)) continue;
      if ((await page.locator('.leaderboard').count()) > 0) {
        done.add(page);
        continue;
      }
      const chip =
        (await page
          .locator('.chip')
          .first()
          .innerText({ timeout: 500 })
          .catch(() => '')) ?? '';
      if (/you are an ai/i.test(chip)) {
        roles.set(page, 'ai');
        await page
          .locator('.option-card')
          .first()
          .click({ timeout: 2000 })
          .catch(() => undefined);
      } else if (/you are human/i.test(chip)) {
        roles.set(page, 'human');
        await page
          .locator('.claim')
          .first()
          .click({ timeout: 2000 })
          .catch(() => undefined);
        await page
          .getByRole('button', { name: /Ask someone/ })
          .click({ timeout: 2000 })
          .catch(() => undefined);
      } else {
        const send = page.getByRole('button', { name: 'Send it to the Humans' });
        if ((await send.count()) > 0) {
          roles.set(page, 'ai');
          await send.click({ timeout: 2000 }).catch(() => undefined);
        }
      }
    }
    await pages[0]!.waitForTimeout(400);
  }
}

test('royale: 3 players, 2 rounds, roles swap, podium', async ({ browser }) => {
  test.setTimeout(180_000);
  const { pages, close } = await newPlayers(browser, 3);
  const errors = pages.map(watchErrors);
  const [host, ...guests] = pages as [Page, Page, Page];
  await openRoom(pages, 2);

  // a non-host never sees the Start button and is told to wait
  for (const guest of guests) {
    await expect(guest.getByRole('button', { name: /^Start \d+-round game/ })).toHaveCount(0);
    await expect(guest.getByText('Waiting for the host to start')).toBeVisible();
  }
  await host.getByRole('button', { name: 'Start 2-round game' }).click();

  const round1 = new Map<Page, Role>();
  await driveToResults(pages, round1);
  for (const p of pages) {
    await expect(p.locator('.leaderboard li')).toHaveCount(3);
    await expect(p.getByRole('heading', { name: 'Round 1 results' })).toBeVisible();
  }
  expect([...round1.values()]).toContain('ai');
  expect([...round1.values()]).toContain('human');
  for (const guest of guests) {
    await expect(guest.getByRole('button', { name: /Next round|Show the podium/ })).toHaveCount(0);
  }

  await host.getByRole('button', { name: 'Next round (roles swap)' }).click();
  for (const p of pages)
    await expect(p.getByRole('heading', { name: 'Round 1 results' })).toHaveCount(0);
  const round2 = new Map<Page, Role>();
  await driveToResults(pages, round2);
  for (const p of pages)
    await expect(p.getByRole('heading', { name: 'Round 2 results' })).toBeVisible();
  const changed = pages.filter((p) => round1.get(p) !== round2.get(p));
  expect(changed.length, 'roles should swap between rounds').toBeGreaterThan(0);

  await host.getByRole('button', { name: 'Show the podium' }).click();
  for (const p of pages) {
    await expect(p.locator('.podium')).toBeVisible();
    await expect(p.getByText(/You finished #\d of 3/)).toBeVisible();
  }
  expect(errors.flat()).toEqual([]);
  await close();
});

test('royale: reload mid-round keeps the seat', async ({ browser }) => {
  const { pages, close } = await newPlayers(browser, 2);
  const [host, guest] = pages as [Page, Page];
  const code = await openRoom(pages, 1);
  await host.getByRole('button', { name: 'Start 1-round game' }).click();
  await expect(guest.locator('.chip, .waiting').first()).toBeVisible();
  await guest.reload();
  await expect(guest.getByText(`Room ${code}`)).toBeVisible();
  await expect(guest.getByRole('heading', { name: 'AI vs Humans' })).toHaveCount(0);
  await expect(guest.locator('.chip, .waiting').first()).toBeVisible();
  // host reload too, from the bare #royale URL (seat only in sessionStorage)
  await host.goto('/#royale');
  await host.reload();
  await expect(host.getByText(`Room ${code}`)).toBeVisible();
  await close();
});

test('royale: bad codes show a friendly error', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/#royale/ZZZZ9');
  const alert = page.getByRole('alert');
  await expect(alert).toBeVisible();
  const text = await alert.innerText();
  expect(text).not.toMatch(
    /undefined|\[object|Unexpected token|SQL|ECONN|stack|TypeError|<\/?\w+>/i,
  );
  expect(text.length).toBeGreaterThan(5);
  await page.goto('/#royale');
  await page.reload();
  const input = page.locator('#royale-code');
  const join = page.getByRole('button', { name: 'Join', exact: true });
  await expect(join).toBeDisabled();
  await input.fill('AB');
  await expect(join).toBeDisabled();
  await input.fill('NOPE7');
  await join.click();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'AI vs Humans' })).toBeVisible();
  expect(errors).toEqual([]);
});

// ---------- maker ----------
const field = (page: Page, label: string | RegExp) => page.getByLabel(label).first();

test('maker: validation errors, share, play from a fresh context', async ({ page, browser }) => {
  const errors = watchErrors(page);
  await page.goto('/#make');
  const check = page.locator('.maker__check');
  await expect(check).toHaveClass(/is-good/);

  const topic = field(page, /^Topic/);
  const original = await topic.inputValue();
  await topic.fill('www.x.com');
  await expect(check).toHaveClass(/is-bad/);
  await expect(check).toContainText(/link/i);
  await expect(page.getByRole('button', { name: 'Share it' })).toHaveAttribute(
    'aria-disabled',
    'true',
  );
  await page.getByRole('button', { name: 'Share it' }).dispatchEvent('click');
  await expect(page.locator('.maker__shared')).toHaveCount(0);

  await topic.fill('Mail me at kid@example.com?');
  await expect(check).toHaveClass(/is-bad/);
  await topic.fill('Call 07123 456 789?');
  await expect(check).toHaveClass(/is-bad/);
  await topic.fill(original);
  await expect(check).toHaveClass(/is-good/);

  const opt = field(page, /^Option 1 /);
  const optText = await opt.inputValue();
  await opt.fill('');
  await expect(check).toHaveClass(/is-bad/);
  await opt.fill(optText);
  await expect(check).toHaveClass(/is-good/);

  const title = 'Is my e2e test round fair?';
  await topic.fill(title);
  await expect(check).toHaveClass(/is-good/);
  await page.getByRole('button', { name: 'Share it' }).click();
  const codeEl = page.locator('.maker__shared .lobby__code');
  await expect(codeEl).toBeVisible();
  const code = (await codeEl.innerText()).trim();
  expect(code).toMatch(/^[A-Z0-9]{4,8}$/);

  const ctx = await browser.newContext();
  const fresh = await ctx.newPage();
  const freshErrors = watchErrors(fresh);
  await fresh.goto(`/#round/${code}`);
  await expect(fresh.getByRole('button', { name: 'Start writing' })).toBeVisible();
  await expect(fresh.locator('.game-bar__title')).toHaveText('Round 1/1');
  await expect(fresh.locator('main.stage h1')).toHaveText(title);
  await fresh.reload();
  await expect(fresh.getByRole('button', { name: 'Start writing' })).toBeVisible();
  await expect(fresh.locator('.game-bar__title')).toHaveText('Round 1/1');
  await expect(fresh.locator('main.stage h1')).toHaveText(title);

  // landing code box also finds it
  const viaLanding = await ctx.newPage();
  await viaLanding.goto('/');
  await viaLanding.locator('#round-code').fill(code.toLowerCase());
  await viaLanding.getByRole('button', { name: 'Play', exact: true }).last().click();
  await expect(viaLanding.locator('main.stage h1')).toHaveText(title);

  // unknown code: no blank page
  const bad = await ctx.newPage();
  await bad.goto('/#round/ZZZZ9');
  await expect(bad.locator('#root')).not.toBeEmpty();
  await expect(bad.locator('button:visible').first()).toBeVisible();
  expect(await bad.locator('body').innerText()).not.toMatch(/undefined|\[object|Unexpected token/);
  expect([...errors, ...freshErrors]).toEqual([]);
  await ctx.close();
});

test('shared round: server error page or no network shows a friendly message', async ({ page }) => {
  const raw = /Unexpected token|is not valid JSON|Failed to fetch|NetworkError|Load failed/i;

  await page.route('**/api/rounds**', (route) =>
    route.fulfill({ status: 502, contentType: 'text/html', body: '<html>Bad gateway</html>' }),
  );
  await page.goto('/#round/ABCD2');
  await expect(page.getByRole('heading', { name: 'Could not open that round' })).toBeVisible();
  expect(await page.locator('main').innerText()).not.toMatch(raw);

  await page.unroute('**/api/rounds**');
  await page.route('**/api/rounds**', (route) => route.abort('internetdisconnected'));
  await page.goto('/#round/ABCD3');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Could not open that round' })).toBeVisible();
  expect(await page.locator('main').innerText()).not.toMatch(raw);
});

test('landing has AI vs Humans and Round Maker sections', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'AI vs Humans' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Play online' }).last()).toHaveAttribute(
    'href',
    '#royale',
  );
  await expect(page.getByRole('heading', { name: 'Make your own round' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Open Round Maker' })).toHaveAttribute(
    'href',
    '#make',
  );
});

// ---------- axe + mobile ----------
async function serious(page: Page, label: string) {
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

test('axe: #royale home, lobby and #make', async ({ browser }) => {
  test.setTimeout(90_000);
  const { pages, close } = await newPlayers(browser, 2);
  const [host] = pages as [Page, Page];
  const bad: string[] = [];
  await host.goto('/#royale');
  await expect(host.getByRole('heading', { name: 'AI vs Humans' })).toBeVisible();
  await host.waitForTimeout(1200);
  bad.push(...(await serious(host, 'royale-home')));
  await openRoom(pages, 1);
  await host.waitForTimeout(1200);
  bad.push(...(await serious(host, 'royale-lobby')));
  await host.goto('/#make');
  await host.reload();
  await expect(host.locator('.maker__check')).toBeVisible();
  bad.push(...(await serious(host, 'make')));
  await host.getByRole('button', { name: 'Share it' }).click();
  await expect(host.locator('.maker__shared .lobby__code')).toBeVisible();
  bad.push(...(await serious(host, 'make-shared')));
  expect(bad).toEqual([]);
  await close();
});

test('mobile 375: no horizontal scroll on landing, #royale, lobby, #make', async ({ browser }) => {
  test.setTimeout(90_000);
  const ctxs: BrowserContext[] = [];
  const mk = async () => {
    const c = await browser.newContext({
      viewport: { width: 375, height: 812 },
      hasTouch: true,
      isMobile: true,
    });
    ctxs.push(c);
    return c.newPage();
  };
  const host = await mk();
  const guest = await mk();
  const problems: string[] = [];
  const audit = async (page: Page, label: string) => {
    await page.waitForTimeout(600);
    const w = await page.evaluate(() => ({
      sw: document.scrollingElement!.scrollWidth,
      iw: innerWidth,
    }));
    if (w.sw > w.iw) problems.push(`${label}: scrollWidth ${w.sw} > ${w.iw}`);
  };
  await host.goto('/');
  await audit(host, 'landing');
  await host.locator('.maker-strip').scrollIntoViewIfNeeded();
  await audit(host, 'landing-maker-strip');
  await host.goto('/#royale');
  await host.reload();
  await expect(host.getByRole('heading', { name: 'AI vs Humans' })).toBeVisible();
  await audit(host, 'royale-home');
  await host.getByRole('button', { name: 'Create room' }).click();
  await expect(host.locator('.lobby__code')).toBeVisible();
  const code = (await host.locator('.lobby__code').innerText()).trim();
  await guest.goto(`/#royale/${code}`);
  await expect(guest.locator('.lobby__code')).toHaveText(code);
  await audit(host, 'royale-lobby-host');
  await audit(guest, 'royale-lobby-guest');
  await host.goto('/#make');
  await host.reload();
  await expect(host.locator('.maker__check')).toBeVisible();
  await audit(host, 'make');
  await host.getByRole('button', { name: 'Share it' }).click();
  await expect(host.locator('.maker__shared')).toBeVisible();
  await audit(host, 'make-shared');
  expect(problems).toEqual([]);
  await Promise.all(ctxs.map((c) => c.close()));
});

test('royale: a room code typed in the Class or round box joins the room', async ({ browser }) => {
  const host = await (await browser.newContext()).newPage();
  await host.goto('/#royale');
  await host.getByRole('button', { name: 'Create room' }).click();
  const code = (await host.locator('.lobby__code').innerText()).trim();
  const heading = host.locator('.lobby__players h2');

  const viaClass = await (await browser.newContext()).newPage();
  await viaClass.goto('/#play');
  await viaClass.locator('#class-code').fill(code);
  await viaClass.getByRole('button', { name: 'Join', exact: true }).click();
  await expect(viaClass).toHaveURL(new RegExp(`#royale/${code}$`));
  await expect(viaClass.getByText('Waiting for the host to start…')).toBeVisible();
  await expect(heading).toHaveText(/2 players in the room/, { timeout: 8000 });

  const viaRoundBox = await (await browser.newContext()).newPage();
  await viaRoundBox.goto('/');
  await viaRoundBox.locator('#round-code').fill(code.toLowerCase());
  await viaRoundBox.locator('#round-code').press('Enter');
  await expect(viaRoundBox).toHaveURL(new RegExp(`#royale/${code}$`));
  await expect(heading).toHaveText(/3 players in the room/, { timeout: 8000 });

  // a code that is not a room still plays as a class code
  const solo = await (await browser.newContext()).newPage();
  await solo.goto('/#play');
  await solo.locator('#class-code').fill('ZZQQ7');
  await solo.getByRole('button', { name: 'Join', exact: true }).click();
  await expect(solo.getByRole('button', { name: 'Start writing' })).toBeVisible();
});
