const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const origin = process.env.SITE_ORIGIN || 'http://127.0.0.1:8766';
const screenshotDir = process.env.SCREENSHOT_DIR;
const optionalBlogCover = '/assets/images/blog/robot-intelligence-embodiment/cover.png';

async function screenshot(locator, name) {
  if (screenshotDir) await locator.screenshot({ path: screenshotDir + '/' + name + '.png' });
}

async function inspectMedia(video, muted) {
  await video.evaluate(async (element, expectedMute) => {
    if (expectedMute !== element.muted) throw new Error('Unexpected mute state');
    await element.play();
    element.pause();
    if (!Number.isFinite(element.duration) || element.videoWidth < 640) throw new Error('Invalid media');
    const sought = new Promise(resolve => element.addEventListener('seeked', resolve, { once: true }));
    element.currentTime = element.duration / 2;
    await sought;
    if (Math.abs(element.currentTime - element.duration / 2) > 0.1) {
      throw new Error(`Expected to seek to ${element.duration / 2}s, reached ${element.currentTime}s`);
    }
  }, muted, { timeout: 10000 });
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const issues = [];
  const watch = page => {
    page.on('pageerror', error => issues.push(error.message));
    page.on('requestfailed', request => {
      if (request.url().startsWith(origin) && request.failure().errorText !== 'net::ERR_ABORTED') {
        issues.push(request.url() + ' ' + request.failure().errorText);
      }
    });
    page.on('response', response => {
      if (!response.url().startsWith(origin) || response.status() < 400) return;
      // The existing blog card intentionally renders a placeholder if its cover is absent.
      if (response.status() === 404 && new URL(response.url()).pathname === optionalBlogCover) return;
      issues.push(response.url());
    });
  };

  const page = await browser.newPage({ viewport: { width: 1365, height: 960 }, reducedMotion: 'reduce' });
  watch(page);
  await page.goto(origin + '/vpggt/', { waitUntil: 'domcontentloaded' });
  assert.equal(await page.locator('#demos video').count(), 2);
  for (const video of await page.locator('#demos video').all()) {
    const bounds = await video.boundingBox();
    assert.ok(bounds.y < 620, 'Demo should start within the first viewport');
    await inspectMedia(video, true);
  }
  await page.reload({ waitUntil: 'domcontentloaded' });
  await screenshot(page, 'project-desktop');
  await page.locator('summary').filter({ hasText: 'Camera and depth coverage' }).click();
  for (const img of await page.locator('img').all()) {
    await img.scrollIntoViewIfNeeded();
    assert.ok(await img.evaluate(async el => {
      await el.decode();
      return el.naturalWidth > 0;
    }));
  }
  const analysisImage = page.locator('#results img').last();
  assert.equal(await analysisImage.evaluate(el => el.naturalWidth), 1510);
  await screenshot(page.locator('#results'), 'project-results');

  const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, deviceScaleFactor: 1, hasTouch: true, reducedMotion: 'reduce' });
  watch(phone);
  await phone.goto(origin + '/vpggt/', { waitUntil: 'domcontentloaded' });
  assert.equal(await phone.evaluate(() => document.documentElement.scrollWidth), 390);
  const demos = await phone.locator('#demos video').all();
  assert.ok((await demos[1].boundingBox()).y > (await demos[0].boundingBox()).y);
  await inspectMedia(demos[0], true);
  await phone.reload({ waitUntil: 'domcontentloaded' });
  await screenshot(phone, 'project-mobile');
  const wrap = phone.locator('#pose-tum-c3vd').locator('..');
  assert.ok(await wrap.evaluate(el => el.scrollWidth > el.clientWidth));
  assert.ok(await wrap.evaluate(el => { el.scrollLeft = 300; return el.scrollLeft > 0; }));
  await phone.locator('summary').filter({ hasText: 'Full Sewerage and Ocean results' }).tap();
  await phone.locator('#pose-tartanair').waitFor({ state: 'visible' });

  await page.goto(origin + '/#omnipiano', { waitUntil: 'domcontentloaded' });
  if (await page.locator(`img[src="${optionalBlogCover.slice(1)}"]`).isHidden()) {
    await page.locator('.blog-media-placeholder').waitFor({ state: 'visible' });
  }
  const preview = page.locator('#omnipiano .pub-preview');
  await preview.scrollIntoViewIfNeeded();
  await screenshot(page.locator('#omnipiano'), 'omni-card');
  await page.locator('#theme-toggle').click();
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
  await preview.click();
  const modal = page.getByRole('dialog', { name: 'Publication demo' });
  await modal.waitFor({ state: 'visible' });
  await inspectMedia(modal.locator('video'), false);
  await screenshot(page.locator('#video-modal'), 'omni-modal');
  await page.keyboard.press('Escape');
  await modal.waitFor({ state: 'hidden' });
  assert.ok(await preview.evaluate(el => el === document.activeElement));

  await phone.goto(origin + '/#omnipiano', { waitUntil: 'domcontentloaded' });
  await phone.locator('#omnipiano .pub-preview').tap();
  await inspectMedia(phone.locator('#modal-video'), false);
  await phone.getByRole('button', { name: 'Close demo' }).tap();
  assert.equal(await phone.locator('#video-modal').isVisible(), false);

  assert.deepEqual(issues, []);
  await browser.close();
  console.log('PASS: desktop and mobile playback and seeking, responsive tables, dark mode modal, no local errors');
})().catch(error => { console.error(error); process.exit(1); });
