(() => {
  const script = document.currentScript;
  const key = 'uli_locale';
  const root = document.documentElement;
  const stored = () => { try { return localStorage.getItem(key); } catch { return null; } };
  function preferredLanguage() {
    const saved = stored();
    if (saved === 'en' || saved === 'ru') return saved;
    const preferences = [...(navigator.languages || []), navigator.language];
    for (const preference of preferences) {
      const base = preference?.toLowerCase().split('-')[0];
      if (base === 'en' || base === 'ru') return base;
    }
    return 'ru';
  }
  let language = preferredLanguage();
  let messages = Object.create(null);
  let patterns = [];
  let dictionary;
  let switcher;
  const history = new WeakMap();
  const attributes = ['aria-label', 'alt', 'placeholder', 'title'];
  const ignored = 'script,style,svg,code,textarea,pre,[translate="no"],#allList,.file-name,.player-name,.article-content,.preview-excerpt,.product-name,.product-desc,.main-image,tbody,#app,#lottie-container,#botName,#botUsername';
  const normalize = value => value.replace(/\s+/g, ' ').trim();
  const escapeRegex = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  function translate(source) {
    if (language !== 'en') return source;
    const text = normalize(source);
    if (!/[А-Яа-яЁё]/.test(text)) return source;
    let result = messages[text] ?? messages[text.toLowerCase()];
    const title = text.endsWith(' — Ули') ? text.slice(0, -6).trimEnd() : null;
    if (!result && title) result = `${messages[title] ?? title} — Uli`;
    if (!result) {
      for (const { regex, indexes, template } of patterns) {
        const match = text.match(regex);
        if (!match) continue;
        result = template.replace(/\{(\d+)\}/g, (_, index) => {
          const value = match[indexes.indexOf(index) + 1];
          return messages[value] ?? value;
        });
        break;
      }
    }
    if (!result) return source;
    return source.match(/^\s*/)[0] + result + source.match(/\s*$/)[0];
  }

  function update(node, field, get, set) {
    const current = get();
    if (!current) return;
    let fields = history.get(node);
    const state = fields?.get(field);
    const source = state?.shown === current ? state.source : current;
    const shown = translate(source);
    if (current === shown && !state) return;
    if (!fields) history.set(node, fields = new Map());
    fields.set(field, { source, shown });
    if (shown !== current) set(shown);
  }

  function visit(node) {
    if (node.nodeType === Node.TEXT_NODE) {
      if (!node.parentElement?.closest(ignored)) update(node, 'text', () => node.data, value => { node.data = value; });
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE || node.closest(ignored)) return;
    for (const attr of attributes) update(node, attr, () => node.getAttribute(attr), value => node.setAttribute(attr, value));
    for (const child of node.childNodes) visit(child);
  }

  function loadDictionary() {
    dictionary ??= fetch('/assets/lang/en.json?v=2')
      .then(response => { if (!response.ok) throw new Error('Locale unavailable'); return response.json(); })
      .then(entries => {
        for (const [source, template] of Object.entries(entries)) {
          if (!/\{\d+\}/.test(source)) { messages[source] = template; continue; }
          const indexes = [...source.matchAll(/\{(\d+)\}/g)].map(match => match[1]);
          const regex = new RegExp('^' + source.split(/\{\d+\}/).map(escapeRegex).join('(.+?)') + '$');
          patterns.push({ regex, indexes, template });
        }
      })
      .catch(() => { dictionary = undefined; });
    return dictionary;
  }

  async function apply(next, save = false) {
    language = next === 'en' ? 'en' : 'ru';
    if (save) { try { localStorage.setItem(key, language); } catch {} }
    if (switcher) {
      switcher.value = language;
      switcher.setAttribute('aria-label', language === 'en' ? 'Language' : 'Язык');
    }
    root.lang = language;
    if (language === 'en') await loadDictionary();
    visit(root);
  }

  window.uliTranslate = translate;
  window.addEventListener('languagechange', () => apply(preferredLanguage()));
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) apply(preferredLanguage());
  });

  if (!script.hasAttribute('data-no-switch')) {
    switcher = document.createElement('select');
    switcher.className = 'uli-language';
    switcher.setAttribute('translate', 'no');
    for (const [value, label] of [['ru', 'Русский'], ['en', 'English']]) switcher.add(new Option(label, value));
    switcher.addEventListener('change', () => apply(switcher.value, true));
    document.body.append(switcher);
  }

  new MutationObserver(records => {
    for (const record of records) {
      if (record.type === 'childList') {
        for (const node of record.addedNodes) visit(node);
      } else if (record.type === 'attributes') {
        const node = record.target;
        const attr = record.attributeName;
        if (!node.closest(ignored)) update(node, attr, () => node.getAttribute(attr), value => node.setAttribute(attr, value));
      } else visit(record.target);
    }
  }).observe(root, { subtree: true, characterData: true, childList: true, attributes: true, attributeFilter: attributes });
  apply(language);
})();
