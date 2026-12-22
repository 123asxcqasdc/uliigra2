const race = document.getElementById('race');
const status = document.getElementById('redirect-status');
const racers = [...race.querySelectorAll('img')];
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const startPositions = [0.12, 0.27, 0.07];
const positions = [...startPositions];
const stages = [.27, .48, .69, .94];
let round = 0;
let raceTimer;

function renderRace() {
  racers.forEach((snail, i) => {
    const travel = Math.max(0, snail.parentElement.clientWidth - snail.offsetWidth);
    snail.parentElement.style.setProperty("--slime-length", `${positions[i] * travel + snail.offsetWidth * .3}px`);
    snail.style.transform = `translateX(${positions[i] * travel}px)`;
  });
}

function runRace() {
  if (reducedMotion.matches) return;
  if (round === stages.length) {
    positions.splice(0, positions.length, ...startPositions);
    renderRace();
    round = 0;
    raceTimer = setTimeout(runRace, 740);
    return;
  }
  const leader = positions.indexOf(Math.max(...positions));
  const challenger = (leader + 1 + Math.floor(Math.random() * 2)) % racers.length;
  const base = stages[round];
  positions.forEach((_, i) => {
    positions[i] = i === challenger ? base : base - (.05 + Math.random() * .09);
  });
  renderRace();
  round++;
  raceTimer = setTimeout(runRace, 740);
}

renderRace();
window.addEventListener('resize', renderRace);
if (!reducedMotion.matches) raceTimer = setTimeout(runRace, 30);
reducedMotion.addEventListener('change', () => {
  clearTimeout(raceTimer);
  if (!race.hidden && !reducedMotion.matches) runRace();
});
window.addEventListener('pagehide', () => clearTimeout(raceTimer));

async function redirect() {
  const code = location.search.slice(1);
  if (!code || /[.#$\[\]/]/.test(code) || new TextEncoder().encode(code).length > 768) throw new Error('Не указан корректный код ссылки.');
  if (typeof firebase === 'undefined') throw new Error('Не удалось подключиться. Попробуйте ещё раз.');
  firebase.initializeApp({
        apiKey: "AIzaSyDTx2Y9ctiWp26YeMmAHAxDZd_gVI_ZMdw",
        authDomain: "kcalls.firebaseapp.com",
        databaseURL: "https://kcalls-default-rtdb.firebaseio.com",
        projectId: "kcalls",
        storageBucket: "kcalls.firebasestorage.app",
        messagingSenderId: "990117089104",
        appId: "1:990117089104:web:278a42c037e975ebb76655",
        measurementId: "G-TK6GVEX9G5"
    });
  const ref = firebase.database().ref('links').child(code);
  let timer;
  const minimum = new Promise(resolve => setTimeout(resolve, reducedMotion.matches ? 0 : 1600));
  let record;
  try {
    record = (await Promise.race([
      ref.once('value'),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Сервис не ответил. Попробуйте ещё раз.')), 12000); })
    ])).val();
  } finally {
    clearTimeout(timer);
  }
  if (!record || typeof record.url !== 'string' || !record.url.trim()) throw new Error('Короткая ссылка не найдена.');
  const url = new URL(record.url, location.origin);
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Адрес ссылки не поддерживается.');
  const count = ref.update({ clicks: firebase.database.ServerValue.increment(1), lastAccessed: firebase.database.ServerValue.TIMESTAMP }).catch(() => {});
  await Promise.all([minimum, Promise.race([count, new Promise(resolve => setTimeout(resolve, 500))])]);
  location.replace(url.href);
}

redirect().catch(error => {
  clearTimeout(raceTimer);
  race.hidden = true;
  status.textContent = error.message || 'Не удалось открыть ссылку.';
});
