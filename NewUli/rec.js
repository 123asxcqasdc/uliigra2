// ---------- FIREBASE ----------
    const firebaseConfig = {
        apiKey: "AIzaSyDTx2Y9ctiWp26YeMmAHAxDZd_gVI_ZMdw",
        authDomain: "kcalls.firebaseapp.com",
        databaseURL: "https://kcalls-default-rtdb.firebaseio.com",
        projectId: "kcalls",
        storageBucket: "kcalls.firebasestorage.app",
        messagingSenderId: "990117089104",
        appId: "1:990117089104:web:278a42c037e975ebb76655",
        measurementId: "G-TK6GVEX9G5"
    };
    firebase.initializeApp(firebaseConfig);
    const database = firebase.database();

    // Глобальные переменные
    let currentRecords = [];
    let lastDataHash = '';
    let autoInterval = null;
    let refreshSec = 10;            // секунды
    let autoEnabled = true;
    let fullscreen = false;
    let updateTimeout = null;

    // DOM элементы
    const container = document.getElementById('recordsContainer');
    const timerSpan = document.getElementById('timerValue');
    const fsTimerSpan = document.getElementById('fsTimerSpan');
    const currentTimerSpan = document.getElementById('currentTimerValue');
    const lastUpdateSpan = document.getElementById('lastUpdateTime');
    const autoToggle = document.getElementById('autoRefreshToggle');
    const statusLed = document.getElementById('statusLed');
    const statusTextSpan = document.getElementById('statusText');
    const totalPlayersSpan = document.getElementById('totalPlayers');
    const totalRecordsSpan = document.getElementById('totalRecords');
    const topScoreSpan = document.getElementById('topScore');
    const avgScoreSpan = document.getElementById('avgScore');
    const toast = document.getElementById('updateToast');
    const toastText = document.getElementById('toastText');

    // helpers
    function showToast(message, changes = 0) {
        toastText.innerHTML = changes ? ` обновлено ${changes} записей` : message;
        toast.classList.add('show');
        if (updateTimeout) clearTimeout(updateTimeout);
        updateTimeout = setTimeout(() => {
            toast.classList.remove('show');
        }, 2200);
    }

    function getDataHash(data) {
        if (!data) return 'empty';
        return btoa(encodeURIComponent(JSON.stringify(data)));
    }

    // парсим строку с разделителем "!"
    function parseRecordsFromRaw(rawData) {
        if (!rawData) return [];
        const parts = rawData.split('!').filter(p => p.trim() !== '');
        const items = [];
        for (let p of parts) {
            try {
                const obj = JSON.parse(p.trim());
                if (obj && typeof obj === 'object') items.push(obj);
            } catch(e) { console.warn("json fail", p); }
        }
        return items;
    }

    // вычисление изменений и обновление UI с анимацией
    function updateUIWithAnimation(newRecords) {
        if (!newRecords.length) {
            currentRecords = [];
            container.innerHTML = '<div style="text-align:center; padding:2rem;"> пока нет рекордов, стань первым </div>';
            updateStatistics([]);
            return;
        }
        // сортировка по value (число)
        const sorted = [...newRecords].sort((a,b) => (parseInt(b.value||0) - parseInt(a.value||0)));

        // сравниваем с текущими записями для анимации
        const oldMap = new Map();
        currentRecords.forEach(r => { oldMap.set(r.player, parseInt(r.value||0)); });

        let html = '<ul class="records-list">';
        const changedPlayers = new Set();
        // определим, у кого изменился счёт или позиция
        for (let i=0; i<sorted.length; i++) {
            const rec = sorted[i];
            const oldScore = oldMap.get(rec.player);
            const newScore = parseInt(rec.value||0);
            if (oldScore !== undefined && oldScore !== newScore) changedPlayers.add(rec.player);
            else if (oldScore === undefined) changedPlayers.add(rec.player); // новый игрок
        }
        // также проверим изменения ранга (если старый игрок сменил место)
        const oldOrder = currentRecords.map(r=>r.player);
        for(let i=0;i<sorted.length && i<oldOrder.length;i++) {
            if(sorted[i].player !== oldOrder[i]) changedPlayers.add(sorted[i].player);
        }

        for (let idx=0; idx<sorted.length; idx++) {
            const rec = sorted[idx];
            const rank = idx+1;
            const name = rec.player || "Аноним";
            const scoreVal = parseInt(rec.value||0);
            const formatted = scoreVal.toLocaleString(document.documentElement.lang || 'ru');
            let rankClass = '';
            if (rank===1) rankClass='top-1';
            else if (rank===2) rankClass='top-2';
            else if (rank===3) rankClass='top-3';
            const isUpdated = changedPlayers.has(rec.player);
            html += `<li class="record-item ${rankClass} ${isUpdated ? 'updated' : ''}">
                        <div class="record-rank">${rank}</div>
                        <div class="player-name">${escapeHtml(name)}</div>
                        <div class="record-score ${isUpdated ? 'changed' : ''}">${formatted}</div>
                     </li>`;
        }
        html += '</ul>';
        container.innerHTML = html;
        currentRecords = sorted;
        updateStatistics(sorted);
        if (changedPlayers.size > 0) showToast('', changedPlayers.size);
        else showToast(' данные не изменились', 0);
    }

    function updateStatistics(records) {
        if (!records.length) {
            totalPlayersSpan.innerText = '0'; totalRecordsSpan.innerText = '0';
            topScoreSpan.innerText = '0'; avgScoreSpan.innerText = '0';
            return;
        }
        const unique = new Set(records.map(r=>r.player));
        totalPlayersSpan.innerText = unique.size;
        totalRecordsSpan.innerText = records.length;
        const maxScore = Math.max(...records.map(r=>parseInt(r.value||0)));
        topScoreSpan.innerText = maxScore.toLocaleString();
        const sum = records.reduce((s,r)=>s+parseInt(r.value||0),0);
        avgScoreSpan.innerText = Math.round(sum/records.length).toLocaleString();
    }

    function escapeHtml(str) {
        if(!str) return '';
        return str.replace(/[&<>]/g, function(m) {
            if (m === '&') return '&amp;';
            if (m === '<') return '&lt;';
            if (m === '>') return '&gt;';
            return m;
        });
    }

    // загрузка из firebase (с умным сравнением)
    function loadRecordsAndUpdate() {
        database.ref('records').once('value').then(snap => {
            const raw = snap.val();
            const newHash = getDataHash(raw);
            if (newHash === lastDataHash && lastDataHash !== '') {
                // без изменений, просто обновим время
                const now = new Date().toLocaleTimeString(document.documentElement.lang || 'ru');
                lastUpdateSpan.innerText = now;
                return;
            }
            const recordsList = parseRecordsFromRaw(raw);
            updateUIWithAnimation(recordsList);
            lastDataHash = newHash;
            const now = new Date().toLocaleTimeString(document.documentElement.lang || 'ru');
            lastUpdateSpan.innerText = now;
        }).catch(err => {
            console.error(err);
            container.innerHTML = '<div style="padding:2rem;text-align:center;"> ошибка загрузки ракушек </div>';
        });
    }

    // автоперезапуск интервала
    function restartAutoRefresh() {
        if (autoInterval) clearInterval(autoInterval);
        if (autoEnabled) {
            autoInterval = setInterval(() => {
                loadRecordsAndUpdate();
            }, refreshSec * 1000);
        }
    }

    function setRefreshInterval(sec) {
        if (sec < 5) sec = 5;
        if (sec > 60) sec = 60;
        refreshSec = sec;
        localStorage.setItem('newuli_records_interval', refreshSec);
        timerSpan.innerText = refreshSec;
        if (fsTimerSpan) fsTimerSpan.innerText = refreshSec;
        if (currentTimerSpan) currentTimerSpan.innerText = refreshSec;
        restartAutoRefresh();
    }

    function toggleAutoMode(enable) {
        autoEnabled = enable;
        localStorage.setItem('newuli_records_auto', autoEnabled);
        autoToggle.checked = autoEnabled;
        if (autoEnabled) {
            statusLed.classList.remove('paused');
            statusTextSpan.innerText = 'активно';
            restartAutoRefresh();
        } else {
            if (autoInterval) clearInterval(autoInterval);
            statusLed.classList.add('paused');
            statusTextSpan.innerText = 'пауза';
        }
        const fsAutoBtn = document.getElementById('fsAutoToggle');
        if (fsAutoBtn) fsAutoBtn.innerHTML = autoEnabled ? ' авто: вкл' : ' авто: выкл';
    }

    function toggleFullscreenMode() {
        fullscreen = !fullscreen;
        if (fullscreen) document.body.classList.add('fullscreen-mode');
        else document.body.classList.remove('fullscreen-mode');
        localStorage.setItem('newuli_records_fullscreen', fullscreen);
        const fsBtn = document.getElementById('fsToggleBtn');
        if (fsBtn) fsBtn.innerHTML = fullscreen ? ' обычный режим' : '⬜ полный экран';
        const enterBtn = document.getElementById('enterFullscreenBtn');
        if (enterBtn) enterBtn.innerHTML = fullscreen ? '⬜ обычный вид' : ' полный экран';
    }

    function resetSettings() {
        if (confirm(window.uliTranslate?.(' вернуть настройки улитки по умолчанию?') ?? ' вернуть настройки улитки по умолчанию?')) {
            refreshSec = 10;
            autoEnabled = true;
            fullscreen = false;
            localStorage.removeItem('newuli_records_interval');
            localStorage.removeItem('newuli_records_auto');
            localStorage.removeItem('newuli_records_fullscreen');
            setRefreshInterval(10);
            toggleAutoMode(true);
            if (document.body.classList.contains('fullscreen-mode')) document.body.classList.remove('fullscreen-mode');
            fullscreen = false;
            const fsBtn = document.getElementById('fsToggleBtn');
            if (fsBtn) fsBtn.innerHTML = ' обычный режим';
            const enterBtn = document.getElementById('enterFullscreenBtn');
            if (enterBtn) enterBtn.innerHTML = ' полный экран';
        }
    }

    // слушатель реального времени firebase (только если данные реально поменялись)
    database.ref('records').on('value', (snap) => {
        const raw = snap.val();
        const newHash = getDataHash(raw);
        if (newHash !== lastDataHash || lastDataHash === '') {
            const recordsList = parseRecordsFromRaw(raw);
            updateUIWithAnimation(recordsList);
            lastDataHash = newHash;
            const now = new Date().toLocaleTimeString(document.documentElement.lang || 'ru');
            lastUpdateSpan.innerText = now;
        } else {
            const now = new Date().toLocaleTimeString(document.documentElement.lang || 'ru');
            lastUpdateSpan.innerText = now;
        }
    });

    // ИНИЦИАЛИЗАЦИЯ
    (function init() {
        const savedInterval = localStorage.getItem('newuli_records_interval');
        if (savedInterval) refreshSec = parseInt(savedInterval);
        const savedAuto = localStorage.getItem('newuli_records_auto');
        if (savedAuto !== null) autoEnabled = savedAuto === 'true';
        const savedFs = localStorage.getItem('newuli_records_fullscreen');
        if (savedFs === 'true') fullscreen = true;

        timerSpan.innerText = refreshSec;
        if (fsTimerSpan) fsTimerSpan.innerText = refreshSec;
        if (currentTimerSpan) currentTimerSpan.innerText = refreshSec;
        autoToggle.checked = autoEnabled;
        if (fullscreen) document.body.classList.add('fullscreen-mode');
        toggleAutoMode(autoEnabled);
        setRefreshInterval(refreshSec);
        loadRecordsAndUpdate();

        // обработчики кнопок
        document.getElementById('timerMinus5').onclick = () => setRefreshInterval(refreshSec-5);
        document.getElementById('timerMinus1').onclick = () => setRefreshInterval(refreshSec-1);
        document.getElementById('timerPlus1').onclick = () => setRefreshInterval(refreshSec+1);
        document.getElementById('timerPlus5').onclick = () => setRefreshInterval(refreshSec+5);
        autoToggle.addEventListener('change', (e) => toggleAutoMode(e.target.checked));
        document.getElementById('refreshBtn').onclick = () => loadRecordsAndUpdate();
        document.getElementById('resetSettingsBtn').onclick = resetSettings;
        document.getElementById('enterFullscreenBtn').onclick = toggleFullscreenMode;
        const fsToggle = document.getElementById('fsToggleBtn');
        if (fsToggle) fsToggle.onclick = toggleFullscreenMode;
        const fsRefresh = document.getElementById('fsRefreshBtn');
        if (fsRefresh) fsRefresh.onclick = () => loadRecordsAndUpdate();
        const fsAutoBtn = document.getElementById('fsAutoToggle');
        if (fsAutoBtn) fsAutoBtn.onclick = () => toggleAutoMode(!autoEnabled);
    })();
