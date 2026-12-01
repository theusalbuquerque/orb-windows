const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
(async () => {
  const source = fs.readFileSync(path.join(__dirname, 'Web', 'orb-premium-theme.js'), 'utf8');
  const fields = {'dynamic-glass': {}, 'dynamic-glass-status': {}, 'theme-pairing-hint': {}};
  const colors = new Map(), requests = [];
  const stored = new Map([['orb-web-theme:alice', '{"dynamic":true}'], ['orb-web-theme:bob', '{"dynamic":true}']]);
  const sandbox = {
    window: {}, document: {documentElement: {style: {setProperty: (k,v) => colors.set(k,v), removeProperty: k => colors.delete(k)}}, getElementById: id => fields[id]},
    localStorage: {getItem: k => stored.get(k) || null, setItem: (k,v) => stored.set(k,v)},
    matchMedia: () => ({matches:true}), setTimeout: () => 1, clearTimeout: () => {},
    AbortController, Date, api: () => new Promise((resolve,reject) => requests.push({resolve,reject})),
  };
  vm.runInNewContext(source, sandbox);
  const theme = sandbox.window.OrbWebTheme, toggle = fields['dynamic-glass'];
  const tick = () => new Promise(resolve => setImmediate(resolve));
  const token = 'a'.repeat(64), tokenB = 'b'.repeat(64);
  theme.connect(null,'alice',null,token);
  assert.equal(toggle.disabled,true); assert.equal(toggle.checked,false);
  theme.setDynamic(true); assert.equal(toggle.checked,false);
  requests.shift().resolve({userId:'alice',premium:true,expiresAt:null}); await tick();
  assert.equal(toggle.disabled,false); assert.equal(toggle.checked,true);
  theme.setDynamic(false); assert.equal(toggle.checked,false);
  theme.setDynamic(true); assert.equal(toggle.checked,true);
  void theme.refreshPremium();
  requests.shift().resolve({userId:'alice',premium:false}); await tick();
  assert.equal(toggle.disabled,true); assert.equal(toggle.checked,false);
  assert.equal(colors.get('--bg'),'#101114');
  void theme.refreshPremium(); const old = requests.shift();
  theme.connect(null,'bob',null,tokenB);
  old.resolve({userId:'alice',premium:true}); await tick();
  assert.equal(toggle.disabled,true);
  requests.shift().resolve({userId:'bob',premium:true,expiresAt:'2000-01-01T00:00:00Z'}); await tick();
  assert.equal(toggle.disabled,true);
  void theme.refreshPremium(); requests.shift().resolve({userId:'bob',premium:true}); await tick();
  assert.equal(toggle.checked,true);
  void theme.refreshPremium(); requests.shift().reject(new Error('offline')); await tick();
  assert.equal(toggle.disabled,true); assert.equal(toggle.checked,false);
  theme.reset(); assert.equal(toggle.checked,false);
  console.log('OK: paired account Premium, saved preferences, revocation, expiry, stale responses and offline lock.');
})().catch(error => { console.error(error); process.exitCode = 1; });
