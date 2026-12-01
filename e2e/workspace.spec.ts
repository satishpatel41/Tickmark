import { expect, test, type Page } from '@playwright/test';

const ready = (page: Page) => page.locator('[data-testid=chart-host][data-status=ready]');

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(ready(page)).toBeVisible({ timeout: 20_000 });
});

test('renders a non-empty chart with labelled synthetic data', async ({ page }) => {
  const box = await page.getByTestId('chart-canvas').boundingBox();
  expect(box!.width).toBeGreaterThan(300);
  expect(box!.height).toBeGreaterThan(200);
  await expect(page.getByText('Synthetic demo data').first()).toBeVisible();
  await expect(page.getByTestId('legend')).toContainText('NIFTY50');
});

test('has no console errors or page errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.reload();
  await expect(ready(page)).toBeVisible();
  expect(errors).toEqual([]);
});

test('switching timeframe reloads data and updates the legend', async ({ page }) => {
  await page.getByRole('button', { name: '1 day' }).click();
  await expect(page.getByRole('button', { name: '1 day' })).toHaveAttribute('aria-pressed', 'true');
  await expect(ready(page)).toBeVisible();
  await expect(page.getByTestId('legend')).toContainText('1D');
});

test('command palette searches and switches symbol with the keyboard', async ({ page }) => {
  await page.keyboard.press('Control+k');
  const dialog = page.getByRole('dialog', { name: 'Symbol search' });
  await expect(dialog).toBeVisible();
  await page.keyboard.type('tcs');
  await expect(dialog.getByRole('option').first()).toContainText('TCS');
  await page.keyboard.press('Enter');
  await expect(dialog).toBeHidden();
  await expect(page.getByTestId('legend')).toContainText('TCS');
});

test('palette shows an empty state and closes on Escape', async ({ page }) => {
  await page.getByRole('button', { name: /Search/ }).click();
  await page.keyboard.type('zzzz');
  await expect(page.getByText('No instruments match')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
});

test('keyboard crosshair updates the OHLC legend', async ({ page }) => {
  await page.getByTestId('chart-canvas').focus();
  await page.keyboard.press('Alt+ArrowLeft');
  await expect(page.getByTestId('legend')).toContainText("'26");
});

test('persists chart settings across reloads', async ({ page }) => {
  await page.getByRole('button', { name: 'log scale' }).click();
  await page.getByLabel('Chart type').selectOption('line');
  await page.getByRole('button', { name: '1 hour' }).click();
  await page.waitForTimeout(600); // debounce for persistence
  await page.reload();
  await expect(ready(page)).toBeVisible();
  await expect(page.getByRole('button', { name: 'log scale' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByLabel('Chart type')).toHaveValue('line');
  await expect(page.getByRole('button', { name: '1 hour' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});

test('recovers from corrupt persisted state', async ({ page }) => {
  await page.evaluate(() => localStorage.setItem('tickmark.workspace', '{broken'));
  await page.reload();
  await expect(ready(page)).toBeVisible();
});

test('dragging the chart pans without errors and Latest returns to the end', async ({ page }) => {
  const canvas = page.getByTestId('chart-canvas');
  const box = (await canvas.boundingBox())!;
  await page.mouse.move(box.x + 300, box.y + 200);
  await page.mouse.down();
  await page.mouse.move(box.x + 600, box.y + 200, { steps: 8 });
  await page.mouse.up();
  await page.getByRole('button', { name: 'Latest' }).click();
  await expect(ready(page)).toBeVisible();
});

test('theme toggle switches the document theme', async ({ page }) => {
  const html = page.locator('html');
  await page.getByRole('button', { name: /Theme:/ }).click(); // auto → light
  await page.getByRole('button', { name: /Theme:/ }).click(); // light → dark
  await expect(html).toHaveAttribute('data-theme', 'dark');
});

test.describe('mobile', () => {
  test.use({ viewport: { width: 390, height: 800 } });
  test('chart is visible, watchlist starts closed', async ({ page }) => {
    await page.goto('/');
    await expect(ready(page)).toBeVisible();
    const box = await page.getByTestId('chart-canvas').boundingBox();
    expect(box!.width).toBeGreaterThan(300);
    await expect(page.getByRole('complementary', { name: 'Watchlist' })).toBeHidden();
  });
});
