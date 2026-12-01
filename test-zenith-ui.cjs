// Zenith artwork tone policy and CSS regressions.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const read = name => fs.readFileSync(path.join(__dirname,name),'utf8');
const source = read('Web/orb-premium-theme.js');
const colors = new Map();
const fields = {'dynamic-glass':{}, 'dynamic-glass-status':{}, 'theme-pairing-hint':{}};
const sandbox = {
  window:{}, document:{documentElement:{style:{setProperty:(k,v)=>colors.set(k,v),removeProperty:k=>colors.delete(k)}}, getElementById:id=>fields[id]},
  matchMedia:()=>({matches:true}), localStorage:{getItem:()=>null}, setTimeout:()=>1,clearTimeout:()=>{},
  AbortController, Date, api:()=>new Promise(()=>{})
};
const seam = 'return {connect, forArtwork, setDynamic, reset, refreshPremium};';
assert.equal(source.split(seam).length,2);
vm.runInNewContext(source.replace(seam,'return {connect, forArtwork, setDynamic, reset, refreshPremium, paletteFor, contrast, seedFrom};'),sandbox);
const theme = sandbox.window.OrbWebTheme;
const setBaseline = dark => theme.connect({
  dark,background:dark?'#101114':'#faf9ff',surface:'#303030',surfaceContainer:'#303030',
  surfaceContainerHigh:'#404040',onBackground:'#ffffff',onSurface:'#ffffff',onSurfaceVariant:'#dddddd',
  primary:'#aec6ff',onPrimary:'#101114',secondary:'#c3c5cf',tertiary:'#e0b9c7',outline:'#999999',outlineVariant:'#444444'
},null,null,null);
for (const dark of [true,false]) {
  setBaseline(dark);
  for (const edge of ['#000000','#ffffff','#777777','#808080','#fa003c','#00ff00','#0000ff','#ffbd78','#123456']) {
    for(const accent of ['#ffffff','#000000','#ff0033','#00ffce','#ffbb00']) {
      const p=theme.paletteFor({edge,accent});
      for(const fg of [p.onBackground,p.onSurface,p.onSurfaceVariant,p.primary,p.secondary,p.tertiary,p.marker]) {
        assert.ok(theme.contrast(fg,p.background)>=4.5, 'canvas contrast '+edge+' '+fg);
        assert.ok(theme.contrast(fg,p.surfaceContainerHigh)>=4.5, 'raised contrast '+edge+' '+fg);
      }
      assert.ok(theme.contrast(p.onPrimary,p.primary)>=4.5);
      assert.ok(theme.contrast(p.track,p.background)>=3);
    }
  }
}
const pixels=new Uint8ClampedArray(32*32*4);
for(let y=0;y<32;y++)for(let x=0;x<32;x++){
  const i=(y*32+x)*4; const rgb=x>=29?[22,88,144]:[220,44,80];
  pixels.set([...rgb,255],i);
}
sandbox.document.createElement=()=>({getContext:()=>({drawImage(){},getImageData:()=>({data:pixels})})});
const sample=theme.seedFrom({});
assert.equal(sample.edge,'#165890');
assert.equal(sample.accent,'#dc2c50');
pixels.fill(0);for(let i=3;i<pixels.length;i+=4)pixels[i]=255;
assert.equal(theme.seedFrom({}).edge,'#000000','black artwork remains valid');
pixels.fill(0);
assert.equal(theme.seedFrom({}),null,'transparent artwork must not set a palette');
theme.reset();
assert.equal(colors.has('--orb-track'),false);
assert.equal(colors.has('--orb-marker'),false);
const css=read('Web/desktop.css');
assert.ok(css.includes('#now-playing .full-art::after'));
assert.ok(css.includes('@media(prefers-reduced-motion:reduce)'));
assert.ok(css.includes('.nav-item.selected'));
console.log('OK: Zenith edge sampling, 90 tone combinations, WCAG text contrast, track contrast, reset and layout rules.');
