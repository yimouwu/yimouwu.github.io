const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const origin = process.env.SITE_ORIGIN || 'http://127.0.0.1:8766';
const screenshotDir = process.env.SCREENSHOT_DIR;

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

async function checkProjectLayout(page) {
  const tldr = await page.locator('#abstract .tldr').boundingBox();
  const body = await page.locator('#abstract .section-inner').boundingBox();
  assert.ok(Math.abs(tldr.width - body.width) <= 1 && Math.abs(tldr.x - body.x) <= 1);
  const finetuning = page.locator('#prc-intervention');
  assert.ok(await finetuning.isVisible());
  assert.equal(await finetuning.evaluate(el => el.closest('details') === null), true);
  const authors = await page.locator('.authors a').evaluateAll(links => links.map(link => ({
    url: link.href,
    weight: getComputedStyle(link).fontWeight,
    color: getComputedStyle(link).color,
  })));
  assert.deepEqual(authors.map(author => author.url), [
    'https://yimouwu.com/',
    'https://wrld.github.io/',
    'https://www4.mae.cuhk.edu.hk/peoples/liu-yun-hui/',
    'https://www.surgery.cuhk.edu.hk/profile.asp?alias=lizheng',
  ]);
  assert.ok(authors.every(author => author.weight === '400' && author.color === authors[0].color));
  const prc = page.getByRole('img', { name: 'Prior Residual Connection', exact: true });
  assert.equal(await prc.getAttribute('src'), 'static/images/prior_connection.png');
  await prc.scrollIntoViewIfNeeded();
  assert.equal(await prc.evaluate(async image => {
    await image.decode();
    return image.naturalHeight;
  }), 1032);

  for (const [child, section] of [
    ['#dilution .fig', '#dilution .section-inner'],
    ['#pose-corruption-table', '#method .section-inner'],
  ]) {
    const outer = await page.locator(section).boundingBox();
    const inner = await page.locator(child).boundingBox();
    assert.ok(Math.abs(outer.x + outer.width / 2 - inner.x - inner.width / 2) <= 1, child);
  }
}

async function checkHomeLayout(page) {
  assert.equal(await page.locator('h1').innerText(), 'Yimou Wu');
  const intro = page.locator('.hero-intro');
  assert.equal(await intro.count(), 2);
  assert.match(await intro.first().innerText(),
    /Yimou Wu \(吴贻谋\), and I also go by Kevin\. I’m an MPhil student/);
  assert.match(await intro.last().innerText(), /^Previously,/);
  const mentor = page.locator('#mentors a[href="https://wrld.github.io/"]');
  assert.equal(await mentor.textContent(), 'Dr. Jiaxin Guo');
  assert.ok(await page.locator('#mentors').evaluate(mentors => {
    const section = mentors.closest('section');
    return section.previousElementSibling.id === 'research-interests' &&
      section.nextElementSibling.id === 'research';
  }));
  assert.deepEqual(await page.locator('#omnipiano .pub-authors sup').evaluateAll(notes =>
    notes.filter(note => note.textContent === '*').map(note =>
      note.previousSibling.textContent.trim().split(',').at(-1).trim())),
  ['Fan Xu', 'Fan Yang', 'Yifan Xu', 'Ruiyuan Zhang']);
  assert.ok(await page.locator('.hero-photo').evaluate(async image => {
    await image.decode();
    const { width, height } = image.getBoundingClientRect();
    return Math.abs(width - height) < 1 && getComputedStyle(image).borderRadius === '50%';
  }));
  assert.ok(await page.locator('#blog').evaluate(blog =>
    blog.nextElementSibling.id === 'open-source' && !blog.querySelector('a')));
  assert.ok(await page.locator('html').evaluate(root => root.scrollWidth <= root.clientWidth));

  for (const id of ['research-thoughts', 'mentors']) {
    const disclosure = page.locator('#' + id);
    const summary = disclosure.locator('summary');
    assert.equal(await disclosure.getAttribute('open'), null);
    await summary.focus();
    await page.keyboard.press('Enter');
    assert.equal(await disclosure.getAttribute('open'), '');
    await screenshot(disclosure, id);
    await page.keyboard.press('Space');
    assert.equal(await disclosure.getAttribute('open'), null);
  }

  const tabs = page.getByRole('tablist', { name: 'Background' });
  const experience = tabs.getByRole('tab', { name: 'Experience' });
  const education = tabs.getByRole('tab', { name: 'Education' });
  const teaching = tabs.getByRole('tab', { name: 'Teaching & Honors' });
  await experience.click();
  assert.match(await page.getByRole('tabpanel').innerText(), /ByteDance/);
  await checkInstitutionMarks(page, ['airs', 'bytedance']);
  await experience.press('ArrowLeft');
  assert.equal(await education.getAttribute('aria-selected'), 'true');
  assert.match(await page.getByRole('tabpanel').innerText(), /University of California, Berkeley/);
  await checkInstitutionMarks(page, ['cuhk', 'cuhk-shenzhen', 'berkeley']);
  await screenshot(page.locator('#background'), 'background');
  await teaching.click();
  assert.match(await page.getByRole('tabpanel').innerText(), /BMEG 5750/);
  await checkInstitutionMarks(page, ['cuhk', 'cuhk-shenzhen']);
  assert.equal(await page.getByRole('tabpanel').count(), 1);
}

