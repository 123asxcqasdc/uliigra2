(function() {
        // цвета
        const colorInputs = {
            1: document.getElementById('color1'),
            2: document.getElementById('color2'),
            3: document.getElementById('color3'),
            4: document.getElementById('color4')
        };

        const previewDivs = {
            1: document.getElementById('preview1'),
            2: document.getElementById('preview2'),
            3: document.getElementById('preview3'),
            4: document.getElementById('preview4')
        };

        const hexSpans = {
            1: document.getElementById('hex1'),
            2: document.getElementById('hex2'),
            3: document.getElementById('hex3'),
            4: document.getElementById('hex4')
        };

        // SVG элементы (пути)
        const svgContainer = document.getElementById('liveSvg');

        // базовые пути без цветов
        const pathsData = [
            'M9 15.561c0-4 2-8 0-10s-3 2-2 2c1.414 0 2 2 1 5s1 3.999 1 3zm-3.875 0c0-4 2-8 0-10s-3 2-2 2c1.414 0 2 2 1 5s1 3.999 1 3z',
            'M36 34.936c0 1-1 1-2 1H11c-5 0-7.272-3.09-8-6c-1-4 2-11 0-12s-3-1-3-3s4.47-5.265 7-4c4 2 2.767 6.932 2 10c-.88 3.522 1.115 3.594 5 5c4.94 1.787 12.32 4.44 14 5c3 1 8 3 8 4z',
            'M10.925 24.935c2.887 1 3.849 9 13.472 9c6.377 0 8.66-5.479 8.66-11c0-5.523-5.17-10-11.547-10c-6.377.001-11.498 11.684-10.585 12z',
            'M24.914 33.938c1.708 0 3.389-.48 4.892-1.418c2.185-1.361 3.729-3.527 4.348-6.098c1.53-6.363-2.206-12.834-8.329-14.425c-7.393-1.923-14.919 2.768-16.768 10.455c-.258 1.072.369 2.158 1.399 2.426c1.027.271 2.076-.383 2.335-1.455c1.334-5.546 6.761-8.93 12.1-7.544c4.063 1.056 6.544 5.351 5.528 9.574c-.369 1.533-1.29 2.826-2.594 3.639a5.473 5.473 0 0 1-4.311.666a4.151 4.151 0 0 1-2.564-1.973a4.454 4.454 0 0 1-.469-3.281a3.037 3.037 0 0 1 1.344-1.887c.676-.421 1.527-.707 2.234-.345c1.298.665 1.298 2.665.336 3.665c-.752.781 1.604 1.065 2.887 0c1.15-.955 1.645-2.492 1.068-4.199c-.581-1.724-1.805-2.942-3.358-3.347a6.53 6.53 0 0 0-5.148.797c-1.557.971-2.657 2.515-3.098 4.347a8.559 8.559 0 0 0 .903 6.307c1.103 1.91 2.853 3.258 4.931 3.797a9.38 9.38 0 0 0 2.334.299z'
        ];

        function updateSVG() {
            const colors = {
                1: colorInputs[1].value,
                2: colorInputs[2].value,
                3: colorInputs[3].value,
                4: colorInputs[4].value
            };

            // обновляем превью цветов и hex
            for (let i = 1; i <= 4; i++) {
                if (previewDivs[i]) previewDivs[i].style.backgroundColor = colors[i];
                if (hexSpans[i]) hexSpans[i].textContent = colors[i];
            }

            // генерируем пути в SVG
            let svgContent = '';
            for (let i = 0; i < pathsData.length; i++) {
                const colorKey = (i + 1);
                svgContent += `<path fill="${colors[colorKey]}" d="${pathsData[i]}"></path>`;
            }

            svgContainer.innerHTML = svgContent;
        }

        // функция полного SVG для скачивания
        function getFullSVGString() {
            const colors = {
                1: colorInputs[1].value,
                2: colorInputs[2].value,
                3: colorInputs[3].value,
                4: colorInputs[4].value
            };

            let paths = '';
            for (let i = 0; i < pathsData.length; i++) {
                const colorKey = (i + 1);
                paths += `<path fill="${colors[colorKey]}" d="${pathsData[i]}"></path>\n    `;
            }

            return `<?xml version="1.0" encoding="utf-8"?>
<svg width="800px" height="800px" viewBox="0 0 36 36" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" aria-hidden="true" role="img" class="iconify iconify--twemoji" preserveAspectRatio="xMidYMid meet">
    ${paths}
</svg>`;
        }

        // скачивание
        function downloadSVG() {
            const svgString = getFullSVGString();
            const blob = new Blob([svgString], { type: 'image/svg+xml' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'ulitka_generator.svg';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);

            // маленькое уведомление
            showToast(' SVG скачан!');
        }

        function showToast(msg) {
            const existing = document.querySelector('.toast-msg');
            if (existing) existing.remove();
            const toast = document.createElement('div');
            toast.className = 'toast-msg';
            toast.textContent = msg;
            document.body.appendChild(toast);
            setTimeout(() => toast.remove(), 2000);
        }

        // случайный цвет
        function randomColor() {
            return '#' + Math.floor(Math.random() * 16777215).toString(16).padStart(6, '0');
        }

        function randomizeColors() {
            for (let i = 1; i <= 4; i++) {
                const newColor = randomColor();
                colorInputs[i].value = newColor;
            }
            updateSVG();
            showToast(' новые цвета улитки!');
        }

        // подписка на события
        for (let i = 1; i <= 4; i++) {
            colorInputs[i].addEventListener('input', updateSVG);
        }

        document.getElementById('randomizeBtn').addEventListener('click', randomizeColors);
        document.getElementById('downloadBtn').addEventListener('click', downloadSVG);

        // начальная отрисовка
        updateSVG();
    })();
