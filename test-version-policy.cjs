const assert = require('node:assert/strict');
const fs = require('node:fs');
const version=fs.readFileSync('OrbMusic.Windows.csproj','utf8').match(/<Version>([^<]+)<\/Version>/)?.[1];
assert.ok(version,'Project version required');
if (!/^\d+\.\d+\.\d+$/.test(version)) {
  const m=version.match(/^\d+\.\d+\.\d+-(Alpha|Beta|RC)\.([1-9]\d*)\.([A-Z][A-Za-z0-9]{0,39})$/);
  assert.ok(m,'Expected X.X.X-Alpha.N.Name');
  assert.ok(Number.isSafeInteger(Number(m[2])) && Number(m[2])<=2147483647);
  assert.equal(m[3][0],String.fromCharCode(65+(Number(m[2])-1)%26),'Codename must follow alphabetic order');
}
const bridge=fs.readFileSync('Web/desktop-bridge.js','utf8');
const native=fs.readFileSync('MainWindow.xaml.cs','utf8');
assert.ok(bridge.includes("send({type:'orb-desktop:version'})"));
assert.ok(native.includes('case "orb-desktop:version":'));
assert.ok(!fs.readFileSync('Web/index.html','utf8').includes('Versão instalada: 0.1.0-alpha10'));
console.log('OK: version policy and native version display: '+version);
