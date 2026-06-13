import { expect, test } from '@playwright/test';

test('loads the app shell without fatal boot errors', async ({ page }) => {
  const errors = [];

  page.on('pageerror', (error) => {
    errors.push(error.message);
  });

  page.on('console', (message) => {
    if (message.type() === 'error') {
      errors.push(message.text());
    }
  });

  await page.goto('/');

  await expect(page.locator('#toolbar')).toBeVisible();
  await expect(page.locator('.toolbar-brand')).toHaveText('TELLSTORY');
  await expect(page.locator('#main-layout')).toBeVisible();
  await expect(page.locator('#btn-new')).toHaveCount(1);

  expect(errors).toEqual([]);
});
