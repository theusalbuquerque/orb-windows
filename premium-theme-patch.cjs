// Keep the desktop-only entitlement enforcement when regenerating Web/index.html.
module.exports = function patchPremiumTheme(html) {
  function replaceOnce(oldValue, newValue) {
    if (html.split(oldValue).length !== 2) throw new Error('Premium theme anchor changed: ' + oldValue.slice(0, 80));
    html = html.replace(oldValue, newValue);
  }
  const start = html.indexOf('window.OrbWebTheme = (() => {');
  const end = html.indexOf('\n})();\n</script>', start);
  if (start < 0 || end < 0) throw new Error('Orb Web theme module not found');
  html = html.slice(0, start) + '</script><script src="orb-premium-theme.js">' + html.slice(end + '\n})();\n'.length);
  replaceOnce('<small>Usar as cores da capa durante a reprodução.</small></span><input id="dynamic-glass" type="checkbox" role="switch">',
    '<small id="dynamic-glass-status" role="status" aria-live="polite">Verificando Orb Premium…</small></span><input id="dynamic-glass" type="checkbox" role="switch" disabled aria-describedby="dynamic-glass-status">');
  replaceOnce('OrbWebTheme.connect(state.library.theme, state.library.profile.id, loadArtwork);',
    'OrbWebTheme.connect(state.library.theme, state.library.profile.id, loadArtwork, state.token);');
  replaceOnce("function openSettings() { if (state.view !== 'settings')",
    "function openSettings() { void OrbWebTheme.refreshPremium(); if (state.view !== 'settings')");
  return html;
};
