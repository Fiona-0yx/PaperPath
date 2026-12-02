(() => {
  const root = document.documentElement;
  const preference = matchMedia('(prefers-color-scheme: dark)');
  const storageKey = 'useDarkKEY';
  let parentRoot;
  try {
    if (parent !== window) parentRoot = parent.document.documentElement;
  } catch {
    // A cross-origin embedding cannot share its applied theme.
  }
  function syncTheme() {
    let selected;
    try { selected = localStorage.getItem(storageKey); } catch {}
    if (parentRoot?.classList.contains('dark')) selected = 'dark';
    else if (parentRoot?.classList.contains('light')) selected = 'light';
    const dark = selected === 'dark' || (selected !== 'light' && preference.matches);
    root.classList.toggle('dark', dark);
    root.classList.toggle('light', !dark);
  }
  if (parentRoot) {
    new MutationObserver(syncTheme).observe(parentRoot, { attributes: true, attributeFilter: ['class'] });
  }
  preference.addEventListener('change', syncTheme);
  window.addEventListener('storage', event => {
    if (event.key === storageKey || event.key === null) syncTheme();
  });
  syncTheme();
})();
