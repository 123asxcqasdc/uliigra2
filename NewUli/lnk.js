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

    const baseUrl = window.location.origin + '/';

    function generateCode(length = 6) {
        const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
        let result = '';
        for (let i = 0; i < length; i++) {
            result += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        return result;
    }

    async function isCodeAvailable(code) {
        try {
            const snapshot = await database.ref('links/' + code).once('value');
            return !snapshot.exists();
        } catch (error) {
            console.error('Ошибка проверки кода:', error);
            return false;
        }
    }

    let creatingLink = false;

    async function createShortLink() {
        if (creatingLink) return;
        const longUrl = document.getElementById('longUrl').value.trim();
        const customCode = document.getElementById('customCode').value.trim();
        const resultDiv = document.getElementById('short-link-result');
        const shortUrlInput = document.getElementById('shortUrl');
        const infoText = document.getElementById('infoText');

        if (!longUrl) {
            alert(window.uliTranslate?.('введите ссылку') ?? 'введите ссылку');
            return;
        }

        try {
            if (!['http:', 'https:'].includes(new URL(longUrl).protocol)) throw new Error('Invalid protocol');
        } catch {
            alert(window.uliTranslate?.('ссылка должна начинаться с http:// или https://') ?? 'ссылка должна начинаться с http:// или https://');
            return;
        }

        let shortCode = customCode;

        if (customCode && !/^[A-Za-z0-9_-]{1,50}$/.test(customCode)) {
            alert(window.uliTranslate?.('Используйте только латинские буквы, цифры, дефис и подчёркивание') ?? 'Используйте только латинские буквы, цифры, дефис и подчёркивание');
            return;
        }

        const button = document.getElementById('create-short-link');
        creatingLink = true;
        button.disabled = true;
        const loading = document.getElementById('short-link-loading');
        resultDiv.hidden = true;
        loading.hidden = false;
        try {
            if (customCode) {
                const available = await isCodeAvailable(customCode);
                if (!available) {
                    alert(window.uliTranslate?.('этот код уже занят, выберите другой') ?? 'этот код уже занят, выберите другой');
                    return;
                }
            } else {
                for (let attempt = 0; attempt < 5; attempt++) {
                    const candidate = generateCode();
                    if (await isCodeAvailable(candidate)) { shortCode = candidate; break; }
                }
                if (!shortCode) { alert(window.uliTranslate?.('Не удалось получить свободный код. Попробуйте позже.') ?? 'Не удалось получить свободный код. Попробуйте позже.'); return; }
            }

            await database.ref('links/' + shortCode).set({
                url: longUrl,
                createdAt: firebase.database.ServerValue.TIMESTAMP,
                clicks: 0
            });

            const shortUrl = baseUrl + 'redirect?' + shortCode;
            const uliShortUrl = 'https://uli.c6t.ru/r?' + shortCode;
            shortUrlInput.value = shortUrl;
            document.getElementById('shortUrlUli').value = uliShortUrl;
            infoText.href = uliShortUrl;
            resultDiv.hidden = false;

            renderQR(document.getElementById('qrShort'), uliShortUrl);
            document.getElementById('qrShortWrap').style.display =
                document.getElementById('qrShort').src ? 'flex' : 'none';

            document.getElementById('customCode').value = '';

        } catch (error) {
            console.error(error);
            alert(window.uliTranslate?.('произошла ошибка при создании ссылки') ?? 'произошла ошибка при создании ссылки');
        } finally {
            loading.hidden = true;
            creatingLink = false;
            button.disabled = false;
        }
    }

    function copyToClipboard(btn, id) {
        const shortUrl = document.getElementById(id);
        shortUrl.select();
        document.execCommand('copy');

        const originalText = btn.textContent;
        btn.textContent = 'скопировано!';
        setTimeout(() => {
            btn.textContent = originalText;
        }, 2000);
    }

    function renderQR(imgEl, text) {
        if (typeof qrcode !== 'function') {
            console.error('QR-библиотека не загрузилась');
            return false;
        }
        try {
            const qr = qrcode(0, 'M');
            qr.addData(text);
            qr.make();
            imgEl.src = qr.createDataURL(10, 4);
            return true;
        } catch (error) {
            console.error('Ошибка создания QR:', error);
            return false;
        }
    }

    function makeQr() {
        const value = document.getElementById('qrInput').value.trim();
        if (!value) {
            alert(window.uliTranslate?.('введите ссылку или текст') ?? 'введите ссылку или текст');
            return;
        }
        const box = document.getElementById('qrBox');
        if (renderQR(document.getElementById('qrImg'), value)) {
            box.style.display = 'flex';
        } else {
            alert(window.uliTranslate?.('не удалось создать QR-код') ?? 'не удалось создать QR-код');
        }
    }

    function downloadQR(id, name) {
        const img = document.getElementById(id);
        if (!img || !img.src) return;
        const a = document.createElement('a');
        a.href = img.src;
        a.download = name + '.gif';
        document.body.appendChild(a);
        a.click();
        a.remove();
    }

    document.getElementById('longUrl').addEventListener('keypress', function(e) {
        if (e.key === 'Enter') createShortLink();
    });
    document.getElementById('customCode').addEventListener('keypress', function(e) {
        if (e.key === 'Enter') createShortLink();
    });
    document.getElementById('qrInput').addEventListener('keypress', function(e) {
        if (e.key === 'Enter') makeQr();
    });
