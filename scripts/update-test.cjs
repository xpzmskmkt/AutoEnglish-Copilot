const test = require('node:test');
const assert = require('node:assert/strict');
const { newer } = require('../src/update');

test('returns true only for strictly higher stable vX.Y.Z tag vs plain X.Y.Z current', () => {
  assert.strictEqual(newer('v1.0.3', '1.0.2'), true);
  assert.strictEqual(newer('v1.2.0', '1.1.9'), true);
  assert.strictEqual(newer('v2.0.0', '1.9.9'), true);
  assert.strictEqual(newer('v10.0.0', '2.0.0'), true);
  assert.strictEqual(newer('v1.10.0', '1.2.0'), true);
  assert.strictEqual(newer('v1.0.10', '1.0.2'), true);

  assert.strictEqual(newer('v1.0.2', '1.0.2'), false);
  assert.strictEqual(newer('v1.0.1', '1.0.2'), false);
  assert.strictEqual(newer('v1.1.9', '1.2.0'), false);
  assert.strictEqual(newer('v1.9.9', '2.0.0'), false);
});

test('rejects non-stable, wrong prefix, or malformed versions', () => {
  assert.strictEqual(newer('1.0.3', '1.0.2'), false);
  assert.strictEqual(newer('v1.0.3', 'v1.0.2'), false);
  assert.strictEqual(newer('v1.0.3-rc.1', '1.0.2'), false);
  assert.strictEqual(newer('v2.0.0-alpha.1', '1.0.0'), false);
  assert.strictEqual(newer('v1.0.3+build.1', '1.0.2'), false);
  assert.strictEqual(newer('v1.0.3', '1.0.2-beta.1'), false);
  assert.strictEqual(newer('v1.2', '1.0.0'), false);
  assert.strictEqual(newer('v1.0.3.0', '1.0.2'), false);
  assert.strictEqual(newer('v1.0.3', '1.0'), false);
  assert.strictEqual(newer('v1.0.a', '1.0.0'), false);
  assert.strictEqual(newer('', '1.0.2'), false);
  assert.strictEqual(newer('v1.0.3', ''), false);
});
const {download}=require('../src/update')
test('only accept the expected GitHub asset and SHA256',async()=>{
  const bytes=Buffer.from('sample')
  const name='AutoEnglish-Copilot-v1.0.3-win64.zip'
  const asset={name,size:bytes.length,browser_download_url:'https://github.com/xpzmskmkt/AutoEnglish-Copilot/releases/download/v1.0.3/'+name,
    digest:'sha256:'+require('node:crypto').createHash('sha256').update(bytes).digest('hex')}
  const request=async()=>({ok:true,json:async()=>({tag_name:'v1.0.3',assets:[asset]}),body:[bytes]})
  assert.equal(await download('1.0.3',request),null)
  assert.deepEqual((await download('1.0.2',request)).bytes,bytes)
  asset.digest='sha256:'+'0'.repeat(64)
  await assert.rejects(download('1.0.2',request),/digest/)
  asset.browser_download_url='https://example.invalid/'
  await assert.rejects(download('1.0.2',request),/asset/)
})
