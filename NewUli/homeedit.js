(() => {
  const repo = '123asxcqasdc/uliigra2';
  const endpoint = `https://api.github.com/repos/${repo}`;
  const startMarker = '<!-- catalog:start -->';
  const endMarker = '<!-- catalog:end -->';
  const get = id => document.getElementById(id);
  const form = get('repo-form');
  const editor = get('card-editor');
  const picker = get('card-picker');
  const save = get('save-catalog');
  const status = get('editor-status');
  const commitLink = get('editor-commit');
  const files = new Map();
  const tokenKey = 'uli_homeedit_pat';
  const remember = get('remember-pat');
  try {
    const savedToken = localStorage.getItem(tokenKey);
    if (savedToken) {
      get('pat').value = savedToken;
      remember.checked = true;
    }
  } catch {}
  remember.addEventListener('change', () => {
    if (!remember.checked) {
      try { localStorage.removeItem(tokenKey); } catch {}
    }
  });
  let snapshot;
  let selected;
  let busy = false;
  let dirty = false;

  const message = text => { status.textContent = text; };
  const children = () => snapshot ? [...snapshot.grid.children] : [];
  const branchPath = branch => branch.split('/').map(encodeURIComponent).join('/');

  async function github(path, token, method = 'GET', body) {
    const response = await fetch(endpoint + path, {
      method, cache: 'no-store', redirect: 'error', credentials: 'omit',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        ...(body ? { 'Content-Type': 'application/json' } : {})
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(20000)
    });
    if (!response.ok) {
      if (response.status === 401) throw new Error('GitHub не принял токен. Проверьте его срок действия.');
      if (response.status === 403) throw new Error('GitHub запретил операцию. Проверьте права токена и правила ветки.');
      if (response.status === 404) throw new Error('GitHub не нашёл ветку, файл или репозиторий. Проверьте ветку и доступ токена.');
      if (response.status === 409 || response.status === 422) throw new Error('GitHub не принял изменение. Проверьте правила ветки или загрузите её заново.');
      throw new Error(`Ошибка GitHub: HTTP ${response.status}.`);
    }
    return response.json();
  }

  function base64(bytes) {
    let binary = '';
    for (let i = 0; i < bytes.length; i += 0x4000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x4000));
    return btoa(binary);
  }

  function parsePage(source) {
    const start = source.indexOf(startMarker);
    const end = source.indexOf(endMarker);
    if (start < 0 || end < start || start !== source.lastIndexOf(startMarker) || end !== source.lastIndexOf(endMarker)) {
      throw new Error('В этой ветке ещё нет разметки редактора каталога.');
    }
    const from = start + startMarker.length;
    const doc = new DOMParser().parseFromString(source.slice(from, end), 'text/html');
    const grid = doc.body.firstElementChild;
    if (!grid || grid.id !== 'cards-grid' || doc.body.children.length !== 1 || [...grid.children].some(card =>
      !card.dataset.id || !card.querySelector('h2') || !card.querySelector('p') || !card.querySelector('.card-icon') || !card.querySelector('a.card-btn'))) {
      throw new Error('Не удалось прочитать карточки каталога.');
    }
    return { source, from, end, grid };
  }

  function safeLink(value) {
    if (!value || /^\/\/|[\u0000-\u001f\u007f\\]/.test(value)) return false;
    try { return ['https:', 'http:'].includes(new URL(value, 'https://uliigra2.c6t.ru/home').protocol); }
    catch { return false; }
  }

  function setBusy(value) {
    busy = value;
    for (const control of form.elements) control.disabled = value;
    editor.disabled = value || !snapshot;
    save.disabled = value || !dirty;
  }

  function changed() {
    dirty = true;
    save.disabled = busy;
    commitLink.hidden = true;
  }

  function removeIcon(id) {
    const file = files.get(id);
    if (file) URL.revokeObjectURL(file.preview);
    files.delete(id);
  }

  function showCard(id) {
    selected = children().find(card => card.dataset.id === id);
    picker.value = selected?.dataset.id || '';
    get('card-fields').hidden = !selected;
    get('card-icon').value = '';
    const index = children().indexOf(selected);
    get('move-up').disabled = index <= 0;
    get('move-down').disabled = index < 0 || index >= children().length - 1;
    get('remove-card').disabled = !selected;
    if (!selected) return;
    get('card-title').value = selected.querySelector('h2').textContent.trim();
    get('card-description').value = selected.querySelector('p').textContent.trim();
    get('card-url').value = selected.dataset.url || '';
    const savedIcon = selected.querySelector('.card-icon').getAttribute('src');
    get('icon-preview').src = files.get(id)?.preview || (savedIcon?.startsWith('/assets/icons/') ? savedIcon : '/assets/icons/snail.svg');
  }

  function updatePicker(id) {
    picker.replaceChildren(...children().map(card => new Option(card.querySelector('h2').textContent.trim() || '—', card.dataset.id)));
    showCard(id || children()[0]?.dataset.id);
  }

  picker.addEventListener('change', () => showCard(picker.value));
  get('card-title').addEventListener('input', event => {
    const title = event.target.value;
    selected.querySelector('h2').textContent = title;
    selected.querySelector('.card-icon').setAttribute('alt', title);
    picker.selectedOptions[0].textContent = title || '—';
    changed();
  });
  get('card-description').addEventListener('input', event => {
    selected.querySelector('p').textContent = event.target.value;
    changed();
  });
  get('card-url').addEventListener('input', event => {
    const url = event.target.value.trim();
    selected.dataset.url = url;
    selected.querySelector('a.card-btn').setAttribute('href', url);
    changed();
  });

  const newCard = `
    <div class="animate-card tilt-card aspect-square bg-[#062e18] p-5 md:p-6 flex flex-col justify-between rounded-none shadow-xl">
      <div class="card-content relative z-10 flex flex-col pointer-events-none">
        <img src="/assets/icons/snail.svg" alt="" draggable="false" class="card-icon w-9 h-9 md:w-10 md:h-10 object-contain mb-3">
        <h2 class="text-lg md:text-xl font-bold text-green-300 leading-snug"></h2>
        <p class="text-xs md:text-sm text-green-100/70 mt-1 leading-relaxed"></p>
      </div>
      <a href="/home" draggable="false" class="card-btn relative z-10 w-full py-2.5 bg-emerald-500 hover:bg-emerald-400 text-black font-semibold text-center text-sm rounded-none transition-colors">Перейти</a>
    </div>`;
  get('add-card').addEventListener('click', () => {
    const template = document.createElement('template');
    template.innerHTML = newCard;
    const card = template.content.firstElementChild;
    card.dataset.id = `card-${crypto.randomUUID()}`;
    card.dataset.url = '/home';
    snapshot.grid.append(card);
    updatePicker(card.dataset.id);
    get('card-title').focus();
    changed();
  });
  get('remove-card').addEventListener('click', () => {
    const prompt = 'Удалить выбранную карточку?';
    if (!window.confirm(window.uliTranslate?.(prompt) ?? prompt)) return;
    removeIcon(selected.dataset.id);
    selected.remove();
    updatePicker();
    changed();
  });
  get('move-up').addEventListener('click', () => {
    selected.previousElementSibling?.before(selected);
    updatePicker(selected.dataset.id);
    changed();
  });
  get('move-down').addEventListener('click', () => {
    selected.nextElementSibling?.after(selected);
    updatePicker(selected.dataset.id);
    changed();
  });

  const safeSvgTags = new Set('svg g defs path rect circle ellipse line polygon polyline linearGradient radialGradient stop clipPath mask symbol use title desc'.split(' '));
  const safeSvgAttrs = new Set('xmlns version id viewBox width height x y x1 x2 y1 y2 cx cy r rx ry fx fy fr d points transform fill fill-rule fill-opacity stroke stroke-width stroke-opacity stroke-linecap stroke-linejoin stroke-miterlimit stroke-dasharray stroke-dashoffset opacity offset stop-color stop-opacity gradientUnits gradientTransform spreadMethod clip-path clip-rule clipPathUnits mask maskUnits maskContentUnits preserveAspectRatio vector-effect'.split(' '));

  async function validateIcon(file) {
    if (file.size > 256 * 1024) throw new Error('Размер иконки не должен превышать 256 КБ.');
    if (/\.svg$/i.test(file.name)) {
      const text = await file.text();
      if (/<!DOCTYPE|<\?/i.test(text.replace(/^\s*<\?xml\s[^?]*\?>/i, ''))) throw new Error('В SVG запрещены объявления DTD и внешние инструкции.');
      const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
      if (doc.documentElement.localName !== 'svg') throw new Error('Не удалось прочитать SVG.');
      for (const node of doc.querySelectorAll('*')) {
        if (node.namespaceURI !== 'http://www.w3.org/2000/svg' || !safeSvgTags.has(node.localName)) {
          throw new Error('SVG содержит неподдерживаемый элемент.');
        }
        for (const attr of node.attributes) {
          const value = attr.value.trim();
          if (attr.namespaceURI === 'http://www.w3.org/2000/xmlns/') {
            if (['http://www.w3.org/2000/svg', 'http://www.w3.org/1999/xlink'].includes(value)) continue;
            throw new Error('SVG содержит неподдерживаемое пространство имён.');
          }
          if (attr.name === 'href' || attr.name === 'xlink:href') {
            if (['use', 'linearGradient', 'radialGradient'].includes(node.localName) && /^#[\w.:-]+$/.test(value)) continue;
            throw new Error('В SVG разрешены только ссылки на элементы внутри файла.');
          }
          if (value.includes('\\') || (/url\s*\(/i.test(value) && !/^url\(\s*(['"]?)#[\w.:-]+\1\s*\)$/i.test(value))) {
            throw new Error('В SVG разрешены только ссылки на элементы внутри файла.');
          }
          if (!safeSvgAttrs.has(attr.name)) throw new Error('SVG содержит неподдерживаемый атрибут.');
        }
      }
      return { ext: 'svg', blob: new Blob([new XMLSerializer().serializeToString(doc.documentElement)], { type: 'image/svg+xml' }) };
    }
    if (!/\.png$/i.test(file.name)) throw new Error('Выберите файл SVG или PNG.');
    const header = new DataView(await file.slice(0, 24).arrayBuffer());
    if (header.byteLength !== 24 || header.getUint32(0) !== 0x89504e47 || header.getUint32(4) !== 0x0d0a1a0a ||
        header.getUint32(12) !== 0x49484452 || header.getUint32(16) > 1024 || header.getUint32(20) > 1024) {
      throw new Error('Выберите корректный PNG размером до 1024 × 1024.');
    }
    const image = await createImageBitmap(file);
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    canvas.getContext('2d').drawImage(image, 0, 0);
    image.close();
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    if (!blob || blob.size > 256 * 1024) throw new Error('Размер иконки не должен превышать 256 КБ.');
    return { ext: 'png', blob };
  }

  get('card-icon').addEventListener('change', async event => {
    const file = event.target.files[0];
    if (!file || !selected) return;
    const id = selected.dataset.id;
    setBusy(true);
    try {
      const { ext, blob } = await validateIcon(file);
      removeIcon(id);
      files.set(id, { blob, path: `assets/icons/catalog-${crypto.randomUUID()}.${ext}`, preview: URL.createObjectURL(blob) });
      showCard(id);
      changed();
      message('Иконка готова к сохранению.');
    } catch (error) {
      message(error.message);
      event.target.value = '';
    } finally { setBusy(false); }
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (busy) return;
    const prompt = 'Отменить несохранённые изменения?';
    if (dirty && !window.confirm(window.uliTranslate?.(prompt) ?? prompt)) return;
    const branch = get('branch').value.trim();
    const token = get('pat').value.trim();
    if (!branch || !token) return;
    setBusy(true);
    commitLink.hidden = true;
    message('Загружаем каталог из GitHub…');
    try {
      const { commit } = await github(`/branches/${branchPath(branch)}`, token);
      const { content, encoding } = await github(`/contents/home.html?ref=${encodeURIComponent(commit.sha)}`, token);
      if (encoding !== 'base64') throw new Error('Не удалось прочитать home.html из GitHub.');
      const source = new TextDecoder().decode(Uint8Array.from(atob(content), char => char.charCodeAt(0)));
      const page = parsePage(source);
      for (const id of files.keys()) removeIcon(id);
      snapshot = { ...page, branch, sha: commit.sha, tree: commit.commit.tree.sha };
      dirty = false;
      updatePicker();
      message('Каталог загружен. Можно редактировать карточки.');
      if (remember.checked) {
        try { localStorage.setItem(tokenKey, token); }
        catch { message('Каталог загружен, но браузер не сохранил токен.'); }
      }
    } catch (error) { message(error.message); }
    finally { setBusy(false); }
  });

  save.addEventListener('click', async () => {
    if (busy || !snapshot || !dirty) return;
    const invalid = children().find(card => !card.querySelector('h2').textContent.trim() || !safeLink(card.dataset.url));
    if (!children().length || invalid) {
      if (invalid) showCard(invalid.dataset.id);
      message('В каталоге нужна хотя бы одна карточка. Проверьте название и ссылку каждой карточки.');
      return;
    }
    const token = get('pat').value.trim();
    if (!token || get('branch').value.trim() !== snapshot.branch) {
      message('Ветка должна совпадать с загруженной. Укажите токен для сохранения.');
      return;
    }
    const prompt = 'Сохранить изменения в ветке {0}?';
    if (!window.confirm((window.uliTranslate?.(prompt) ?? prompt).replace('{0}', snapshot.branch))) return;
    setBusy(true);
    message('Сохраняем каталог и иконки в GitHub…');
    try {
      const path = branchPath(snapshot.branch);
      const ref = await github(`/git/ref/heads/${path}`, token);
      if (ref.object.sha !== snapshot.sha) throw new Error('Ветка изменилась. Загрузите свежий каталог перед сохранением.');
      const grid = snapshot.grid.cloneNode(true);
      const entries = [];
      for (const card of grid.children) {
        const file = files.get(card.dataset.id);
        if (!file) continue;
        const { sha } = await github('/git/blobs', token, 'POST', { content: base64(new Uint8Array(await file.blob.arrayBuffer())), encoding: 'base64' });
        entries.push({ path: file.path, mode: '100644', type: 'blob', sha });
        card.querySelector('.card-icon').setAttribute('src', `/${file.path}`);
      }
      const source = snapshot.source.slice(0, snapshot.from) + `\n    ${grid.outerHTML}\n    ` + snapshot.source.slice(snapshot.end);
      const page = parsePage(source);
      entries.push({ path: 'home.html', mode: '100644', type: 'blob', content: source });
      const { sha: tree } = await github('/git/trees', token, 'POST', { base_tree: snapshot.tree, tree: entries });
      const { sha } = await github('/git/commits', token, 'POST', { message: 'Update home catalog', tree, parents: [snapshot.sha] });
      await github(`/git/refs/heads/${path}`, token, 'PATCH', { sha, force: false });
      const currentId = selected?.dataset.id;
      for (const id of files.keys()) removeIcon(id);
      snapshot = { ...page, branch: snapshot.branch, tree, sha };
      dirty = false;
      updatePicker(currentId);
      commitLink.href = `https://github.com/${repo}/commit/${sha}`;
      commitLink.hidden = false;
      message('Изменения сохранены одним коммитом.');
    } catch (error) { message(error.message); }
    finally { setBusy(false); }
  });
})();
