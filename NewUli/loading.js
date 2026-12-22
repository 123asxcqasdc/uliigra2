(() => {
  const outgoingOnly = document.currentScript.hasAttribute('data-outgoing-only');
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

  if (!outgoingOnly) root.classList.add('uli-loading');
  const started = performance.now();
  let leaving = false;
  let outgoing = false;
  const fallback = outgoingOnly ? null : setTimeout(finish, 6000);

  function reset() {
    root.classList.remove('uli-loading', 'uli-loaded', 'uli-continuing', 'uli-outgoing');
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

  window.uliNavigate = (destination, iconUrl, card) => {
    if (outgoing) return;
    const overlay = splash();
    const url = new URL(destination, location.href);
    if (!overlay || reduced) { location.assign(url.href); return; }
    outgoing = true;
    clearTimeout(fallback);
    reset();
    const mark = overlay.querySelector('.uli-splash-mark');
    mark.src = iconUrl;
    const rect = card?.getBoundingClientRect();
    const width = document.documentElement.clientWidth;
    const height = window.innerHeight;
    const inset = px => `${Math.max(0, px)}px`;
    const clip = rect && `inset(${inset(rect.top)} ${inset(width - rect.right)} ${inset(height - rect.bottom)} ${inset(rect.left)})`;
    root.classList.add('uli-outgoing');
    // Force a new animation timeline even when clicked during the entrance.
    void overlay.offsetWidth;
    const origin = now();
    root.classList.add('uli-loading');
    if (clip && typeof overlay.animate === 'function') {
      overlay.animate([{ clipPath: clip }, { clipPath: 'inset(0px)' }], {
        duration: 460, easing: 'cubic-bezier(.16, 1, .3, 1)'
      });
      mark.animate([
        { transform: `translate(${rect.left + rect.width / 2 - width / 2}px, ${rect.top + rect.height / 2 - height / 2}px) scale(.65)` },
        { transform: 'translate(0, 0) scale(1)' }
      ], { duration: 460, easing: 'cubic-bezier(.16, 1, .3, 1)' });
    }
    try { sessionStorage.setItem(key, JSON.stringify({ url: url.href, started: origin })); } catch {}
    setTimeout(() => location.assign(url.href), clip ? 600 : 500);
  };

  if (!outgoingOnly) window.addEventListener('load', finish, { once: true });
  if (outgoingOnly) document.addEventListener('click', event => {
    const link = event.target.closest('a[data-uli-transition]');
    if (!link || event.defaultPrevented || event.button !== 0 || event.ctrlKey ||
        event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    window.uliNavigate(link.href, splash().querySelector('.uli-splash-mark').src,
      link.closest('.newuli-announcement'));
  });
  window.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    clearTimeout(fallback);
    outgoing = false;
    leaving = true;
    reset();
  });
})();
