/* ============================================================
   LCG-генератор (linear congruential generator)
   ============================================================ */
function createRandom(seed) {
  let state = seed >>> 0;
  return function () {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296; // [0, 1)
  };
}

/* Универсальная функция случайного целого в [min, max] */
function randomInRange(randomFn, min, max) {
  if (min > max) [min, max] = [max, min];
  const lo = Math.ceil(min);
  const hi = Math.floor(max);
  const size = hi - lo + 1;
  return Math.floor(randomFn() * size) + lo;
}

/* ============================================================
   Основная логика
   ============================================================ */
const track        = document.getElementById('track');
const resultEl     = document.getElementById('result');
const numberWindow = document.getElementById('numberWindow');
const spinBtn      = document.getElementById('spinBtn');
const errorEl      = document.getElementById('error');

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let spinning = false;

function getTrueResult(min, max) {
  const now  = new Date();
  const unix = Math.floor(now.getTime() / 1000);
  const day  = now.getDate();

  const random = createRandom(unix);
  let v = 0;
  for (let i = 0; i < day; i++) v = random();

  return {
    value: randomInRange(() => v, min, max),
    unix, day
  };
}

/* ============================================================
   Анимация прокрутки чисел
   ============================================================ */
function animateSpin(min, max, durationMs, onFinish) {
  const start = performance.now();
  const lo = Math.ceil(Math.min(min, max));
  const hi = Math.floor(Math.max(min, max));
  const size = hi - lo + 1;

  let lastSwap = 0;
  let currentInterval = 40;

  function frame(now) {
    const elapsed = now - start;
    const progress = Math.min(elapsed / durationMs, 1);

    currentInterval = 30 + 260 * Math.pow(progress, 2.5);

    if (elapsed - lastSwap >= currentInterval) {
      lastSwap = elapsed;
      const n = lo + Math.floor(Math.random() * size);

      track.style.transition = 'none';
      track.style.transform = 'translateY(-6px)';
      resultEl.textContent = n;
      resultEl.style.opacity = '0.85';

      requestAnimationFrame(() => {
        track.style.transition = 'transform 60ms linear';
        track.style.transform = 'translateY(0)';
        resultEl.style.opacity = '1';
      });
    }

    if (progress < 1) {
      requestAnimationFrame(frame);
    } else {
      onFinish();
    }
  }

  requestAnimationFrame(frame);
}

/* ============================================================
   Запуск прокрутки
   ============================================================ */
function spin() {
  if (spinning) return;

  errorEl.textContent = '';

  const minInput = document.getElementById('min');
  const maxInput = document.getElementById('max');
  const min = Number(minInput.value);
  const max = Number(maxInput.value);

  if (!Number.isFinite(min) || !Number.isFinite(max) || minInput.value === '' || maxInput.value === '') {
    errorEl.textContent = 'Введите корректные числа';
    return;
  }

  const { value, unix, day } = getTrueResult(min, max);

  spinning = true;
  spinBtn.disabled = true;
  spinBtn.textContent = 'Крутится…';
  numberWindow.classList.remove('win');
  resultEl.classList.remove('pop');

  // Скрываем клавиатуру на мобильных
  if (document.activeElement && document.activeElement.blur) {
    document.activeElement.blur();
  }

  const duration = reduceMotion ? 200 : 1600 + Math.random() * 800;

  animateSpin(min, max, duration, () => {
    track.style.transition = 'transform 180ms ease-out';
    track.style.transform = 'translateY(-12px)';
    resultEl.textContent = value;

    setTimeout(() => {
      track.style.transform = 'translateY(0)';
      resultEl.classList.add('pop');
      numberWindow.classList.add('win');

      spinning = false;
      spinBtn.disabled = false;
      spinBtn.textContent = 'Крутить ещё';
    }, reduceMotion ? 0 : 180);

    document.getElementById('unixtime').textContent = unix;
    document.getElementById('day').textContent = day;
  });
}

/* ============================================================
   Обработчики
   ============================================================ */
spinBtn.addEventListener('click', spin);

// Enter в полях — запускает прокрутку
['min', 'max'].forEach(id => {
  document.getElementById(id).addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      spin();
    }
  });
  document.getElementById(id).addEventListener('change', () => {
    if (spinning) return;
    errorEl.textContent = '';
  });
});

// Защита от зума двойным тапом на iOS
let lastTouch = 0;
document.addEventListener('touchend', e => {
  const now = Date.now();
  if (now - lastTouch <= 300) e.preventDefault();
  lastTouch = now;
}, { passive: false });

// Первичное заполнение информации
(function init() {
  const now = new Date();
  document.getElementById('unixtime').textContent = Math.floor(now.getTime() / 1000);
  document.getElementById('day').textContent = now.getDate();
})();

// Автозапуск при загрузке
window.addEventListener('load', () => {
  setTimeout(spin, 300);
});
