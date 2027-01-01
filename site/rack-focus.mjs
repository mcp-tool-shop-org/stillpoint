import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] });
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(10_000);
  await page.goto('http://127.0.0.1:4173/stillpoint/', { waitUntil: 'domcontentloaded' });
  const pill = page.locator('.sp-sound-pill:visible').first();
  await pill.click();
  const rack = page.locator('#sp-layer-rack');
  const sliders = rack.getByRole('slider');
  await sliders.first().waitFor();
  assert.equal(await sliders.count(), 3);
  for (const slider of await sliders.all()) {
    await slider.focus();
    await page.keyboard.press('End');
    await page.keyboard.press('ArrowLeft');
    assert.equal(await slider.inputValue(), '99');
    assert.ok(await slider.evaluate(el => el === document.activeElement));
  }
  for (const action of ['Solo', 'Mute']) {
    const button = rack.getByTitle(action, { exact: true });
    await button.focus();
    await page.keyboard.press('Space');
    assert.equal(await page.locator(':focus').getAttribute('aria-pressed'), 'true');
    await page.keyboard.press('Space');
    assert.ok(await button.evaluate(el => el === document.activeElement));
    assert.equal(await button.getAttribute('aria-pressed'), 'false');
  }
  await rack.getByRole('button', { name: /^Remove / }).press('Enter');
  assert.equal(await sliders.count(), 0);
  assert.ok(await pill.evaluate(el => el === document.activeElement));
} finally {
  await browser.close();
}
