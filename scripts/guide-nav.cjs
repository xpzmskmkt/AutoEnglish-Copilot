const assert = require('node:assert/strict');

async function readStep(step) {
  const text = ((await step.textContent()) || '').trim();
  const match = text.match(/(\d+)\s*\/\s*(\d+)/);
  assert.ok(match, `unexpected #guideStep text: ${text}`);
  return [Number(match[1]), Number(match[2])];
}

module.exports = async function (page) {
  const guide = page.locator('#guide');
  const step = page.locator('#guideStep');
  const next = page.locator('#guideNext');
  const prev = page.locator('#guidePrev');
  const skip = page.locator('#guideSkip');

  await guide.waitFor({ state: 'visible' });
  assert.equal(await guide.isVisible(), true);

  const [s1, total] = await readStep(step);
  assert.equal(s1, 1);
  assert.ok(total >= 2, `expected at least 2 guide steps, got ${total}`);

  await next.click();
  const [s2, t2] = await readStep(step);
  assert.equal(s2, 2);
  assert.equal(t2, total);

  if (total >= 3) {
    await next.click();
    const [s3, t3] = await readStep(step);
    assert.equal(s3, 3);
    assert.equal(t3, total);

    await prev.click();
    const [sb, tb] = await readStep(step);
    assert.equal(sb, 2);
    assert.equal(tb, total);
  }

  await prev.click();
  const [sBack, tBack] = await readStep(step);
  assert.equal(sBack, 1);
  assert.equal(tBack, total);

  await skip.click();
  await guide.waitFor({ state: 'hidden' });
  assert.equal(await guide.isVisible(), false);

  await page.reload({ waitUntil: 'load' });
  const settingsNav = page.locator('[data-page="settings"]');
  await settingsNav.waitFor({ state: 'visible' });
  await guide.waitFor({ state: 'hidden' });
  assert.equal(await guide.isVisible(), false);

  await settingsNav.click();
  const guideOpen = page.locator('#guideOpen');
  await guideOpen.waitFor({ state: 'visible' });
  await guideOpen.click();
  await guide.waitFor({ state: 'visible' });
  assert.equal(await guide.isVisible(), true);

  await skip.click();
  await guide.waitFor({ state: 'hidden' });
  assert.equal(await guide.isVisible(), false);
};
