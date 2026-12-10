import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

// Owner decision 2026-12-10: the site uses shadcn/ui defaults, so the target is WCAG 2.2 AA (was AAA).
const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

const PAGES = [
  '/',
  '/tools/',
  '/data/',
  '/cards/',
  '/ai/',
  '/plans/',
  '/about/',
  '/contact/',
  '/help/',
  '/blog/',
  '/legal/privacy/',
  '/search/',
  '/no-such-page/',
  '/tools/finance/sip/',
  '/tools/dev/json-formatter/',
  '/tools/files/merge-pdf/',
  '/cards/compare/',
  '/help/glossary/',
];

// Dark mode covers the shell and one page per converted area.
const DARK_PAGES = [
  '/',
  '/tools/',
  '/tools/finance/sip/',
  '/tools/dev/json-formatter/',
  '/tools/files/merge-pdf/',
  '/cards/',
  '/data/',
  '/help/',
  '/blog/',
  '/legal/privacy/',
  '/ai/',
];

async function expectNoAxeViolations(page: Page): Promise<void> {
  const results = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
  expect(results.violations.map(v => `${v.id}: ${v.nodes.length}`)).toEqual([]);
}

for (const path of PAGES) {
  test(`axe WCAG 2.2 AA: ${path}`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('a.skip-link')).toHaveAttribute('href', '#main');
    await expect(page.locator('main#main')).toHaveCount(1);
    await expectNoAxeViolations(page);
  });
}

test('card grids show no list bullets or left indent', async ({ page }) => {
  for (const path of ['/', '/plans/', '/tools/dev/', '/data/']) {
    await page.goto(path);
    const grids = await page.locator('ul.card-grid').evaluateAll(els =>
      els.map(el => {
        const style = getComputedStyle(el);
        return { list: style.listStyleType, padding: style.paddingInlineStart };
      }),
    );
    expect(grids.length, path).toBeGreaterThan(0);
    for (const grid of grids) {
      expect(grid.list, path).toBe('none');
      expect(grid.padding, path).toBe('0px');
    }
  }
});

test('reflows at 320px with no horizontal scroll', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  for (const path of ['/', '/plans/', '/contact/']) {
    await page.goto(path);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});

test('mode toggle switches <html> to dark and remembers it', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  const html = page.locator('html');
  await expect(html).not.toHaveClass(/\bdark\b/);

  // The toggle is a React island; retry the click until it has hydrated and the menu opens.
  const toggle = page.locator('[data-theme-toggle]').first();
  const darkItem = page.getByRole('menuitem', { name: 'Dark' });
  await expect(async () => {
    await toggle.click();
    await expect(darkItem).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 15_000 });
  await darkItem.click();

  await expect(html).toHaveClass(/\bdark\b/);
  expect(await page.evaluate(() => localStorage.getItem('theme'))).toBe('dark');

  await page.reload();
  await expect(html).toHaveClass(/\bdark\b/);
});

test('system dark setting puts .dark on <html> when nothing is stored', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  await expect(page.locator('html')).toHaveClass(/\bdark\b/);
});

for (const path of DARK_PAGES) {
  test(`axe WCAG 2.2 AA in dark mode: ${path}`, async ({ page }) => {
    await page.addInitScript(() => {
      try {
        localStorage.setItem('theme', 'dark');
      } catch {
        // Storage blocked: the assertion below fails and reports it.
      }
    });
    await page.goto(path);
    await expect(page.locator('html')).toHaveClass(/\bdark\b/);
    await expectNoAxeViolations(page);
  });
}
