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
        nicksEl.replaceChildren(...list.map(nick => {
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = nick;
            button.addEventListener('click', () => copyNick(nick, button));
            return button;
        }));
    }

    async function copyNick(nick, button) {
        const status = document.getElementById('nick-status');
        try {
            await navigator.clipboard.writeText(nick);
            status.textContent = `Скопировано: ${nick}`;
            button?.classList.add('done');
            setTimeout(() => button?.classList.remove('done'), 900);
        } catch {
            status.textContent = 'Не удалось скопировать ник.';
        }
    }

    function copyBest() {
        if (lastNicks.length) copyNick(lastNicks[Math.floor(Math.random() * lastNicks.length)]);
    }

    function setStyle(s) {
        style = s;
        document.querySelectorAll('.style-btn').forEach(b => {
            const selected = b.dataset.style === s;
            b.classList.toggle('active', selected);
            b.setAttribute('aria-pressed', String(selected));
        });
        generate();
    }

    withNumber.addEventListener('change', generate);

    generate();
