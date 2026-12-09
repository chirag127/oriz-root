import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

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
];

for (const path of PAGES) {
  test(`axe WCAG 2.2 AAA: ${path}`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('a.skip-link')).toHaveAttribute('href', '#main');
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag2aaa', 'wcag21a', 'wcag21aa', 'wcag21aaa', 'wcag22aa', 'wcag22aaa'])
      .analyze();
    expect(results.violations.map(v => `${v.id}: ${v.nodes.length}`)).toEqual([]);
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
