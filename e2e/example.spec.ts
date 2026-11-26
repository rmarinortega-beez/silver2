import { expect, test } from '@playwright/test';

test('opens the Silver2 home inside the template layout', async ({ page }) => {
  await page.goto('/');

  await expect(page).toHaveTitle('Silver2');
  await expect(page.getByRole('heading', { name: 'Silver2' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Home' })).toBeVisible();
  await expect(page.locator('.matero-sidemenu li.menu-item')).toHaveCount(1);
  await page.getByRole('link', { name: 'Home' }).click();
  await expect(page).toHaveURL(/\/home$/);
});

test('follows the operating-system color scheme without remote requests', async ({ page }) => {
  const externalRequests: string[] = [];
  page.on('request', request => {
    if (new URL(request.url()).origin !== 'http://localhost:4200') {
      externalRequests.push(request.url());
    }
  });

  for (const theme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: theme });
    if (theme === 'light') {
      await page.goto('/');
    } else {
      await page.reload();
    }

    await expect(page.getByRole('heading', { name: 'Silver2' })).toBeVisible();
    await expect(page.locator('html')).toHaveClass(theme === 'dark' ? 'theme-dark' : '');
  }

  expect(externalRequests).toEqual([]);
});
