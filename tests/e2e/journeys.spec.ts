import { expect, test, type Page } from '@playwright/test';
import { POST as postMessage } from '../../api/messages.js';
import { GET, POST } from '../../api/reviews.js';

declare const process: { env: Record<string, string> }; // no @types/node in this project

const CARS = ['About Me', 'Education', 'Skills', 'Projects', 'Certifications & Awards', 'Contact', 'Peer Reviews'];

async function rideTheTrain(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: /click train to board/i }).first().click({ timeout: 20_000 });
  await expect(page.getByText('Car 01 / 07')).toBeVisible({ timeout: 15_000 });
  const dock = page.getByRole('navigation', { name: 'Train cars' });
  for (const [i, name] of CARS.entries()) {
    // Clicks during a door transition are ignored on purpose, so retry until the car changes.
    await expect(async () => {
      await dock.getByRole('button', { name: new RegExp(name) }).click();
      await expect(page.getByText(`Car 0${i + 1} / 07`)).toBeVisible({ timeout: 3_000 });
    }).toPass({ timeout: 30_000 });
    await expect(page).toHaveURL(new RegExp(`#car-0${i + 1}$`));
  }
  await expect(async () => {
    await page.getByRole('button', { name: 'Step Outside' }).click({ timeout: 3_000 });
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 5_000 });
  }).toPass({ timeout: 30_000 });
  await expect(page).not.toHaveURL(/#car/);
}

test.describe('visitor journey', () => {
  test('3D: board, visit all seven cars, step outside', async ({ page }) => {
    await rideTheTrain(page);
  });

  test.describe('reduced motion (2D)', () => {
    test.use({ reducedMotion: 'reduce' });
    test('board, visit all seven cars, step outside', async ({ page }) => {
      await rideTheTrain(page);
    });
  });
});

test('owner journey: offline preview edit, then export', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('[data-edit-ui]')).toHaveCount(0);

  await page.goto('/?edit=true');
  await page.getByRole('button', { name: 'Offline Preview Mode' }).click();
  await page.getByLabel('Tagline (hero headline)').fill('Exported from e2e');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Exported from e2e');

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export JSON' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('portfolio.json');
  const stream = await file.createReadStream();
  let text = '';
  for await (const chunk of stream) text += chunk;
  expect(JSON.parse(text).profile.tagline).toBe('Exported from e2e');
});

test('narrow screen: the panel keeps its blur and the bar slides to the current car', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/#car-05');
  const bar = page.getByRole('navigation', { name: 'Train cars' });
  const card = page.locator('section.rounded-card');
  // A finished fade-in left on an ancestor turns backdrop-filter off, so the scene shows sharp behind the text.
  const heldAnimations = () => card.evaluate((el) => el.parentElement!.getAnimations().length);
  const inView = (name: string) =>
    bar.getByRole('button', { name }).evaluate((el) => {
      const tab = el.getBoundingClientRect();
      const list = el.closest('ol')!.getBoundingClientRect();
      return tab.left >= list.left - 1 && tab.right <= list.right + 1;
    });
  const settled = async (name: string) => {
    await expect(bar.getByRole('button', { name })).toHaveAttribute('aria-current', 'page', { timeout: 20_000 });
    await expect.poll(() => inView(name)).toBe(true);
    await expect.poll(heldAnimations).toBe(0);
  };
  await settled('Certifications & Awards');
  await expect(async () => {
    await bar.getByRole('button', { name: 'Next car' }).click({ timeout: 1500 });
    await expect(page.getByText('Car 06 / 07')).toBeVisible({ timeout: 5000 });
  }).toPass({ timeout: 20_000 });
  await settled('Contact Me');
  // Opened directly, the last tab must fit too, even though its font arrives after the bar first measures itself.
  await page.goto('/#car-07');
  await page.reload();
  await settled('Peer Reviews');
  await page.waitForTimeout(1000);
  expect(await inView('Peer Reviews')).toBe(true);
});

type Issue = { number: number; title: string; body: string; created_at: string; labels: { name: string }[] };

/** Runs the real server functions against an in-memory GitHub, whose issues it hands to the test. */
async function withInbox(page: Page, run: (issues: Issue[]) => Promise<void>) {
  const issues: Issue[] = [];
  process.env.VITE_REVIEWS_REPO = 'owner/reviews';
  process.env.REVIEWS_GITHUB_TOKEN = 'test-token-not-real';
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    if (init?.method === 'POST') {
      issues.push({ ...JSON.parse(String(init.body)), number: issues.length + 1, created_at: '2026-12-20T03:00:00Z', labels: [] });
      return Response.json(issues.at(-1), { status: 201 });
    }
    const label = new URL(String(url)).searchParams.get('labels');
    return Response.json(issues.filter((i) => !label || i.labels.some((l) => l.name === label)));
  };
  await page.route(/\/api\/(reviews|messages)$/, async (route) => {
    const req = route.request();
    const post = req.url().endsWith('/messages') ? postMessage : POST;
    const type = { 'content-type': req.headers()['content-type'] ?? '' };
    const res = req.method() === 'POST' ? await post(new Request(req.url(), { method: 'POST', headers: type, body: req.postData() })) : await GET();
    await route.fulfill({ status: res.status, headers: Object.fromEntries(res.headers), body: await res.text() });
  });
  try {
    await run(issues);
  } finally {
    globalThis.fetch = realFetch;
  }
}

