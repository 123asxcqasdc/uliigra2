(() => {
  const root = document.documentElement;
  root.classList.add('uli-loading');
  const started = performance.now();
  let leaving = false;
  const fallback = setTimeout(finish, 6000);

  function finish(immediate = false) {
    if (leaving) return;
    leaving = true;
    clearTimeout(fallback);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    setTimeout(() => {
      root.classList.add('uli-loaded');
      setTimeout(() => {
        root.classList.remove('uli-loading', 'uli-loaded');
        document.querySelector('.uli-splash')?.remove();
      }, immediate || reduced ? 0 : 780);
    }, immediate || reduced ? 0 : Math.max(0, 500 - (performance.now() - started)));
  }

  window.addEventListener('load', () => finish(), { once: true });
  window.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    clearTimeout(fallback);
    leaving = true;
    root.classList.remove('uli-loading', 'uli-loaded');
    document.querySelector('.uli-splash')?.remove();
  });
})();
