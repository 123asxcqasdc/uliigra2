const DATABASE_URL = "https://sstore-a5e9a-default-rtdb.firebaseio.com";
    const grid = document.getElementById('galleryGrid');
    const countEl = document.getElementById('galleryCount');
    const searchEl = document.getElementById('gallerySearch');

    let snails = [];
    let currentList = [];

    async function loadGallery() {
        try {
            const resp = await fetch(`${DATABASE_URL}/images.json`);
            if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
            const data = await resp.json();

            const items = [];
            if (data) {
                for (const format in data) {
                    const group = data[format];
                    if (typeof group === 'object' && group !== null) {
                        for (const key in group) {
                            const it = group[key];
                            if (it?.url) {
                                items.push({ url: it.url, title: it.title || '', source: it.source || '' });
                            }
                        }
                    }
                }
            }
            snails = items;
            renderAll();
        } catch (e) {
            countEl.textContent = 'не удалось загрузить улиток';
            grid.innerHTML = '<div class="gallery-empty">улитки пока в ракушках... </div>';
            console.error(e);
        }
    }

    async function copySnailUrl(url, btn) {
        try {
            await navigator.clipboard.writeText(url);
            btn.textContent = 'Скопировано';
        } catch {
            btn.textContent = 'Не удалось скопировать';
        }
        clearTimeout(btn.copyTimer);
        btn.copyTimer = setTimeout(() => { btn.textContent = 'Копировать ссылку'; }, 1500);
    }

    function makeCard(snail) {
        const card = document.createElement('div');
        card.className = 'gallery-card';

        const imgWrap = document.createElement('button');
        imgWrap.type = 'button';
        imgWrap.className = 'gallery-img';

        const img = document.createElement('img');
        img.loading = 'lazy';
        img.src = snail.url;
        img.alt = snail.title || 'улитка';
        imgWrap.appendChild(img);

        const copyBtn = document.createElement('button');
        copyBtn.className = 'gallery-copy';
        copyBtn.title = 'копировать ссылку на картинку';
        copyBtn.textContent = 'Копировать ссылку';
        copyBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            copySnailUrl(snail.url, copyBtn);
        });

        const caption = document.createElement('div');
        caption.className = 'gallery-caption';
        caption.textContent = snail.title || 'улитка';

        imgWrap.addEventListener('click', () => {
            openLightbox(currentList.indexOf(snail));
        });

        card.append(imgWrap, caption, copyBtn);
        return card;
    }

    function renderAll() {
        const q = searchEl.value.trim().toLowerCase();
        currentList = q
            ? snails.filter(s => `${s.title} ${s.source}`.toLowerCase().includes(q))
            : snails;

        countEl.textContent = `Найдено: ${currentList.length}`;
        grid.replaceChildren();
        if (currentList.length === 0) {
            grid.innerHTML = '<div class="gallery-empty">таких улиток не нашли </div>';
            return;
        }

        const frag = document.createDocumentFragment();
        currentList.forEach(s => frag.appendChild(makeCard(s)));
        grid.appendChild(frag);
    }

    const lightbox = document.getElementById('lightbox');
    const lightboxImg = document.getElementById('lightboxImg');
    const lightboxCaption = document.getElementById('lightboxCaption');
    const lightboxImgWrap = document.getElementById('lightboxImgWrap');
    let lightIndex = -1;

    function openLightbox(i) {
        if (i < 0 || i >= currentList.length) return;
        lightIndex = i;
        const snail = currentList[lightIndex];
        lightboxImg.src = snail.url;
        lightboxImg.alt = snail.title || 'улитка';
        lightboxCaption.textContent = snail.title || 'улитка';
        if (!lightbox.open) lightbox.showModal();
    }

    function closeLightbox() {
        if (lightbox.open) lightbox.close();
        lightboxImg.removeAttribute('src');
        lightIndex = -1;
    }

    function navLightbox(dir) {
        if (currentList.length === 0) return;
        lightIndex = (lightIndex + dir + currentList.length) % currentList.length;
        const snail = currentList[lightIndex];
        lightboxImg.src = snail.url;
        lightboxImg.alt = snail.title || 'улитка';
        lightboxCaption.textContent = snail.title || 'улитка';
    }

    document.getElementById('lightboxClose').addEventListener('click', closeLightbox);
    document.getElementById('lightboxPrev').addEventListener('click', (e) => {
        e.stopPropagation();
        navLightbox(-1);
    });
    document.getElementById('lightboxNext').addEventListener('click', (e) => {
        e.stopPropagation();
        navLightbox(1);
    });

    lightbox.addEventListener('close', () => { lightboxImg.removeAttribute('src'); lightIndex = -1; });

    document.addEventListener('keydown', (e) => {
        if (!lightbox.open) return;
        if (e.key === 'Escape') closeLightbox();
        if (e.key === 'ArrowLeft') navLightbox(-1);
        if (e.key === 'ArrowRight') navLightbox(1);
    });

    let touchX = null;
    lightbox.addEventListener('touchstart', (e) => {
        touchX = e.touches[0].clientX;
    });
    lightbox.addEventListener('touchend', (e) => {
        if (touchX === null) return;
        const dx = e.changedTouches[0].clientX - touchX;
        touchX = null;
        if (Math.abs(dx) > 50) {
            navLightbox(dx < 0 ? 1 : -1);
        }
    });

    searchEl.addEventListener('input', renderAll);
    loadGallery();
