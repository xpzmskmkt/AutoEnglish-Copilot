const assert = require('node:assert/strict');

const BLOCKED_API = ['/api/flash', '/api/start', '/api/ai-save', '/api/ai-delete'];
const EXPECTED_VER = 'v' + require('../package.json').version;

module.exports = async function (page, url) {
  const pageUrl = new URL(url);
  const badApi = [];
  const external = [];
  const onRequest = (req) => {
    const raw = req.url();
    if (!/^(?:https?|wss?):/i.test(raw)) return;
    const u = new URL(raw);
    if (u.protocol.startsWith('http') ? u.origin !== pageUrl.origin : u.host !== pageUrl.host) external.push(raw);
    if (BLOCKED_API.some((p) => u.pathname === p || u.pathname.startsWith(`${p}/`))) badApi.push(u.pathname);
  };

  page.on('request', onRequest);
  page.on('websocket',onRequest);
  try {
    await page.goto(url,{waitUntil:'load'});
    await page.waitForFunction(()=>window.appInstance && !document.querySelector('#basicMode').disabled &&
      document.querySelector('#aiStats').textContent.includes('累计'),null,{timeout:10000});
    const text = async (sel) => ((await page.locator(sel).textContent()) || '').trim();
    assert.equal(await text('#ver'), EXPECTED_VER);
    assert.ok(await page.isVisible('#homeLogin'));
    await page.click('#privacyOK');
    assert.ok(await page.isVisible('#guideLogin #homeLogin'));
    await page.click('#guideSkip');
    assert.ok(await page.isVisible('#homeLoginHost #homeLogin'));
    assert.equal(await page.locator('#playRate').inputValue(),'1');
    assert.deepEqual(badApi,[]);
    const login=route=>route.fulfill({json:{ok:true,opened:true}});
    const scan=route=>route.fulfill({json:{ok:true,courses:[{cid:'92',name:'Sample course'}]}});
    await page.route('**/api/login',login);
    await page.route('**/api/scan_courses',scan);
    try {
      await page.click('#homeLogin',{timeout:4000});
      await page.waitForSelector('#homeScan.btn-primary',{timeout:4000});
      assert.match(await text('#loginStatus'),/扫描课程/);
      await page.click('#homeScan',{timeout:4000});
      await page.waitForSelector('#courseList .crow',{timeout:4000});
      assert.match(await text('#courseList'),/Sample course/);
      await page.selectOption('#playRate','1.5');
      assert.equal(await page.inputValue('#playRate'),'1.5');
      await page.selectOption('#playRate','1');
    } finally {
      await page.unroute('**/api/login',login);
      await page.unroute('**/api/scan_courses',scan);
    }
    console.log('First login, course scanning and speed picker OK (offline)');
    for (const name of ['about', 'ai', 'library', 'home']) {
      await page.locator(`[data-page="${name}"]`).click();
      await page.locator(`#${name}`).waitFor({ state: 'visible', timeout: 5000 });
      assert.equal(await page.locator(`#${name}`).isVisible(), true, `#${name} not visible`);
      if (name === 'about') assert.equal(await text('#aboutVersion'), EXPECTED_VER);
      if (name === 'ai') {
        assert.equal(await page.locator('#aiProvider').inputValue(), 'deepseek');
        assert.equal(await page.locator('#saveKey').inputValue(), '');
      }
    }
    assert.equal(await page.locator('#trustDefault').isChecked(), false);
    assert.equal(await page.locator('#flashOn').isChecked(), false);
    const domExternal = await page.evaluate((orig) =>
      [...document.querySelectorAll('script[src],link[href],iframe[src],img[src]')]
        .map((el) => el.getAttribute('src') || el.getAttribute('href') || '')
        .filter((v) => /^(?:https?:)?\/\//i.test(v) && new URL(v, location.href).origin !== orig),
      pageUrl.origin
    );
    assert.deepEqual(badApi, [], `unexpected API requests: ${badApi.join(', ')}`);
    assert.deepEqual([...external, ...domExternal], [], `external URLs: ${[...external, ...domExternal].join(', ')}`);
  } finally {
    page.off('request', onRequest);
    page.off('websocket',onRequest);
  }
};
