const assert = require('node:assert/strict');

async function dismissGuide(page) {
  const guide = page.locator('#guide');
  if (await guide.isVisible()) {
    await page.locator('#guideSkip').click();
    await guide.waitFor({ state: 'hidden' });
  }
}

async function openSettings(page) {
  const settingsNav = page.locator('[data-page="settings"]');
  await settingsNav.waitFor({ state: 'visible' });
  await settingsNav.click();
  await page.locator('#basicMode').waitFor({ state: 'visible' });
}

async function assertMode(page, mode) {
  const isAdv = mode === 'advanced';
  const basic = page.locator('#basicMode');
  const adv = page.locator('#advancedMode');
  const advSettings = page.locator('#advancedSettings');
  const minutes = page.locator('#minutes');
  const maxItems = page.locator('#maxItems');

  await advSettings.waitFor({ state: isAdv ? 'visible' : 'hidden' });
  assert.equal(await basic.getAttribute('aria-pressed'), isAdv ? 'false' : 'true');
  assert.equal(await adv.getAttribute('aria-pressed'), isAdv ? 'true' : 'false');
  assert.equal(await advSettings.isVisible(), isAdv);
  assert.equal(await minutes.isVisible(), true);
  assert.equal(await maxItems.isVisible(), isAdv);
}

module.exports = async function (page) {
  await dismissGuide(page);
  await openSettings(page);
  await assertMode(page, 'basic');

  await page.locator('#advancedMode').click();
  await assertMode(page, 'advanced');

  await page.reload({ waitUntil: 'load' });
  await dismissGuide(page);
  await openSettings(page);
  await assertMode(page, 'advanced');

  await page.locator('#basicMode').click();
  await assertMode(page, 'basic');
};
