// ============================================
// Firebase Config
// ============================================
const firebaseConfig = {
    apiKey: "AIzaSyCWQ3cuVf3J18WHoIncw5EarAhCnhZWB6E",
    authDomain: "sstore-a5e9a.firebaseapp.com",
    projectId: "sstore-a5e9a",
    storageBucket: "sstore-a5e9a.firebasestorage.app",
    messagingSenderId: "810731138634",
    appId: "1:810731138634:web:f9fccc44b9a3f6956640b3",
    measurementId: "G-H4L4QQD1T9"
};

let db;
let firebaseReady = false;
const statusBar = document.getElementById('statusBar');

function updateStatus(message, type = '') {
    statusBar.textContent = message;
    statusBar.className = 'status-bar' + (type ? ' ' + type : '');
}

try {
    firebase.initializeApp(firebaseConfig);
    db = firebase.firestore();
    db.settings({ experimentalAutoDetectLongPolling: true });
    firebaseReady = true;
    updateStatus(' подключено ', 'success');
    console.log(' Firebase ready');
} catch (error) {
    console.error('Firebase init error:', error);
    updateStatus(' ошибка: ' + error.message, 'error');
}

// ============================================
// DOM Elements
// ============================================
const fileInput = document.getElementById('fileInput');
const fileNameInput = document.getElementById('fileNameInput');
const uploadBtn = document.getElementById('uploadBtn');
const progressFill = document.getElementById('progressFill');
const uploadStatus = document.getElementById('uploadStatus');
const chunkProgress = document.getElementById('chunkProgress');
const fileInfo = document.getElementById('fileInfo');
const toast = document.getElementById('toast');
const codeInput = document.getElementById('codeInput');
const openByCodeBtn = document.getElementById('openByCodeBtn');
const fileViewer = document.getElementById('fileViewer');

let isUploading = false;
const CHUNK_SIZE = 600 * 1024; // 600 KB (безопасный размер)

