import { expect, test, type Page } from '@playwright/test';

const CARS = ['Education', 'Skills', 'Projects', 'Certifications & Awards', 'Contact'];

async function rideTheTrain(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: /click train to board/i }).first().click({ timeout: 20_000 });
  await expect(page.getByText('Car 01 / 05')).toBeVisible({ timeout: 15_000 });
  const dock = page.getByRole('navigation', { name: 'Train cars' });
  for (const [i, name] of CARS.entries()) {
    // Clicks during a door transition are ignored on purpose, so retry until the car changes.
    await expect(async () => {
      await dock.getByRole('button', { name: new RegExp(name) }).click();
      await expect(page.getByText(`Car 0${i + 1} / 05`)).toBeVisible({ timeout: 3_000 });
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
  test('3D: board, visit all five cars, step outside', async ({ page }) => {
    await rideTheTrain(page);
  });

  test.describe('reduced motion (2D)', () => {
    test.use({ reducedMotion: 'reduce' });
    test('board, visit all five cars, step outside', async ({ page }) => {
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
