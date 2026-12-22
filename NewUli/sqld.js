(function() {
        // Инициализация SQL.js
        let SQL = null;
        let db = null;
        let currentFileName = '';
        let tables = [];           // массив имён таблиц
        let activeTable = null;
        let tableRowCounts = {};   // кэш количества строк (опционально)

        // DOM элементы
        const dropZone = document.getElementById('dropZone');
        const fileInput = document.getElementById('fileInput');
        const statusMessage = document.getElementById('statusMessage');
        const tableButtonsContainer = document.getElementById('tableButtonsContainer');
        const tableDisplay = document.getElementById('tableDisplay');
        const emptyState = document.getElementById('emptyState');

        // Инициализация SQL.js
        async function initSQL() {
            try {
                setStatus('Загрузка SQLite движка...', 'loading');
                SQL = await initSqlJs({
                    locateFile: file => `/assets/sql.js/1.8.0/dist/${file}`
                });
                setStatus('Движок SQLite готов. Загрузите файл.', 'success');
            } catch (err) {
                console.error('Ошибка инициализации SQL.js:', err);
                setStatus('Не удалось загрузить SQLite движок. Проверьте интернет.', 'error');
            }
        }

        // Установка статуса
        function setStatus(text, type = '') {
            statusMessage.textContent = text;
            statusMessage.className = 'status' + (type ? ' ' + type : '');
        }

        // Очистка и сброс отображения
        function resetView() {
            tables = [];
            activeTable = null;
            tableRowCounts = {};
            tableButtonsContainer.innerHTML = '';
            tableDisplay.innerHTML = '';
            tableDisplay.appendChild(emptyState);
            emptyState.style.display = 'flex';
        }

        // Показать состояние "нет таблиц"
        function showNoTablesMessage(message = 'В базе данных нет таблиц') {
            tableDisplay.innerHTML = `
                <div class="no-tables">
                    <span style="font-size: 1.8rem;"></span>
                    <div>${message}</div>
                </div>
            `;
        }

        // Загрузка и обработка файла
        async function loadDatabase(file) {
            if (!SQL) {
                setStatus('Движок SQLite ещё не загружен, подождите...', 'error');
                return;
            }

            currentFileName = file.name;
            setStatus(`Чтение файла "${file.name}"...`, 'loading');
            resetView();

            try {
                const arrayBuffer = await file.arrayBuffer();
                const uint8Array = new Uint8Array(arrayBuffer);

                // Закрываем предыдущую БД, если была
                if (db) {
                    db.close();
                    db = null;
                }

                db = new SQL.Database(uint8Array);
                setStatus(`База данных загружена: ${file.name}`, 'success');

                // Получаем список таблиц (исключая системные)
                const result = db.exec(`
                    SELECT name FROM sqlite_master
                    WHERE type='table'
                    AND name NOT LIKE 'sqlite_%'
                    ORDER BY name;
                `);

                if (!result.length || !result[0].values.length) {
                    tables = [];
                    tableButtonsContainer.innerHTML = '';
                    showNoTablesMessage('В базе данных нет пользовательских таблиц');
                    return;
                }

                tables = result[0].values.map(row => row[0]);

                // Отрисовываем кнопки таблиц
                renderTableButtons();

                // Автоматически открываем первую таблицу
                if (tables.length > 0) {
                    setActiveTable(tables[0]);
                } else {
                    showNoTablesMessage('Нет таблиц для отображения');
                }

            } catch (err) {
                console.error('Ошибка при загрузке БД:', err);
                setStatus(`Ошибка: ${err.message || 'не удалось прочитать файл'}`, 'error');
                resetView();
                showNoTablesMessage('Не удалось загрузить базу данных');
            }
        }

        // Отрисовка кнопок с именами таблиц
        function renderTableButtons() {
            tableButtonsContainer.innerHTML = '';
            if (tables.length === 0) return;

            tables.forEach(tableName => {
                const btn = document.createElement('button');
                btn.className = 'table-btn' + (activeTable === tableName ? ' active' : '');
                btn.dataset.table = tableName;
                btn.innerHTML = `${escapeHtml(tableName)} <span class="badge">?</span>`;
                btn.addEventListener('click', () => setActiveTable(tableName));
                tableButtonsContainer.appendChild(btn);
            });

            // Обновляем количество строк для каждой таблицы (асинхронно, без блокировки)
            tables.forEach(async (tableName) => {
                try {
                    const countResult = db.exec(`SELECT COUNT(*) FROM "${tableName.replace(/"/g, '""')}"`);
                    const count = countResult[0].values[0][0];
                    tableRowCounts[tableName] = count;
                    updateBadgeForTable(tableName, count);
                } catch (e) {
                    // Игнорируем ошибки подсчёта
                }
            });
        }

        // Обновить бейдж с количеством строк
        function updateBadgeForTable(tableName, count) {
            const btns = tableButtonsContainer.querySelectorAll('.table-btn');
            for (let btn of btns) {
                if (btn.dataset.table === tableName) {
                    const badge = btn.querySelector('.badge');
                    if (badge) badge.textContent = count;
                    break;
                }
            }
        }

        // Установить активную таблицу и отобразить её
        function setActiveTable(tableName) {
            if (!db || !tables.includes(tableName)) return;
            activeTable = tableName;

            // Обновляем активный класс на кнопках
            document.querySelectorAll('.table-btn').forEach(btn => {
                btn.classList.toggle('active', btn.dataset.table === tableName);
            });

            renderTable(tableName);
        }

        // Экранирование HTML
        function escapeHtml(str) {
            if (str === null || str === undefined) return '';
            return String(str)
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#039;');
        }

        // Форматирование значения ячейки
        function formatCellValue(value) {
            if (value === null) {
                return '<span class="null-value">NULL</span>';
            }
            if (value instanceof Uint8Array) {
                return `<span class="blob-value">BLOB (${value.length} байт)</span>`;
            }
            if (typeof value === 'string') {
                // Экранируем и сохраняем переносы строк
                const escaped = escapeHtml(value);
                return escaped.replace(/\n/g, '<br>');
            }
            if (typeof value === 'number') {
                return escapeHtml(value.toString());
            }
            return escapeHtml(String(value));
        }

        // Отображение таблицы
        function renderTable(tableName) {
            if (!db) return;

            tableDisplay.innerHTML = ''; // очищаем
            try {
                // Получаем данные таблицы
                const result = db.exec(`SELECT * FROM "${tableName.replace(/"/g, '""')}"`);

                if (!result.length || !result[0].columns.length) {
                    // Таблица пустая (нет столбцов? маловероятно, но возможно)
                    tableDisplay.innerHTML = `<div class="empty-state">Таблица "${escapeHtml(tableName)}" не содержит данных</div>`;
                    return;
                }

                const columns = result[0].columns;
                const rows = result[0].values;

                // Создаём таблицу
                const table = document.createElement('table');

                // Заголовок
                const thead = document.createElement('thead');
                const headerRow = document.createElement('tr');
                columns.forEach(col => {
                    const th = document.createElement('th');
                    th.textContent = col;
                    headerRow.appendChild(th);
                });
                thead.appendChild(headerRow);
                table.appendChild(thead);

                // Тело таблицы
                const tbody = document.createElement('tbody');
                if (rows.length === 0) {
                    const tr = document.createElement('tr');
                    const td = document.createElement('td');
                    td.colSpan = columns.length;
                    td.style.textAlign = 'center';
                    td.style.padding = '40px';
                    td.style.color = '#8aaa7a';
                    td.textContent = 'Нет данных';
                    tr.appendChild(td);
                    tbody.appendChild(tr);
                } else {
                    rows.forEach(row => {
                        const tr = document.createElement('tr');
                        row.forEach(cellValue => {
                            const td = document.createElement('td');
                            td.innerHTML = formatCellValue(cellValue);
                            tr.appendChild(td);
                        });
                        tbody.appendChild(tr);
                    });
                }
                table.appendChild(tbody);

                // Добавляем заголовок с именем таблицы и кол-вом строк
                const tableHeaderDiv = document.createElement('div');
                tableHeaderDiv.className = 'table-name-header';
                const rowCount = rows.length;
                tableHeaderDiv.innerHTML = `<span> ${escapeHtml(tableName)}</span><span class="row-count">${rowCount} строк</span>`;

                tableDisplay.appendChild(tableHeaderDiv);
                tableDisplay.appendChild(table);

            } catch (err) {
                console.error('Ошибка при выборке из таблицы:', err);
                tableDisplay.innerHTML = `<div class="empty-state" style="color:#ffb0a0;">Ошибка чтения таблицы: ${escapeHtml(err.message)}</div>`;
            }
        }

        // Обработчики для drag & drop
        function setupDragAndDrop() {
            dropZone.addEventListener('dragover', (e) => {
                e.preventDefault();
                dropZone.classList.add('drag-over');
            });
            dropZone.addEventListener('dragleave', () => {
                dropZone.classList.remove('drag-over');
            });
            dropZone.addEventListener('drop', (e) => {
                e.preventDefault();
                dropZone.classList.remove('drag-over');
                const files = e.dataTransfer.files;
                if (files.length > 0) {
                    const file = files[0];
                    if (file.name.match(/\.(db|sqlite|sqlite3|db3|sqlite2)$/i)) {
                        loadDatabase(file);
                    } else {
                        setStatus('Пожалуйста, выберите файл SQLite (.db, .sqlite, .sqlite3, .db3)', 'error');
                    }
                }
            });

            // Клик по зоне уже обрабатывается через label + input
        }

        // Обработчик выбора файла через input
        fileInput.addEventListener('change', (e) => {
            if (fileInput.files.length > 0) {
                const file = fileInput.files[0];
                if (file.name.match(/\.(db|sqlite|sqlite3|db3|sqlite2)$/i)) {
                    loadDatabase(file);
                } else {
                    setStatus('Неподдерживаемый формат файла. Используйте .db, .sqlite, .sqlite3, .db3', 'error');
                }
                fileInput.value = ''; // сброс, чтобы можно было выбрать тот же файл
            }
        });

        // Инициализация
        window.addEventListener('load', async () => {
            await initSQL();
            setupDragAndDrop();
        });

        // Небольшая защита от утечек (при закрытии страницы)
        window.addEventListener('beforeunload', () => {
            if (db) {
                try { db.close(); } catch (e) {}
                db = null;
            }
        });
    })();