// ============================================
// Вспомогательные функции
// ============================================
function generateCode() {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let code = '';
    for (let i = 0; i < 6; i++) {
        code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
}

function showToast(message, duration = 3000) {
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(toast._timeout);
    toast._timeout = setTimeout(() => toast.classList.remove('show'), duration);
}

function formatSize(bytes) {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

function getFileIcon(filename) {
    const ext = filename.split('.').pop()?.toLowerCase() || '';
    const icons = {
        'pdf': '', 'doc': '', 'docx': '', 'txt': '',
        'jpg': '', 'jpeg': '', 'png': '', 'gif': '', 'svg': '', 'webp': '',
        'mp4': '', 'avi': '', 'mov': '', 'mkv': '',
        'mp3': '', 'wav': '', 'flac': '',
        'zip': '', 'rar': '', '7z': '', 'tar': '', 'gz': '',
        'exe': '', 'msi': '',
        'apk': '',
        'iso': '',
        'json': '', 'xml': '', 'csv': '',
        'py': '', 'js': '', 'html': '', 'css': '', 'java': '',
        'c': '', 'cpp': '', 'h': '',
        'sb3': '', 'sb2': ''
    };
    return icons[ext] || '';
}

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

// ============================================
// Конвертация Uint8Array <-> Base64
// ============================================
function uint8ArrayToBase64(uint8Array) {
    let binary = '';
    const chunkSize = 8192;
    for (let i = 0; i < uint8Array.length; i += chunkSize) {
        const chunk = uint8Array.subarray(i, i + chunkSize);
        binary += String.fromCharCode.apply(null, chunk);
    }
    return btoa(binary);
}

function base64ToUint8Array(base64) {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
}

// ============================================
// ЗАГРУЗКА ФАЙЛА (БЕЗ СЖАТИЯ)
// ============================================
async function uploadFile(file, customName) {
    if (!file) {
        showToast(' выберите файл!');
        return;
    }

    if (isUploading) {
        showToast('⏳ уже загружается...');
        return;
    }

    if (!firebaseReady) {
        showToast(' Firebase не готов');
        return;
    }

    isUploading = true;
    uploadBtn.disabled = true;
    uploadStatus.textContent = '⏳ чтение файла...';
    progressFill.style.width = '0%';
    chunkProgress.textContent = '';

    try {
        const fileName = customName.trim() || file.name;
        const code = generateCode();

        // Читаем файл
        const arrayBuffer = await file.arrayBuffer();
        const bytes = new Uint8Array(arrayBuffer);

        const totalChunks = Math.ceil(bytes.length / CHUNK_SIZE);

        fileInfo.innerHTML = `Файл: <span>${escapeHtml(fileName)}</span> · Размер: <span>${formatSize(bytes.length)}</span> · Кусков: <span>${totalChunks}</span>`;
        uploadStatus.textContent = `⏳ загрузка... (0/${totalChunks})`;

        // Загружаем куски
        let uploadedChunks = 0;

        for (let i = 0; i < totalChunks; i++) {
            const start = i * CHUNK_SIZE;
            const end = Math.min(start + CHUNK_SIZE, bytes.length);
            const chunk = bytes.slice(start, end);

            const chunkBase64 = uint8ArrayToBase64(chunk);

            // Проверяем размер (Firestore лимит ~1,048,487 байт)
            if (chunkBase64.length > 1048487) {
                throw new Error(`Кусок ${i+1} слишком большой (${chunkBase64.length} байт). Уменьшите CHUNK_SIZE.`);
            }

            // Сохраняем с повторными попытками
            let retries = 3;
            let saved = false;
            while (retries > 0 && !saved) {
                try {
                    await db.collection('file_chunks').add({
                        fileCode: code,
                        chunkIndex: i,
                        totalChunks: totalChunks,
                        data: chunkBase64,
                        size: chunk.length,
                        uploadedAt: firebase.firestore.FieldValue.serverTimestamp()
                    });
                    saved = true;
                } catch (e) {
                    retries--;
                    if (retries === 0) throw e;
                    await sleep(1000);
                    console.log(`Retry chunk ${i+1}, remaining: ${retries}`);
                }
            }

            uploadedChunks++;

            // Обновляем прогресс
            const progress = (uploadedChunks / totalChunks) * 100;
            progressFill.style.width = progress + '%';
            uploadStatus.textContent = `⏳ загрузка: ${Math.round(progress)}% (${uploadedChunks}/${totalChunks})`;
            chunkProgress.textContent = ` кусок ${uploadedChunks}/${totalChunks} (${formatSize(chunk.length)})`;

            // Пауза для предотвращения перегрузки
            if (i < totalChunks - 1) {
                await sleep(50);
            }
        }

        // Сохраняем метаданные
        await db.collection('files').add({
            name: fileName,
            originalName: file.name,
            size: file.size,
            mimeType: file.type || 'application/octet-stream',
            code: code,
            totalChunks: totalChunks,
            chunkSize: CHUNK_SIZE,
            uploadedAt: firebase.firestore.FieldValue.serverTimestamp()
        });

        progressFill.style.width = '100%';
        uploadStatus.innerHTML = `
            <div class="upload-success-text"> файл загружен! </div>
            <div class="code-display" onclick="copyCode('${code}')"> ${code}</div>
            <div class="copy-hint"> нажмите на код, чтобы скопировать</div>
            <div class="fast-link-block">
                <div class="fast-link-label"> быстрая ссылка для скачивания:</div>
                <a class="fast-link" href="https://uli.c6t.ru/d?code=${code}" target="_blank">uli.c6t.ru/d?code=${code}</a>
            </div>
        `;
        chunkProgress.textContent = ` ${totalChunks} кусков загружено`;
        fileInfo.innerHTML = `Файл: <span>${escapeHtml(fileName)}</span> · Размер: <span>${formatSize(file.size)}</span> · Готово! `;

        showToast(` загружено! Код: ${code}`);
        fileInput.value = '';
        fileNameInput.value = '';

    } catch (error) {
        console.error('Upload error:', error);
        uploadStatus.textContent = ' ошибка: ' + error.message;
        showToast(' ошибка: ' + error.message);
        progressFill.style.width = '0%';
        chunkProgress.textContent = '';
    } finally {
        isUploading = false;
        uploadBtn.disabled = false;
    }
}

// ============================================
// Копирование кода
// ============================================
window.copyCode = function(code) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(code).then(() => {
            showToast(' код скопирован!');
        }).catch(() => fallbackCopy(code));
    } else {
        fallbackCopy(code);
    }
};

function fallbackCopy(text) {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    try {
        document.execCommand('copy');
        showToast(' код скопирован!');
    } catch (err) {
        showToast(' не удалось скопировать');
    }
    document.body.removeChild(textarea);
}

