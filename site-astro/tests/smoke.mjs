import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
const url = process.env.URL; const b = await chromium.launch({ channel: 'msedge' });
const ctx = await b.newContext(); const p = await ctx.newPage();
let fail = 0;
for (const w of [390, 1280]) { await p.setViewportSize({ width: w, height: 900 }); await p.goto(url, { waitUntil: 'networkidle' });
  if (!(await p.textContent('h1')).includes('Free tools')) { console.log('FAIL h1'); fail++; }
  await p.screenshot({ path: `C:/ws/.playwright-cli/preview-home-${w}.png`, fullPage: true }); }
const axe = await new AxeBuilder({ page: p }).analyze();
console.log('axe violations:', axe.violations.map(v => `${v.id}(${v.impact})`).join(', ') || 'none');
fail += axe.violations.filter(v => ['serious','critical'].includes(v.impact)).length;
await p.evaluate(() => navigator.serviceWorker.ready); await p.reload();
console.log('sw scope:', await p.evaluate(async () => (await navigator.serviceWorker.ready).scope));
await ctx.setOffline(true); await p.reload();
console.log('offline h1:', await p.textContent('h1'));
await b.close(); console.log(fail ? 'FAIL' : 'PASS'); process.exit(fail ? 1 : 0);