async function checkInstitutionMarks(page, expected) {
  const panel = page.getByRole('tabpanel');
  const marks = await panel.locator('img.institution-mark').evaluateAll(async images =>
    Promise.all(images.map(async image => {
      await image.decode();
      const card = image.parentElement.getBoundingClientRect();
      const mark = image.getBoundingClientRect();
      if (!image.naturalWidth || mark.width < 26 || mark.left < card.left || mark.right > card.right)
        throw new Error('Missing or overflowing institution mark: ' + image.src);
      return new URL(image.src).pathname.split('/').at(-1).split('.')[0];
    })));
  assert.deepEqual(marks, expected);
}

async function checkPreview(page, checkLoop = false) {
  const video = page.locator('#omnipiano .pub-preview video');
  await video.scrollIntoViewIfNeeded();
  assert.ok(await video.evaluate(el => el.muted && el.loop && el.playsInline && !el.controls));
  const element = await video.elementHandle();
  await page.waitForFunction(el => !el.paused && el.currentTime > 0.15, element);
  if (checkLoop) {
    await video.evaluate(async el => {
      const sought = new Promise(resolve => el.addEventListener('seeked', resolve, { once: true }));
      el.currentTime = el.duration - 0.5;
      await sought;
    });
    await page.waitForFunction(el => !el.paused && el.currentTime < 1, element);
  }
}

