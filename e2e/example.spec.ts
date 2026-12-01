import { expect, test } from '@playwright/test';

test('opens the Silver2 home inside the template layout', async ({ page }) => {
  await page.goto('/');

  await expect(page).toHaveTitle('Silver2');
  await expect(page.getByRole('heading', { name: 'Silver2' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Home' })).toBeVisible();
  await expect(page.locator('.matero-sidemenu li.menu-item')).toHaveCount(8);
  await page.getByRole('link', { name: 'Home' }).click();
  await expect(page).toHaveURL(/\/home$/);
});

test('follows the operating-system color scheme while using only the configured local API', async ({
  page,
}) => {
  const unexpectedRequests: string[] = [];
  page.on('request', request => {
    const url = new URL(request.url());
    if (
      url.origin !== 'http://localhost:4200' &&
      !(url.origin === 'http://127.0.0.1:38473' && url.pathname === '/api/notifications/work-items')
    ) {
      unexpectedRequests.push(request.url());
    }
  });
  await page.route('http://127.0.0.1:38473/api/notifications/work-items**', route =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ items: [], unreadCount: 0 }),
    })
  );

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

  expect(unexpectedRequests).toEqual([]);
});

test('mounts the vendored MJ workspace inside Silver2 and keeps the host title', async ({
  page,
}) => {
  await page.route('http://127.0.0.1:51937/api/**', route =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: '[]',
    })
  );

  await page.goto('/mj');

  await expect(page.getByRole('heading', { name: 'Git repositories' })).toBeVisible();
  await expect(page.getByText('No repositories imported yet')).toBeVisible();
  await expect(page).toHaveTitle('Silver2');
  await expect(page.locator('.mj-app')).toBeVisible();
});

test('mounts Murray in an isolated style root and calls its local API', async ({ page }) => {
  const apiCalls: string[] = [];
  await page.route('http://127.0.0.1:8080/api/v1/**', route => {
    apiCalls.push(route.request().url());
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: '[]',
    });
  });

  await page.goto('/murray');

  await expect(page.getByRole('heading', { name: 'Code graph' })).toBeVisible();
  await expect(page.locator('.murray-page__mount')).toBeVisible();
  await expect.poll(() => apiCalls.length).toBeGreaterThan(0);
  const isolatedRoot = await page
    .locator('.murray-page__mount')
    .evaluate(element => Boolean(element.shadowRoot?.querySelector('.murray-app')));
  expect(isolatedRoot).toBe(true);
  await expect(page).toHaveTitle('Silver2');
});
