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
        const db = firebase.firestore();

        // ============================================================
        //  БЕЗОПАСНОСТЬ: экранирование и проверка URL
        // ============================================================
        function escapeHtml(unsafe) {
            if (unsafe === null || unsafe === undefined) return '';
            return String(unsafe)
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#039;');
        }

        function safeUrl(url) {
            if (typeof url !== 'string' || !url.trim()) return null;
            try {
                const u = new URL(url, window.location.origin);
                if (u.protocol === 'http:' || u.protocol === 'https:') {
                    return u.href;
                }
            } catch (e) {}
            return null;
        }

        // ============================================================
        //  ПАРСЕР MARKDOWN → HTML (работает с ![](url))
        // ============================================================
        function markdownToHtml(md) {
            if (!md) return '';

            // Сначала экранируем весь ввод, чтобы сырой HTML не проходил
            md = escapeHtml(md);

            // Сначала обрабатываем изображения ![](url)
            // Ищем ![...](...) и заменяем на <img>
            let html = md.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, function(match, alt, url) {
                const src = safeUrl(url);
                if (!src) return '';
                const ext = url.split('.').pop().toLowerCase();
                const isImage = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'bmp', 'ico'].includes(ext);
                const isAudio = ['mp3', 'wav', 'ogg', 'm4a', 'flac'].includes(ext);
                const isVideo = ['mp4', 'webm', 'mov', 'avi', 'mkv'].includes(ext);

                if (isImage) {
                    return `<img src="${escapeHtml(src)}" alt="${alt || ''}" loading="lazy" />`;
                } else if (isAudio) {
                    return `<audio controls><source src="${escapeHtml(src)}" /></audio>`;
                } else if (isVideo) {
                    return `<video controls><source src="${escapeHtml(src)}" /></video>`;
                } else {
                    return `<a href="${escapeHtml(src)}" target="_blank" rel="noopener">${alt || url}</a>`;
                }
            });

            // Ссылки [текст](url)
            html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, function(match, text, url) {
                const href = safeUrl(url);
                if (!href) return text;
                return '<a href="' + escapeHtml(href) + '" target="_blank" rel="noopener">' + text + '</a>';
            });

            // Жирный и курсив
            html = html.replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>');
            html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
            html = html.replace(/\*(.+?)\*/g, '<em>$1</em>');

            // Зачёркивание
            html = html.replace(/~~(.+?)~~/g, '<del>$1</del>');

            // Инлайн-код (текст уже экранирован выше)
            html = html.replace(/`([^`]+)`/g, function(match, code) {
                return '<code>' + code + '</code>';
            });

            // Блоки кода (текст уже экранирован выше)
            html = html.replace(/```([\s\S]*?)```/g, function(match, code) {
                return '<pre><code class="language-plaintext">' + code + '</code></pre>';
            });

            // Заголовки
            html = html.replace(/^### (.*$)/gim, '<h3>$1</h3>');
            html = html.replace(/^## (.*$)/gim, '<h2>$1</h2>');
            html = html.replace(/^# (.*$)/gim, '<h1>$1</h1>');

            // Цитаты
            html = html.replace(/^> (.*$)/gim, '<blockquote>$1</blockquote>');

            // Списки
            html = html.replace(/^\- (.*$)/gim, '<li>$1</li>');
            html = html.replace(/^\+ (.*$)/gim, '<li>$1</li>');
            html = html.replace(/(<li>.*<\/li>)/gim, function(match) {
                return '<ul>' + match + '</ul>';
            });

            // Горизонтальная линия
            html = html.replace(/^---$/gim, '<hr />');

            // Разбиваем на строки для обработки абзацев
            let lines = html.split('\n');
            let result = [];

            for (let i = 0; i < lines.length; i++) {
                let line = lines[i].trim();

                if (line === '') continue;

                // Пропускаем уже обработанные теги
                if (line.startsWith('<li>') || line.startsWith('</li>') ||
                    line.startsWith('<ul>') || line.startsWith('</ul>') ||
                    line.startsWith('<pre>') || line.startsWith('</pre>') ||
                    line.startsWith('<code') || line.startsWith('</code') ||
                    line.startsWith('<h') || line.startsWith('</h') ||
                    line.startsWith('<blockquote>') || line.startsWith('</blockquote>') ||
                    line.startsWith('<hr') || line.startsWith('<img') ||
                    line.startsWith('<audio') || line.startsWith('<video') ||
                    line.startsWith('<a ')) {
                    result.push(line);
                    continue;
                }

                // Обычный текст — оборачиваем в <p>
                if (!line.match(/^<[a-z]/)) {
                    result.push('<p>' + line + '</p>');
                } else {
                    result.push(line);
                }
            }

            html = result.join('\n');

            // Убираем пустые <p></p>
            html = html.replace(/<p>\s*<\/p>/g, '');

            // Чиним списки
            html = html.replace(/<ul><ul>/g, '<ul>');
            html = html.replace(/<\/ul><\/ul>/g, '</ul>');
            html = html.replace(/<li><ul>/g, '<li><ul>');

            return html;
        }

        function truncateText(text, maxLength = 120) {
            if (!text) return '';
            let plain = text.replace(/[#*`>\[\]()!\-+]/g, '').trim();
            if (plain.length <= maxLength) return plain;
            return plain.substring(0, maxLength) + '...';
        }

        function renderArticleList(articles) {
            const container = document.getElementById('contentContainer');

            if (!articles || articles.length === 0) {
                container.innerHTML = `
                    <div class="empty-message">
                        <span class="big-snail"></span>
                        пока нет статей
                    </div>
                `;
                return;
            }

            let html = '<div class="articles-grid">';
            const sorted = [...articles].sort((a, b) => {
                const da = a.createdAt || a.date || '';
                const db_ = b.createdAt || b.date || '';
                return da < db_ ? 1 : -1;
            });

            for (const article of sorted) {
                const title = escapeHtml(article.title || 'Без названия');
                const emoji = escapeHtml(article.emoji || '');
                const date = escapeHtml(article.date || article.createdAt || '');
                const author = escapeHtml(article.author || 'Ули');
                const tags = (article.tags || []).map(t => escapeHtml(t));
                const coverUrl = safeUrl(article.cover);
                const excerpt = escapeHtml(truncateText(article.content || '', 150));
                const articleId = escapeHtml(article.id || '');

                let coverHtml = '';
                if (coverUrl) {
                    coverHtml = `<img src="${escapeHtml(coverUrl)}" alt="${title}" class="preview-cover" loading="lazy" onerror="this.style.display='none'" />`;
                }

                let tagsHtml = tags.map(t => `<span class="tag">#${t}</span>`).join('');

                html += `
                    <a class="article-preview" href="st.html?id=${encodeURIComponent(article.id || '')}">
                        ${coverHtml}
                        <div class="preview-title">${emoji} ${title}</div>
                        <div class="preview-meta"> ${date} ·  ${author}</div>
                        <div class="preview-excerpt">${excerpt}</div>
                        ${tagsHtml ? `<div class="preview-tags">${tagsHtml}</div>` : ''}
                    </a>
                `;
            }

            html += '</div>';
            container.innerHTML = html;
        }

        function renderSingleArticle(article) {
            const container = document.getElementById('contentContainer');

            const title = escapeHtml(article.title || 'Без названия');
            const content = article.content || '';
            const date = escapeHtml(article.date || article.createdAt || '');
            const author = escapeHtml(article.author || 'Ули');
            const tags = (article.tags || []).map(t => escapeHtml(t));
            const files = article.files || [];
            const emoji = escapeHtml(article.emoji || '');
            const coverUrl = safeUrl(article.cover);

            const contentHtml = markdownToHtml(content);

            let coverHtml = '';
            if (coverUrl) {
                coverHtml = `<img src="${escapeHtml(coverUrl)}" alt="${title}" class="article-cover" loading="lazy" onerror="this.style.display='none'" />`;
            }

            let tagsHtml = tags.map(t => `<span class="tag">#${t}</span>`).join('');

            let filesHtml = '';
            if (files.length > 0) {
                filesHtml = '<div class="article-files">';
                for (const f of files) {
                    const fileUrl = safeUrl(f.url);
                    const name = escapeHtml(f.name || 'файл');
                    const icon = escapeHtml(f.icon || '');
                    if (fileUrl) {
                        filesHtml += `<a href="${escapeHtml(fileUrl)}" class="file-link" target="_blank" rel="noopener">${icon} ${name}</a>`;
                    } else {
                        filesHtml += `<span class="file-link" style="opacity:.6">${icon} ${name}</span>`;
                    }
                }
                filesHtml += '</div>';
            }

            document.title = `SnailTail · ${title}`;

            container.innerHTML = `
                <div class="article-full">
                    <a href="st.html" class="back-link">← ко всем статьям</a>
                    ${coverHtml}
                    <div class="article-title">${emoji} ${title}</div>
                    <div class="article-meta">
                        <span> ${date}</span>
                        <span> ${author}</span>
                    </div>
                    <div class="article-content">${contentHtml}</div>
                    ${filesHtml}
                    ${tagsHtml ? `<div class="article-tags">${tagsHtml}</div>` : ''}
                    <a href="st.html" class="back-link" style="margin-top:1.5rem;">← ко всем статьям</a>
                </div>
            `;

            if (typeof hljs !== 'undefined') {
                document.querySelectorAll('pre code').forEach(el => {
                    hljs.highlightElement(el);
                });
            }
        }

        function openArticle(id) {
            window.location.href = `st.html?id=${encodeURIComponent(id)}`;
        }

        function loadArticles() {
            const container = document.getElementById('contentContainer');
            const params = new URLSearchParams(window.location.search);
            const articleId = params.get('id');

            if (articleId) {
                container.innerHTML = `
                    <div class="loading-message">
                        <span style="font-size:2rem;"></span> загрузка статьи...
                    </div>
                `;

                db.collection('articles').doc(articleId).get()
                    .then(doc => {
                        if (doc.exists) {
                            const data = doc.data();
                            if (data.createdAt && data.createdAt.toDate) {
                                data.createdAt = data.createdAt.toDate().toLocaleDateString(document.documentElement.lang || 'ru', {
                                    day: '2-digit',
                                    month: '2-digit',
                                    year: 'numeric'
                                });
                            }
                            if (!data.date && data.createdAt) {
                                data.date = data.createdAt;
                            }
                            renderSingleArticle({ id: doc.id, ...data });
                        } else {
                            container.innerHTML = `
                                <div style="text-align:center; padding:2rem; background:#2e4d2e; border-radius:24px; border:2px solid #d08a8a;">
                                    <div style="font-size:3rem;"></div>
                                    <h2 style="color:#fcfad6; margin:1rem 0;">статья не найдена</h2>
                                    <a href="st.html" class="back-link">← ко всем статьям</a>
                                </div>
                            `;
                            document.title = 'SnailTail · статья не найдена';
                        }
                    })
                    .catch(error => {
                        container.innerHTML = `
                            <div class="empty-message" style="color:#e8c8a0;">
                                <span class="big-snail"></span>
                                ошибка загрузки: ${escapeHtml(error.message)}<br>
                                <button class="btn" style="margin-top:1rem;" onclick="loadArticles()"> попробовать снова</button>
                            </div>
                        `;
                    });
                return;
            }

            container.innerHTML = `
                <div class="loading-message">
                    <span style="font-size:2rem;"></span> загрузка статей...
                </div>
            `;

            db.collection('articles')
                .orderBy('createdAt', 'desc')
                .get()
                .then(snapshot => {
                    if (snapshot.empty) {
                        renderArticleList([]);
                        return;
                    }

                    const articles = [];
                    snapshot.forEach(doc => {
                        const data = doc.data();
                        if (data.createdAt && data.createdAt.toDate) {
                            data.createdAt = data.createdAt.toDate().toLocaleDateString(document.documentElement.lang || 'ru', {
                                day: '2-digit',
                                month: '2-digit',
                                year: 'numeric'
                            });
                        }
                        if (!data.date && data.createdAt) {
                            data.date = data.createdAt;
                        }
                        articles.push({ id: doc.id, ...data });
                    });

                    renderArticleList(articles);
                    document.title = 'SnailTail · статьи';
                })
                .catch(error => {
                    console.error('Ошибка загрузки:', error);
                    container.innerHTML = `
                        <div class="empty-message" style="color:#e8c8a0;">
                            <span class="big-snail"></span>
                            ошибка загрузки: ${escapeHtml(error.message)}<br>
                            <button class="btn" style="margin-top:1rem;" onclick="loadArticles()"> попробовать снова</button>
                        </div>
                    `;
                });
        }

        document.addEventListener('DOMContentLoaded', function() {
            document.getElementById('contentContainer').removeAttribute('aria-busy');
            loadArticles();

            document.getElementById('refreshBtn').addEventListener('click', function() {
                loadArticles();
            });

            const contentContainer = document.getElementById('contentContainer');
            contentContainer.addEventListener('click', function(event) {
                const preview = event.target.closest('.article-preview');
                if (preview && preview.dataset.id) {
                    openArticle(preview.dataset.id);
                }
            });
        });

        window.loadArticles = loadArticles;
        window.openArticle = openArticle;
