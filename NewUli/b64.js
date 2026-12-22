
    let mode = 'b64';

    const MODE_NAMES = { b64: 'Base64', url: 'URL', hex: 'Hex' };

    /* ---------- Кодеры/декодеры (все через UTF-8) ---------- */

    function utf8Bytes(str) {
        return new TextEncoder().encode(str);
    }

    function bytesToUtf8(bytes) {
        return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    }

    function bytesToBinary(bytes) {
        let bin = '';
        const chunk = 0x8000;
        for (let i = 0; i < bytes.length; i += chunk) {
            bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
        }
        return bin;
    }

    function b64Encode(str) {
        return btoa(bytesToBinary(utf8Bytes(str)));
    }

    function b64Decode(str) {
        let s = str.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
        while (s.length % 4) s += '=';
        const bin = atob(s);
        const bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
        return bytesToUtf8(bytes);
    }

    function urlEncode(str) {
        return encodeURIComponent(str);
    }

    function urlDecode(str) {
        return decodeURIComponent(str.replace(/\+/g, ' '));
    }

    function hexEncode(str) {
        return Array.from(utf8Bytes(str))
            .map(b => b.toString(16).padStart(2, '0'))
            .join('');
    }

    function hexDecode(str) {
        const clean = str.replace(/0x/gi, '').replace(/[^0-9a-fA-F]/g, '');
        if (clean.length % 2 !== 0) throw new Error('нечётное число hex-символов');
        const bytes = new Uint8Array(clean.length / 2);
        for (let i = 0; i < bytes.length; i++) {
            bytes[i] = parseInt(clean.substr(i * 2, 2), 16);
        }
        return bytesToUtf8(bytes);
    }

    const CODECS = {
        b64: { encode: b64Encode, decode: b64Decode, hint: 'Base64 · с поддержкой base64url' },
        url: { encode: urlEncode, decode: urlDecode, hint: 'URL · encodeURIComponent' },
        hex: { encode: hexEncode, decode: hexDecode, hint: 'Hex · байты UTF-8 в hex' }
    };

    /* ---------- UI ---------- */

    const inputEl = document.getElementById('inputText');
    const outputEl = document.getElementById('outputText');
    const inCount = document.getElementById('inCount');
    const outCount = document.getElementById('outCount');
    const noteEl = document.getElementById('note');

    function updateCounts() {
        inCount.textContent = inputEl.value.length + ' симв.';
        outCount.textContent = outputEl.value.length + ' симв.';
    }

    function setMode(m) {
        mode = m;
        document.querySelectorAll('.mode-btn').forEach(b => {
            b.classList.toggle('active', b.dataset.mode === m);
            b.setAttribute('aria-pressed', String(b.dataset.mode === m));
        });
        document.getElementById('encBtn').textContent = 'закодировать в ' + MODE_NAMES[m] + '';
        document.getElementById('decBtn').textContent = 'раскодировать из ' + MODE_NAMES[m] + '';
        noteEl.textContent = CODECS[m].hint + ' · всё считается в браузере';
    }

    function setNote(text, isError) {
        noteEl.textContent = text;
        noteEl.style.color = isError ? '#ffb0a0' : '#b3d49b';
    }

    function doEncode() {
        const text = inputEl.value;
        if (!text) { setNote('введите текст для кодирования', true); return; }
        try {
            outputEl.value = CODECS[mode].encode(text);
            updateCounts();
            setNote('готово: закодировано в ' + MODE_NAMES[mode]);
        } catch (e) {
            setNote('ошибка кодирования: ' + e.message, true);
        }
    }

    function doDecode() {
        const text = inputEl.value.trim();
        if (!text) { setNote('введите текст для раскодирования', true); return; }
        try {
            outputEl.value = CODECS[mode].decode(text);
            updateCounts();
            setNote('готово: раскодировано из ' + MODE_NAMES[mode]);
        } catch (e) {
            setNote('не удалось раскодировать: проверьте, что это ' + MODE_NAMES[mode], true);
        }
    }

    function swapText() {
        const tmp = inputEl.value;
        inputEl.value = outputEl.value;
        outputEl.value = tmp;
        updateCounts();
    }

    function copyOutput(btn) {
        if (!outputEl.value) { setNote('результат пуст', true); return; }
        outputEl.select();
        if (navigator.clipboard) {
            navigator.clipboard.writeText(outputEl.value).catch(() => document.execCommand('copy'));
        } else {
            document.execCommand('copy');
        }
        const old = btn.textContent;
        btn.textContent = 'скопировано!';
        setTimeout(() => { btn.textContent = old; }, 1500);
    }

    function clearAll() {
        inputEl.value = '';
        outputEl.value = '';
        updateCounts();
        setNote(CODECS[mode].hint + ' · всё считается в браузере');
        inputEl.focus();
    }

    inputEl.addEventListener('input', updateCounts);
    outputEl.addEventListener('input', updateCounts);

    setMode('b64');
    updateCounts();

document.querySelectorAll('.mode-btn').forEach(button => button.addEventListener('click', () => setMode(button.dataset.mode)));
document.getElementById('encBtn').addEventListener('click', doEncode);
document.getElementById('decBtn').addEventListener('click', doDecode);
document.getElementById('swapBtn').addEventListener('click', swapText);
document.getElementById('copyBtn').addEventListener('click', event => copyOutput(event.currentTarget));
document.getElementById('clearBtn').addEventListener('click', clearAll);
