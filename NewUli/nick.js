/* ---------------- Словари ---------------- */

    // прилагательные парами: мужской / женский род
    const ADJ = [
        ['Сонный', 'Сонная'], ['Мокрый', 'Мокрая'], ['Радужный', 'Радужная'],
        ['Тихий', 'Тихая'], ['Уютный', 'Уютная'], ['Мягкий', 'Мягкая'],
        ['Зелёный', 'Зелёная'], ['Лунный', 'Лунная'], ['Цветочный', 'Цветочная'],
        ['Травяной', 'Травяная'], ['Дождевой', 'Дождевая'], ['Спокойный', 'Спокойная'],
        ['Маленький', 'Маленькая'], ['Тёплый', 'Тёплая'], ['Добрый', 'Добрая'],
        ['Хитрый', 'Хитрая'], ['Весёлый', 'Весёлая'], ['Ночной', 'Ночная'],
        ['Задумчивый', 'Задумчивая'], ['Солнечный', 'Солнечная'], ['Слизистый', 'Слизистая'],
        ['Панцирный', 'Панцирная'], ['Медленный', 'Медленная'], ['Бархатный', 'Бархатная']
    ];

    // существительные с родом: m / f
    const REAL_F = ['Улитка', 'Улиточка', 'Ракушка', 'Ракушечка', 'Малышка'];
    const REAL_M = ['Улитос', 'Слизень', 'Моллюск', 'Слизняк', 'Панцирь', 'Улитыч', 'Ракович'];

    const EPIC_TITLES = [
        'Король Улиток', 'Повелитель Ракушек', 'Император Панциря', 'Хранитель Слизи',
        'Легенда Огорода', 'Мастер Моллюсков', 'Владыка Дождя', 'Принц Тихоходов',
        'Улитос Великий', 'Страж Листа', 'Лорд Тихой Тропы', 'Гений Ползучести'
    ];


    const MEME_PART = ['Улит', 'Слизень', 'Улитка', 'Раковина', 'Моллюск', 'Пузя'];
    const MEME_TAIL = ['_228', '_2007', '_ХХL', 'Босс', 'Про', '_TV', '228', '_Официальный', 'Xx', '_YT', '_HD', '_Жив'];

    /* ---------------- Логика ---------------- */

    let style = 'cute';
    let lastNicks = [];

    const nicksEl = document.getElementById('nicks');
    const withNumber = document.getElementById('withNumber');

    const rnd = arr => arr[Math.floor(Math.random() * arr.length)];
    const num = () => Math.floor(Math.random() * 900) + 10;

    function makeCute() {
        const [m, f] = rnd(ADJ);
        const useF = Math.random() < 0.5;
        const noun = useF ? rnd(REAL_F) : rnd(REAL_M);
        let name = (useF ? f : m) + ' ' + noun;
        return name;
    }

    function makeEpic() {
        if (Math.random() < 0.5) {
            return rnd(EPIC_TITLES);
        }
        const [m, f] = rnd(ADJ);
        const useF = Math.random() < 0.5;
        const noun = useF ? rnd(REAL_F) : rnd(REAL_M);
        return (useF ? f : m) + ' ' + noun + (useF ? ' Великая' : ' Великий');
    }

    function makeMeme() {
        let base = rnd(MEME_PART);
        if (Math.random() < 0.5) base += rnd(MEME_TAIL);
        if (Math.random() < 0.4) base = 'Xx_' + base + '_xX';
        return base;
    }

    function withNumberSuffix(name) {
        if (!withNumber.checked) return name;
        if (/\d/.test(name)) return name;
        return name + ' ' + num();
    }


    function makeOne() {
        let name;
        if (style === 'cute') name = makeCute();
        else if (style === 'epic') name = makeEpic();
        else name = makeMeme();

        if (style !== 'meme') {
            name = withNumberSuffix(name);
        }
        return name;
    }

    function generate() {
        const seen = new Set();
        const list = [];
        let guard = 0;
        while (list.length < 8 && guard++ < 300) {
            const n = makeOne();
            if (!seen.has(n)) {
                seen.add(n);
                list.push(n);
            }
        }
        lastNicks = list;
        render(list);
    }

    function render(list) {
        nicksEl.innerHTML = list.map(n =>
            '<button type="button" class="nick" onclick="copyNick(this)">' +
                '<span>' + escapeHtml(n) + '</span>' +
                '<span class="copied">скопировано!</span>' +
            '</button>'
        ).join('');
    }

    function escapeHtml(s) {
        return s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    }

    function copyNick(el) {
        const text = el.querySelector('span').textContent;
        writeClipboard(text);
        el.classList.add('done');
        setTimeout(() => el.classList.remove('done'), 900);
    }

    function copyBest(btn) {
        if (!lastNicks.length) return;
        const best = lastNicks[Math.floor(Math.random() * lastNicks.length)];
        writeClipboard(best);
        const old = btn.textContent;
        btn.textContent = 'скопировано: ' + best;
        setTimeout(() => { btn.textContent = old; }, 1600);
    }

    function writeClipboard(text) {
        if (navigator.clipboard) {
            navigator.clipboard.writeText(text).catch(() => fallbackCopy(text));
        } else {
            fallbackCopy(text);
        }
    }

    function fallbackCopy(text) {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); } catch (e) {}
        ta.remove();
    }

    function setStyle(s) {
        style = s;
        document.querySelectorAll('.style-btn').forEach(b =>
            b.classList.toggle('active', b.dataset.style === s));
        generate();
    }

    withNumber.addEventListener('change', generate);

    generate();