async function checkPublicationDemo(page, id, tap = false) {
  const item = page.locator('#' + id);
  const preview = item.locator('.pub-preview');
  await preview.scrollIntoViewIfNeeded();
  assert.ok(await preview.locator('.pub-preview-play').isVisible());
  const inlineVideo = preview.locator('video');
  assert.ok(await inlineVideo.evaluate(el => el.muted && el.loop && el.playsInline));
  await page.waitForFunction(el => !el.paused && el.currentTime > 0.15, await inlineVideo.elementHandle());
  const demo = item.getByRole('link', { name: 'Demo', exact: true });
  assert.equal(await demo.getAttribute('href'), await preview.getAttribute('href'));

  if (tap) await preview.tap();
  else await preview.click();
  const player = page.locator('#modal-video');
  const path = await demo.getAttribute('href');
  await page.waitForFunction(({ el, path }) => (
    el.currentSrc === new URL(path, location.href).href && !el.paused && el.currentTime > 0
  ), { el: await player.elementHandle(), path });
  await page.getByRole('button', { name: 'Close demo' }).click();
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
  await checkProjectLayout(page);
  await screenshot(page.locator('#dilution .fig'), 'prior-dilution');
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
  await checkProjectLayout(phone);
  const wrap = phone.locator('#pose-tum-c3vd').locator('..');
  assert.ok(await wrap.evaluate(el => el.scrollWidth > el.clientWidth));
  assert.ok(await wrap.evaluate(el => { el.scrollLeft = 300; return el.scrollLeft > 0; }));
  await phone.locator('summary').filter({ hasText: 'Full Sewerage and Ocean results' }).tap();
  await phone.locator('#pose-tartanair').waitFor({ state: 'visible' });

  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto(origin + '/#omnipiano', { waitUntil: 'domcontentloaded' });
  const opportunities = page.locator('.hero-links + .hero-opportunities');
  const opportunitiesText = 'Seeking PhD or RA positions for Fall 2027. Open to internships.';
  assert.equal((await opportunities.innerText()).replace(/\s+/g, ' ').trim(), opportunitiesText);
  const lightColor = await opportunities.evaluate(element => getComputedStyle(element).color);
  await screenshot(page.locator('#bio'), 'bio-light');
  assert.match(await page.locator('.hero-intro').last().innerText(), /B\.Eng\. at CUHK-Shenzhen/);
  await checkHomeLayout(page);
  const contribution = page.locator('#open-source');
  assert.ok(await contribution.isVisible());
  assert.match(await contribution.innerText(), /Contributor/);
  assert.equal(await contribution.getByRole('link', { name: 'Embodied-AI-Guide', exact: true }).getAttribute('href'),
    'https://github.com/TianxingChen/Embodied-AI-Guide');
  const stars = contribution.locator('a[href$="/stargazers"]');
  assert.equal(await stars.getAttribute('href'), 'https://github.com/TianxingChen/Embodied-AI-Guide/stargazers');
  const staticPage = await browser.newPage({ javaScriptEnabled: false });
  await staticPage.goto(origin + '/#open-source', { waitUntil: 'domcontentloaded' });
  const staticBadge = staticPage.getByRole('link', { name: '17.1k GitHub stars for Embodied-AI-Guide' });
  assert.match(await staticBadge.innerText(), /★\s*17\.1k stars/);
  assert.equal(await staticPage.locator('#background .background-panel:visible').count(), 3);
  await staticPage.close();
  const badgePage = await browser.newPage();
  const api = 'https://api.github.com/repos/TianxingChen/Embodied-AI-Guide';
  for (const status of [200, 403]) {
    await badgePage.route(api, route => route.fulfill({
      status,
      contentType: 'application/json',
      body: JSON.stringify(status === 200 ? { stargazers_count: 23456 } : {}),
    }));
    await Promise.all([
      badgePage.waitForResponse(api),
      badgePage.goto(origin, { waitUntil: 'domcontentloaded' }),
    ]);
    const badge = badgePage.locator('#open-source a[href$="/stargazers"]');
    const count = status === 200 ? '23,456' : '17.1k';
    await badge.getByText(count + ' stars', { exact: true }).waitFor();
    assert.equal(await badge.getAttribute('aria-label'), count + ' GitHub stars for Embodied-AI-Guide');
    await badgePage.unroute(api);
  }
  await badgePage.close();
  const cvUrl = await page.getByRole('link', { name: 'CV', exact: true }).getAttribute('href');
  const cv = await page.request.get(new URL(cvUrl, origin).href);
  assert.ok(cv.ok());
  assert.ok((await cv.body()).subarray(0, 5).equals(Buffer.from('%PDF-')));
  const cover = page.locator('a.pub-preview[href="vpggt/"] img');
  assert.equal(await cover.getAttribute('src'), 'vpggt/static/images/overview.png');
  assert.equal(await cover.evaluate(async el => { await el.decode(); return el.naturalWidth; }), 1510);
  await screenshot(cover, 'vpggt-cover');
  await checkPreview(page, true);
  const preview = page.locator('#omnipiano .pub-preview');
  await preview.scrollIntoViewIfNeeded();
  await screenshot(page.locator('#omnipiano'), 'omni-card');
  await page.locator('#theme-toggle').click();
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
  assert.notEqual(await opportunities.evaluate(element => getComputedStyle(element).color), lightColor);
  await screenshot(page.locator('#bio'), 'bio-dark');
  await preview.click();
  const modal = page.getByRole('dialog', { name: 'Publication demo' });
  await modal.waitFor({ state: 'visible' });
  await inspectMedia(modal.locator('video'), false);
  await screenshot(page.locator('#video-modal'), 'omni-modal');
  await page.keyboard.press('Escape');
  await modal.waitFor({ state: 'hidden' });
  assert.ok(await preview.evaluate(el => el === document.activeElement));

  for (const id of ['robomemory', 'pia', 'uav-recovery']) await checkPublicationDemo(page, id);
  await screenshot(page.locator('#research'), 'publications');
  await screenshot(page.locator('#open-source'), 'open-source');

  await phone.emulateMedia({ reducedMotion: 'no-preference' });
  await phone.goto(origin + '/#omnipiano', { waitUntil: 'domcontentloaded' });
  const mobileOpportunities = phone.locator('.hero-opportunities');
  assert.equal((await mobileOpportunities.innerText()).replace(/\s+/g, ' ').trim(), opportunitiesText);
  assert.ok(await mobileOpportunities.evaluate(element => element.scrollWidth <= element.clientWidth));
  const opportunityLines = await mobileOpportunities.locator('span').all();
  const firstLine = await opportunityLines[0].boundingBox();
  const secondLine = await opportunityLines[1].boundingBox();
  assert.ok(secondLine.y > firstLine.y, 'Opportunity sentences should wrap on mobile');
  await screenshot(phone.locator('#bio'), 'bio-mobile');
  assert.ok(await phone.locator('html').evaluate(root => root.scrollWidth <= root.clientWidth));
  await phone.getByRole('tab', { name: 'Experience' }).tap();
  const activeTab = phone.getByRole('tab', { name: 'Experience', selected: true });
  assert.equal(await activeTab.evaluate(el => {
    const style = getComputedStyle(el);
    return style.backgroundColor === style.borderTopColor;
  }), true, 'The selected tab keeps its filled background after a tap');
  assert.match(await phone.getByRole('tabpanel').innerText(), /ByteDance/);
  await checkInstitutionMarks(phone, ['airs', 'bytedance']);
  await screenshot(phone.locator('#background'), 'background-mobile');
  await checkPreview(phone);
  await phone.locator('#omnipiano .pub-preview').tap();
  await inspectMedia(phone.locator('#modal-video'), false);
  await phone.getByRole('button', { name: 'Close demo' }).tap();
  assert.equal(await phone.locator('#video-modal').isVisible(), false);

  await checkPublicationDemo(phone, 'robomemory', true);
  await phone.locator('#omnipiano').scrollIntoViewIfNeeded();
  await phone.emulateMedia({ reducedMotion: 'reduce' });
  const phonePreview = phone.locator('#omnipiano .pub-preview video');
  await phone.waitForFunction(el => el.paused, await phonePreview.elementHandle());
  await phone.reload({ waitUntil: 'load' });
  assert.ok(await phonePreview.evaluate(el => el.paused && el.currentTime === 0));
  await phone.locator('#omnipiano .pub-preview').tap();
  const phoneModalVideo = phone.locator('#modal-video');
  await phone.waitForFunction(el => !el.paused && !el.muted && el.currentTime > 0, await phoneModalVideo.elementHandle());
  await phone.getByRole('button', { name: 'Close demo' }).tap();

  assert.deepEqual(issues, []);
  await browser.close();
  console.log('PASS: homepage layout, disclosures and background tabs, publication videos, Open Source, CV and VPGGT');
})().catch(error => { console.error(error); process.exit(1); });
