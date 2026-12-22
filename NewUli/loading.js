(() => {
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const key = 'newuli-splash-handoff';
  const now = () => performance.timeOrigin + performance.now();
  const splash = () => document.querySelector('.uli-splash');
  let continuing = false;
  try {
    const previous = JSON.parse(sessionStorage.getItem(key));
    sessionStorage.removeItem(key);
    const elapsed = previous && now() - previous.started;
    if (previous?.url === location.href && elapsed >= 0 && elapsed < 30000) {
      root.style.setProperty('--uli-orbit-delay', `${-(elapsed % 2000)}ms`);
      root.classList.add('uli-continuing');
      continuing = true;
    }
  } catch {}

  root.classList.add('uli-loading');
  const started = performance.now();
  let leaving = false;
  let outgoing = false;
  const fallback = setTimeout(finish, 6000);

  function reset() {
    root.classList.remove('uli-loading', 'uli-loaded', 'uli-continuing');
    root.style.removeProperty('--uli-orbit-delay');
  }

  function finish() {
    if (leaving || outgoing) return;
    leaving = true;
    clearTimeout(fallback);
    setTimeout(() => {
      if (outgoing) return;
      root.classList.add('uli-loaded');
      setTimeout(() => { if (!outgoing) reset(); }, reduced ? 0 : 780);
    }, reduced ? 0 : Math.max(0, (continuing ? 100 : 500) - (performance.now() - started)));
  }

  window.uliNavigate = (destination, iconUrl) => {
    if (outgoing) return;
    const overlay = splash();
    const url = new URL(destination, location.href);
    if (!overlay || reduced) { location.assign(url.href); return; }
    outgoing = true;
    clearTimeout(fallback);
    reset();
    overlay.querySelector('.uli-splash-mark').src = iconUrl;
    // Force a new animation timeline even when clicked during the entrance.
    void overlay.offsetWidth;
    const origin = now();
    root.classList.add('uli-loading');
    try { sessionStorage.setItem(key, JSON.stringify({ url: url.href, started: origin })); } catch {}
    setTimeout(() => location.assign(url.href), 500);
  };

  window.addEventListener('load', finish, { once: true });
  window.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    clearTimeout(fallback);
    outgoing = false;
    leaving = true;
    reset();
  });
})();
