import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { join } from 'node:path';

const base = new URL(process.env.WEB_URL);
assert.ok(['localhost','127.0.0.1'].includes(base.hostname));
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport:{width:320,height:760}, reducedMotion:'reduce' });
  const errors = [];
  page.on('pageerror', e => errors.push(e.name));
  page.on('console', msg => {
    if (msg.type() === 'error' && !msg.location().url.startsWith('https://images.unsplash.com/')) {
      errors.push(msg.text().slice(0,90));
    }
  });
  await page.goto(base.href, {waitUntil:'domcontentloaded'});
  await page.getByText(/chưa có món nào mở bán/).waitFor();
  assert.equal(await page.locator('article button[aria-label$="đã hết hàng"]:disabled').count(),6);
  for (const width of [1440,1024,768,375,320]) {
    await page.setViewportSize({width,height:760});
    const layout = await page.evaluate(() => {
      const controls = Array.from(document.querySelectorAll('main button, header nav a'));
      return controls.every(control => {
        const r = control.getBoundingClientRect();
        return r.width > 0 && r.height >= 40 && r.left >= -1 && r.right <= innerWidth+1;
      });
    });
    assert.ok(layout, 'Control outside the viewport or too small at '+width);
    if (process.env.SCREENSHOT_DIR && [375,1024].includes(width)) {
      await page.screenshot({path:join(process.env.SCREENSHOT_DIR,'opening-'+width+'.png')});
    }
  }
  await page.getByRole('button',{name:/Trà trái cây/}).click();
  const selected = page.getByRole('button',{name:'Trà trái cây',pressed:true});
  await selected.waitFor();
  await page.waitForFunction(() => {
    const item = document.querySelector('[aria-pressed=true]')?.getBoundingClientRect();
    return item && item.left>=0 && item.right<=innerWidth;
  });
  assert.equal(await page.locator('article').count(),3);
  const search = page.getByRole('searchbox');
  await search.fill('no-result-12345');
  await page.getByRole('button',{name:'Xóa bộ lọc tìm kiếm'}).waitFor();
  await page.getByRole('link',{name:'Trang chủ',exact:true}).click();
  await page.getByRole('button',{name:'Khám phá thực đơn'}).click();
  assert.equal(await search.inputValue(),'');
  assert.equal(await page.locator('article').count(),15);
  assert.deepEqual(errors,[]);
  console.log('Opening menu verified: 15 unavailable items, 5 viewport widths, category navigation and filter reset.');
} finally {
  await browser.close();
}
