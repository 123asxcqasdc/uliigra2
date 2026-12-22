const FALLBACK = [
        "Не спеши. Весь мир и так у тебя на спине.",
        "Тише ползёшь — дальше будешь.",
        "Улитка устроилась курьером. Через неделю её повысили до «пешехода с опытом».",
        "Улитка установила VPN. Теперь ползёт анонимно."
    ];

    let phrases = [];
    let current = -1;
    let history = [];
    let loaded = false;

    const jokeText = document.getElementById('jokeText');
    const jokeCard = document.getElementById('jokeCard');
    const counterEl = document.getElementById('counter');
    const prevBtn = document.getElementById('prevBtn');
    const allListEl = document.getElementById('allList');
    const allBtn = document.getElementById('allBtn');

    async function loadPhrases() {
        try {
            const res = await fetch('../phra.txt', { cache: 'no-cache' });
            if (!res.ok) throw new Error('HTTP ' + res.status);
            const text = await res.text();
            const parts = text.split(/\n\s*\n/).map(p => p.replace(/[\p{Extended_Pictographic}\uFE0F\u200D\u20E3]/gu, "").trim()).filter(Boolean);
            if (parts.length) {
                phrases = parts;
                return;
            }
            throw new Error('пустой файл');
        } catch (e) {
            console.error('Не загрузились приколы:', e);
            phrases = FALLBACK;
        }
    }

    function render(index, animate) {
        current = index;
        if (animate) {
            jokeCard.classList.remove('anim');
            void jokeCard.offsetWidth;
            jokeCard.classList.add('anim');
        }
        jokeText.textContent = phrases[index];
        counterEl.textContent = 'прикол ' + (index + 1) + ' из ' + phrases.length;
        prevBtn.disabled = history.length === 0;
    }

    function randomIndex(exclude) {
        if (phrases.length === 1) return 0;
        let i;
        do { i = Math.floor(Math.random() * phrases.length); } while (i === exclude);
        return i;
    }

    function nextJoke() {
        if (!loaded) return;
        if (current !== -1) history.push(current);
        render(randomIndex(current), true);
    }

    function prevJoke() {
        if (!history.length) return;
        render(history.pop(), true);
    }

    function copyJoke(btn) {
        if (current === -1) return;
        navigator.clipboard.writeText(phrases[current]).catch(() => {
            const ta = document.createElement('textarea');
            ta.value = phrases[current];
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            ta.remove();
        });
        const old = btn.textContent;
        btn.textContent = 'скопировано!';
        setTimeout(() => { btn.textContent = old; }, 1500);
    }

    function toggleAll() {
        if (!loaded) return;
        const show = !allListEl.classList.contains('show');
        if (show && !allListEl.dataset.built) {
            allListEl.innerHTML = phrases.map((p, i) =>
                '<div class="row"><span class="num">' + (i + 1) + '.</span><span>' +
                p.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])) +
                '</span></div>'
            ).join('');
            allListEl.dataset.built = '1';
        }
        allListEl.classList.toggle('show', show);
        allBtn.textContent = show ? 'скрыть список' : 'показать все';
    }

    document.addEventListener('keydown', e => {
        if (!loaded || e.target.closest('button, a, input, textarea')) return;
        if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); nextJoke(); }
        else if (e.key === 'ArrowLeft') { e.preventDefault(); prevJoke(); }
    });

    (async function init() {
        await loadPhrases();
        // ежедневный «прикол дня»: индекс зависит от даты
        const now = new Date();
        const dayNumber = Math.floor(now.getTime() / 86400000);
        const start = ((dayNumber % phrases.length) + phrases.length) % phrases.length;
        render(start, false);
        loaded = true;
    })();
