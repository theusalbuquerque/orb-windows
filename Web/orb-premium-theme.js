window.OrbWebTheme = (() => {
  const roles = ['background', 'surface', 'surfaceContainer', 'surfaceContainerHigh', 'onBackground',
    'onSurface', 'onSurfaceVariant', 'primary', 'onPrimary', 'secondary', 'tertiary', 'outline', 'outlineVariant'];
  const root = document.documentElement;
  const cache = new Map();
  let baseline = null, account = null, dynamic = false, artwork = null, generation = 0, snapshotSignature = '', artworkLoader = null;
  // Preferences are not entitlements. Start locked until the paired account is
  // verified by the billing service, and never cache authorization in storage.
  let preferred = false, premium = false, pairedToken = null, status = 'unknown';
  let requestGeneration = 0, pending = false, pollTimer = null, leaseTimer = null;
  let abort = null;
  const POLL_MS = 45000, LEASE_MS = 90000;

  const rgb = hex => [1, 3, 5].map(offset => parseInt(hex.slice(offset, offset + 2), 16));
  const hex = values => '#' + values.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, amount) => hex(rgb(a).map((v, i) => v * (1 - amount) + rgb(b)[i] * amount));
  function luminance(color) {
    return rgb(color).map(v => { const s = v / 255; return s <= .04045 ? s / 12.92 : ((s + .055) / 1.055) ** 2.4; })
      .reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0);
  }
  function contrast(a, b) { const x = luminance(a), y = luminance(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); }
  const ink = background => contrast('#ffffff', background) > contrast('#000000', background) ? '#ffffff' : '#000000';
  function readable(color, background, minimum = 4.5) {
    for (let step = 0; step <= 10; step++) {
      const candidate = mix(color, ink(background), step / 10);
      if (contrast(candidate, background) >= minimum) return candidate;
    }
    return ink(background);
  }
  function fallback() {
    const dark = matchMedia('(prefers-color-scheme: dark)').matches;
    return dark ? {dark, dynamic: false, background: '#101114', surface: '#1b1c20', surfaceContainer: '#202126', surfaceContainerHigh: '#2b2c32', onBackground: '#f1f1f5', onSurface: '#f1f1f5', onSurfaceVariant: '#c3c5cf', primary: '#aec6ff', onPrimary: '#082f65', secondary: '#bdc6dc', tertiary: '#d9bfe7', outline: '#92949e', outlineVariant: '#454750'}
      : {dark, dynamic: false, background: '#faf9ff', surface: '#faf9ff', surfaceContainer: '#eeedf5', surfaceContainerHigh: '#e8e7ef', onBackground: '#191b20', onSurface: '#191b20', onSurfaceVariant: '#444650', primary: '#365e9d', onPrimary: '#ffffff', secondary: '#535f78', tertiary: '#705575', outline: '#747680', outlineVariant: '#c4c6d1'};
  }
  function valid(value) { return value && roles.every(key => /^#[0-9a-f]{6}$/i.test(value[key])) && typeof value.dark === 'boolean'; }
  function apply(palette) {
    const values = {'--orb-track': palette.track || mix(palette.background, palette.onBackground, .30), '--orb-marker': palette.marker || palette.primary, '--bg': palette.background, '--surface': palette.surfaceContainer, '--elevated': palette.surfaceContainerHigh,
      '--ink': readable(palette.onBackground, palette.background), '--muted': readable(palette.onSurfaceVariant, palette.background),
      '--line': palette.outlineVariant, '--accent': readable(palette.primary, palette.background, 3),
      '--on-accent': readable(palette.onPrimary, readable(palette.primary, palette.background, 3)), '--secondary': palette.secondary, '--tertiary': palette.tertiary};
    for (const [key, value] of Object.entries(values)) root.style.setProperty(key, value);
    root.style.colorScheme = palette.dark ? 'dark' : 'light';
  }
  // Adapted from Android Zenith PlayerTonePolicy.kt: contrast over both surfaces.
  const chroma = color => Math.max(...rgb(color)) - Math.min(...rgb(color));
  function fit(candidate, target, ratio, backgrounds) {
    for (let step = 0; step <= 100; step++) {
      const c = mix(candidate, target, step / 100);
      if (backgrounds.every(bg => contrast(c, bg) >= ratio)) return c;
    }
    return target;
  }
  function vividHue(seed) {
    const values = rgb(seed), lo = Math.min(...values), span = chroma(seed);
    return span < 12 ? seed : mix(seed, hex(values.map(c => (c-lo)*255/span)), .78);
  }
  function paletteFor(sample) {
    const dark = baseline.dark;
    // Windows has no synchronized darkening setting yet. Use a single 30% veil
    // in dark mode, keeping the sampled edge instead of an almost-black wash.
    const background = dark ? mix(sample.edge, '#000000', .30) : sample.edge;
    const seed = chroma(sample.accent) >= 24 ? sample.accent : chroma(background) >= 12 ? background :
      chroma(sample.accent) > chroma(background) ? sample.accent : background;
    const target = ink(background), away = target === '#ffffff' ? '#000000' : '#ffffff';
    const fg = fit(mix(seed,target,.87),target,4.5,[background]);
    const raised = mix(background,fg,.12);
    const elevated = contrast(fg,raised)>=4.5 && contrast(target,raised)>=4.5 ? raised : mix(background,away,.10);
    const onBoth = c => fit(c,target,4.5,[background,elevated]);
    const vivid = vividHue(seed);
    const primary = onBoth(mix(vivid,target,.18));
    const muted = onBoth(mix(seed,target,.60));
    const secondary = onBoth(mix(vivid,target,.40));
    const tertiary = onBoth(mix(seed,target,.74));
    const track = fit(mix(background,primary,.38),target,3,[background]);
    const marker = onBoth(mix(primary,fg,.5));
    return {dark:target==='#ffffff', background, surface:background, surfaceContainer:elevated,
      surfaceContainerHigh:elevated, onBackground:onBoth(fg), onSurface:onBoth(fg),
      onSurfaceVariant:muted, primary, onPrimary:fit(mix(vivid,ink(primary),.52),ink(primary),4.5,[primary]),
      secondary, tertiary, outline:mix(background,target,.45), outlineVariant:mix(background,target,.24),
      track, marker};
  }
  function seedFrom(image) {
    const canvas = document.createElement('canvas'); canvas.width = 32; canvas.height = 32;
    const context = canvas.getContext('2d', {willReadFrequently: true});
    context.drawImage(image, 0, 0, 32, 32);
    const pixels = context.getImageData(0, 0, 32, 32).data, buckets = new Map();
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i + 3] < 128) continue;
      const channels = [pixels[i], pixels[i + 1], pixels[i + 2]], high = Math.max(...channels), low = Math.min(...channels);
      if (high < 25 || low > 235) continue;
      const saturation = high ? (high - low) / high : 0;
      const weight = 1 + saturation * 3;
      const key = channels.map(v => v >> 4).join(',');
      const bucket = buckets.get(key) || {weight: 0, sum: [0, 0, 0]};
      bucket.weight += weight; channels.forEach((v, j) => bucket.sum[j] += v * weight); buckets.set(key, bucket);
    }
    // Preserve the physical right edge used by the landscape Now Playing.
    // Sample the final 10% of pixels, including monochrome and black covers.
    const edge = [0,0,0]; let weight = 0;
    for (let y=0;y<32;y++) for(let x=29;x<32;x++) {
      const i=(y*32+x)*4, a=pixels[i+3]/255;
      if(a<.5) continue;
      for(let c=0;c<3;c++) edge[c]+=pixels[i+c]*a;
      weight+=a;
    }
    if (!weight) return null;
    const edgeColor=hex(edge.map(v=>v/weight));
    const winner=[...buckets.values()].sort((a,b)=>b.weight-a.weight)[0];
    return {edge:edgeColor, accent:winner ? hex(winner.sum.map(v=>v/winner.weight)) : edgeColor};
  }
  function forArtwork(url) {
    artwork = url || null;
    const request = ++generation;
    if (!dynamic) return;
    if (!artwork) { apply(baseline || fallback()); return; }
    if (!/^https:\/\//.test(artwork)) return;
    if (cache.has(artwork)) { const seed = cache.get(artwork); cache.delete(artwork); cache.set(artwork, seed); apply(paletteFor(seed)); return; }
    let objectUrl = null;
    const release = () => { if (objectUrl) { URL.revokeObjectURL(objectUrl); objectUrl = null; } };
    const image = new Image(); image.crossOrigin = 'anonymous'; image.referrerPolicy = 'no-referrer';
    const requestedUrl = artwork;
    image.onload = () => {
      if (request !== generation || !dynamic) { release(); return; }
      try {
        const seed = seedFrom(image); if (!seed) return;
        cache.set(requestedUrl, seed); if (cache.size > 128) cache.delete(cache.keys().next().value);
        apply(paletteFor(seed));
      } catch { /* Keep the previous palette when a cover cannot be sampled. */ }
      finally { release(); }
    };
    image.onerror = release;
    if (artworkLoader && requestedUrl.startsWith('https://resources.tidal.com/')) {
      artworkLoader(requestedUrl).then(blob => {
        if (request !== generation || !dynamic) return;
        objectUrl = URL.createObjectURL(blob); image.src = objectUrl;
      }).catch(release);
    } else image.src = artwork;
  }

  function renderPremium() {
    const toggle = document.getElementById('dynamic-glass');
    const note = document.getElementById('dynamic-glass-status');
    if (toggle) { toggle.disabled = !premium; toggle.checked = premium && preferred; }
    if (note) note.textContent = status === 'premium'
      ? 'Usar as cores da capa durante a reprodução.'
      : status === 'free' ? 'Recurso exclusivo do Orb Premium.'
      : status === 'checking' ? 'Verificando Orb Premium…'
      : 'Não foi possível validar o Orb Premium. Tente novamente.';
  }
  function applyEffective() {
    const next = premium && preferred;
    if (next !== dynamic) {
      dynamic = next; ++generation;
      if (!dynamic) apply(baseline || fallback());
      else if (artwork) forArtwork(artwork);
    }
    renderPremium();
  }
  function stopVerification() {
    ++requestGeneration;
    if (abort) abort.abort();
    abort = null; pending = false;
    clearTimeout(pollTimer); clearTimeout(leaseTimer);
    pollTimer = leaseTimer = null;
  }
  function setPremium(value, nextStatus, expiryMs) {
    clearTimeout(leaseTimer); leaseTimer = null;
    premium = value === true;
    status = nextStatus;
    applyEffective();
    if (premium) {
      const duration = Math.min(LEASE_MS, expiryMs == null ? LEASE_MS : expiryMs - Date.now());
      if (duration <= 0) { premium = false; status = 'free'; applyEffective(); return; }
      leaseTimer = setTimeout(() => {
        premium = false; status = 'unknown'; applyEffective(); void refreshPremium();
      }, duration);
    }
  }
  async function refreshPremium() {
    if (!pairedToken || !account || pending) return;
    clearTimeout(pollTimer);
    const expectedToken = pairedToken, expectedAccount = account, request = ++requestGeneration;
    pending = true;
    abort = new AbortController();
    const controller = abort;
    const deadline = setTimeout(() => controller.abort(), 24000);
    const current = () => request === requestGeneration && pairedToken === expectedToken && account === expectedAccount;
    if (!premium) { status = 'checking'; renderPremium(); }
    try {
      const result = await api('/premium', {signal: controller.signal});
      if (!current()) return;
      if (result?.userId !== expectedAccount || typeof result.premium !== 'boolean') throw new Error('Invalid Premium entitlement');
      const expiry = result.expiresAt == null ? null : Date.parse(result.expiresAt);
      if (expiry !== null && !Number.isFinite(expiry)) throw new Error('Invalid Premium expiry');
      const allowed = result.premium === true && (expiry === null || expiry > Date.now());
      setPremium(allowed, allowed ? 'premium' : 'free', expiry);
    } catch {
      if (current()) setPremium(false, 'unknown', null);
    } finally {
      clearTimeout(deadline);
      if (current()) {
        pending = false; abort = null;
        pollTimer = setTimeout(() => void refreshPremium(), POLL_MS);
      }
    }
  }
  function connect(snapshot, userId, loader, token) {
    artworkLoader = loader || null;
    const next = valid(snapshot) ? snapshot : fallback();
    const signature = JSON.stringify(next);
    const nextAccount = typeof userId === 'string' ? userId : null;
    const nextToken = typeof token === 'string' && /^[a-f0-9]{64}$/.test(token) ? token : null;
    const sameSession = account === nextAccount && pairedToken === nextToken;
    if (!sameSession) {
      stopVerification();
      ++generation; artwork = null; premium = false; dynamic = false; status = 'checking';
      account = nextAccount; pairedToken = nextToken; preferred = !!next.dynamic;
      try {
        const stored = JSON.parse(localStorage.getItem('orb-web-theme:' + account));
        if (typeof stored?.dynamic === 'boolean') preferred = stored.dynamic;
      } catch { /* Preference only, never authorization. */ }
    }
    baseline = next;
    document.getElementById('theme-pairing-hint').hidden = valid(snapshot);
    if (!sameSession || snapshotSignature !== signature) {
      snapshotSignature = signature; apply(baseline);
      if (dynamic && artwork) forArtwork(artwork);
    }
    renderPremium();
    if (pairedToken && account) void refreshPremium();
  }
  function setDynamic(enabled) {
    if (!premium || !account || !pairedToken) { renderPremium(); return; }
    preferred = enabled === true;
    try { localStorage.setItem('orb-web-theme:' + account, JSON.stringify({dynamic: preferred})); } catch {}
    applyEffective();
  }
  function reset() {
    stopVerification();
    ++generation; account = null; pairedToken = null; baseline = null; artwork = null; snapshotSignature = '';
    dynamic = false; preferred = false; premium = false; status = 'unknown';
    for (const key of ['--orb-track', '--orb-marker', '--bg', '--surface', '--elevated', '--ink', '--muted', '--line', '--accent', '--on-accent', '--secondary', '--tertiary']) root.style.removeProperty(key);
    root.style.removeProperty('color-scheme');
    renderPremium();
  }
  return {connect, forArtwork, setDynamic, reset, refreshPremium};
})();