test('peer review: submit with a photo, hidden until approved, then shown', async ({ page }) => {
  await withInbox(page, async (issues) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/#car-07');
    await page.getByRole('button', { name: /Be the first/ }).click();
    await page.locator('input[type=file]').setInputFiles('public/assets/profile.webp');
    await expect(page.getByRole('button', { name: 'Change photo' })).toBeVisible();
    await page.getByLabel(/Your name/).fill('Alex Santos');
    await page.getByLabel(/Position/).fill('Lead Developer');
    await page.getByLabel(/Organization/).fill('CIT-University');
    await page.getByLabel(/Review \/ experience/).fill('Calm under pressure.');
    await page.getByRole('button', { name: 'Submit review for approval' }).click();
    await expect(page.getByText(/Your review was sent/)).toBeVisible();

    await page.reload();
    await expect(page.getByText(/No approved reviews yet/)).toBeVisible();
    expect(issues).toHaveLength(1);
    expect(issues[0]!.body.length).toBeLessThan(40_000);

    issues[0]!.labels.push({ name: 'approved' });
    await page.reload();
    await expect(page.getByText('“Calm under pressure.”')).toBeVisible();
    await expect(page.locator('li img[src^="data:image/jpeg"]')).toBeVisible();
  });
});

test('contact form: a message reaches the private inbox and typing never moves the train', async ({ page }) => {
  await withInbox(page, async (issues) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/#car-06');
    await page.getByRole('textbox', { name: /Email/ }).fill('alex@example.com');
    const message = page.getByLabel(/Message/);
    await message.pressSequentially('Hello Kyle');
    await message.press('ArrowLeft');
    await message.press('Escape');
    await expect(page.getByText('10 / 2000')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await page.getByRole('button', { name: 'Send intercom' }).click();
    await expect(page.getByText(/Message sent/)).toBeVisible();
    await expect(message).toHaveValue('');
    expect(issues.map((i) => i.title)).toEqual(['Message from Anonymous']);
    expect(issues[0]!.body).toContain('alex@example.com');
  });
});

for (const [width, motion] of [[1440, 'no-preference'], [375, 'reduce']] as const) {
  test(`front page invite opens the review form at ${width}px (${motion === 'reduce' ? '2D' : '3D'})`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.emulateMedia({ reducedMotion: motion });
    await page.route('**/api/reviews', (route) => route.fulfill({ json: { reviews: [] } }));
    await page.goto('/');
    await page.getByRole('link', { name: 'Leave me a review' }).click({ timeout: 20_000 });
    await expect(page.getByLabel(/Your name/)).toBeVisible();
    await expect(page).toHaveURL(/#car-07$/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });
}

for (const [width, motion] of [[1440, 'no-preference'], [390, 'no-preference'], [375, 'reduce']] as const) {
  test(`front page jumps to the projects at ${width}px (${motion === 'reduce' ? '2D' : '3D'})`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.emulateMedia({ reducedMotion: motion });
    await page.goto('/');
    const resume = page.getByRole('link', { name: /Résumé/ });
    await expect(resume).toBeVisible({ timeout: 20_000 });
    const pdf = await page.request.get((await resume.getAttribute('href'))!);
    expect(pdf.headers()['content-type']).toContain('application/pdf');
    await page.getByRole('link', { name: 'View projects' }).click();
    await expect(page.getByRole('heading', { name: 'Alloca' })).toBeVisible();
    await expect(page).toHaveURL(/#car-04$/);
    await expect(page.getByText('My role').first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });
}

// A download that never finishes must not trap visitors on the loading screen.
for (const [what, file, scene] of [
  ['fonts', /\.woff2/, 'canvas'],
  ['3D world', /World-.*\.js/, 'img[src="/assets/train.svg"]'],
] as const) {
  test(`the front page still opens when the ${what} download stalls`, async ({ page }) => {
    await page.route(file, () => {}); // never answered
    await page.goto('/', { waitUntil: 'commit' });
    await expect(page.getByRole('link', { name: 'View projects' })).toBeVisible({ timeout: 14_000 });
    await expect(page.locator(scene)).toBeVisible();
  });
}

for (const width of [1440, 375]) {
  test(`details open at the top and keep their back button on screen at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/#car-04');
    const open = page.getByRole('button', { name: 'Details: Memoria' });
    await open.click(); // the last card, so the page is scrolled down
    await expect(page.getByRole('heading', { name: 'Memoria' })).toBeInViewport({ ratio: 1 });
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const back = page.getByRole('button', { name: 'Back to all projects' });
    await expect(back).toBeInViewport({ ratio: 1 });
    await back.click();
    await expect(open).toBeFocused();
    await expect(open).toBeInViewport({ ratio: 1 });
  });
}
