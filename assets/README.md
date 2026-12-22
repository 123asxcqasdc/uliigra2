# Локальные зависимости

Библиотеки взяты из npm-пакетов указанных в путях версий. У страниц сайта сохранены версии Firebase, Lottie, QRCode Generator, Highlight.js и SQL.js, включая бинарник WebAssembly. Пакет для Highlight.js — `@highlightjs/cdn-assets`. Локализация SDK не заменяет облачные сервисы Firebase и другие внешние API.

Для макета из архива, который пока не подключён к сайту:

- `tailwindcss/3.4.17/uli.css` — CSS, собранный Tailwind 3.4.17 по классам из `Uli/index.html` с `fontFamily.sans: ['Noto Sans', 'sans-serif']`. При подключении макета этим файлом можно заменить скрипт Tailwind CDN и блок `tailwind.config`. Если набор классов изменится, CSS нужно пересобрать.
- `sortablejs/1.15.2/Sortable.min.js` — локальная версия SortableJS.
- `noto-sans/5.2.10/{400,600,700}.css` — стили шрифта из `@fontsource/noto-sans` с локальными WOFF2/WOFF-файлами. Подключаются вместо Google Fonts.