// ============================================
// ОТКРЫТИЕ ПО КОДУ
// ============================================
async function openByCode(code) {
    if (!code || code.trim().length === 0) {
        showToast(' введите код!');
        return;
    }

    if (!firebaseReady) {
        showToast(' Firebase не готов');
        return;
    }

    const codeUpper = code.trim().toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(codeUpper)) { showToast('Введите шестисимвольный код'); return; }

    try {
        const fileSnapshot = await db.collection('files')
            .where('code', '==', codeUpper)
            .limit(1)
            .get();

        if (fileSnapshot.empty) {
            fileViewer.innerHTML = `
                <div class="not-found">
                    <span class="big-snail"></span>
                    файл с кодом «${escapeHtml(codeUpper)}» не найден
                </div>
            `;
            showToast(' файл не найден');
            return;
        }

        const fileDoc = fileSnapshot.docs[0];
        const fileData = fileDoc.data();
        const name = fileData.name || 'без имени';
        const size = fileData.size || 0;
        const mimeType = fileData.mimeType || 'application/octet-stream';
        const totalChunks = fileData.totalChunks || 0;
        const icon = getFileIcon(name);
        const uploadedAt = fileData.uploadedAt?.toDate?.() || new Date();
        const dateStr = uploadedAt.toLocaleDateString('ru-RU') + ' ' +
                       uploadedAt.toLocaleTimeString('ru-RU', {hour: '2-digit', minute: '2-digit'});

        if (totalChunks === 0) {
            throw new Error('Файл поврежден');
        }

        showToast(`⏳ загрузка ${totalChunks} кусков...`);

        // Загружаем куски
        const chunks = [];
        for (let i = 0; i < totalChunks; i++) {
            const chunkSnapshot = await db.collection('file_chunks')
                .where('fileCode', '==', codeUpper)
                .where('chunkIndex', '==', i)
                .limit(1)
                .get();

            if (chunkSnapshot.empty) {
                throw new Error(`Кусок ${i+1}/${totalChunks} не найден`);
            }

            const chunkData = chunkSnapshot.docs[0].data();
            const chunkBase64 = chunkData.data;
            const chunkBytes = base64ToUint8Array(chunkBase64);
            chunks.push(chunkBytes);

            if (i % 5 === 0 || i === totalChunks - 1) {
                fileViewer.innerHTML = `
                    <div style="color:#a0bf90;">⏳ загрузка кусков: ${i+1}/${totalChunks}</div>
                `;
            }

            await sleep(30);
        }

        // Собираем файл
        const totalLength = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
        const fullFile = new Uint8Array(totalLength);
        let offset = 0;
        for (const chunk of chunks) {
            fullFile.set(chunk, offset);
            offset += chunk.length;
        }

        const blob = new Blob([fullFile], { type: mimeType });
        const downloadUrl = URL.createObjectURL(blob);

        fileViewer.innerHTML = `
            <div class="file-icon">${icon}</div>
            <div class="file-name">${escapeHtml(name)}</div>
            <div class="file-meta">${formatSize(size)} · ${dateStr} · ${totalChunks} кусков</div>
            <a href="${downloadUrl}" download="${escapeHtml(name)}" class="download-link">⬇ скачать файл</a>
            <div style="margin-top:0.8rem;">
                <a class="fast-link" href="https://uli.c6t.ru/d?code=${codeUpper}" target="_blank"> быстрая загрузка: uli.c6t.ru/d?code=${codeUpper}</a>
            </div>
        `;

        showToast(` файл «${name}» найден!`);

    } catch (error) {
        console.error('Open by code error:', error);
        fileViewer.innerHTML = `
            <div class="not-found">
                <span class="big-snail"></span>
                ошибка: ${escapeHtml(error.message)}
            </div>
        `;
        showToast(' ошибка: ' + error.message);
    }
}

// ============================================
// Вспомогательные функции
// ============================================
function escapeHtml(unsafe) {
    if (!unsafe) return '';
    return String(unsafe)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

// ============================================
// Event Listeners
// ============================================
uploadBtn.addEventListener('click', () => {
    const file = fileInput.files[0];
    const customName = fileNameInput.value;
    uploadFile(file, customName);
});

fileInput.addEventListener('change', () => {
    const file = fileInput.files[0];
    if (file) {
        const totalChunks = Math.ceil(file.size / CHUNK_SIZE);
        fileInfo.innerHTML = `Файл: <span>${escapeHtml(file.name)}</span> · Размер: <span>${formatSize(file.size)}</span> · Кусков: <span>${totalChunks}</span>`;
        if (!fileNameInput.value) {
            fileNameInput.placeholder = file.name;
        }
    }
});

openByCodeBtn.addEventListener('click', () => {
    openByCode(codeInput.value);
});

codeInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
        openByCode(codeInput.value);
    }
});

// Drag and drop
document.addEventListener('dragover', (e) => e.preventDefault());
document.addEventListener('drop', (e) => e.preventDefault());

const uploadSection = document.querySelector('.upload-section');
uploadSection.addEventListener('dragover', (e) => {
    e.preventDefault();
    uploadSection.style.borderColor = '#d8f0b5';
    uploadSection.style.boxShadow = '0 0 30px rgba(168, 215, 130, 0.2)';
});

uploadSection.addEventListener('dragleave', (e) => {
    e.preventDefault();
    uploadSection.style.borderColor = '#7eaf7a';
    uploadSection.style.boxShadow = 'none';
});

uploadSection.addEventListener('drop', (e) => {
    e.preventDefault();
    uploadSection.style.borderColor = '#7eaf7a';
    uploadSection.style.boxShadow = 'none';
    const files = e.dataTransfer.files;
    if (files.length > 0) {
        const file = files[0];
        const totalChunks = Math.ceil(file.size / CHUNK_SIZE);
        fileInfo.innerHTML = `Файл: <span>${escapeHtml(file.name)}</span> · Размер: <span>${formatSize(file.size)}</span> · Кусков: <span>${totalChunks}</span>`;
        fileInput.files = files;
        if (!fileNameInput.value) {
            fileNameInput.placeholder = file.name;
        }
        showToast(' файл готов к загрузке');
    }
});

console.log(' Ули · файлообменник готов!');
console.log(`Размер куска: ${formatSize(CHUNK_SIZE)}`);
console.log(' Без сжатия - быстро и стабильно');
