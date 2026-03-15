// ========================================
// 購入リストアプリ
// ========================================

// --- 定数 ---
var STORAGE_KEYS = {
    ITEMS: 'shoppingList_items',
    STORES: 'shoppingList_stores',
    GENRES: 'shoppingList_genres',
    GAS_URL: 'shoppingList_gasUrl'
};

var DEFAULT_STORES = ['イオン', 'コンビニ', 'ドラッグストア', 'Amazon', '100均'];
var DEFAULT_GENRES = ['食品', '飲料', '日用品', '衣類', '文具', '電子機器', 'その他'];

// --- グローバル状態 ---
var items = [];
var stores = [];
var genres = [];
var gasUrl = '';
var currentView = 'listView';
var currentYear = new Date().getFullYear();
var currentMonth = new Date().getMonth();
var selectedDate = null;
var editingItemId = null;

// ========================================
// ユーティリティ
// ========================================

function escapeHtml(str) {
    if (!str) return '';
    var div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

function formatDate(dateStr) {
    if (!dateStr) return '';
    var d = new Date(dateStr + 'T00:00:00');
    return (d.getMonth() + 1) + '月' + d.getDate() + '日';
}

function formatFullDate(dateStr) {
    if (!dateStr) return '';
    var d = new Date(dateStr + 'T00:00:00');
    return d.getFullYear() + '年' + (d.getMonth() + 1) + '月' + d.getDate() + '日';
}

function getToday() {
    var d = new Date();
    return d.getFullYear() + '-' +
        String(d.getMonth() + 1).padStart(2, '0') + '-' +
        String(d.getDate()).padStart(2, '0');
}

function daysDiff(dateStr) {
    if (!dateStr) return null;
    var today = new Date(getToday() + 'T00:00:00');
    var target = new Date(dateStr + 'T00:00:00');
    return Math.floor((target - today) / (1000 * 60 * 60 * 24));
}

function getDeadlineLabel(dateStr) {
    var diff = daysDiff(dateStr);
    if (diff === null) return '';
    if (diff < 0) return diff === -1 ? '昨日' : Math.abs(diff) + '日超過';
    if (diff === 0) return '今日';
    if (diff === 1) return '明日';
    if (diff <= 7) return diff + '日後';
    return formatDate(dateStr);
}

// ========================================
// データ永続化
// ========================================

function loadData() {
    try {
        var storedItems = localStorage.getItem(STORAGE_KEYS.ITEMS);
        items = storedItems ? JSON.parse(storedItems) : [];

        var storedStores = localStorage.getItem(STORAGE_KEYS.STORES);
        stores = storedStores ? JSON.parse(storedStores) : DEFAULT_STORES.slice();

        var storedGenres = localStorage.getItem(STORAGE_KEYS.GENRES);
        genres = storedGenres ? JSON.parse(storedGenres) : DEFAULT_GENRES.slice();

        gasUrl = localStorage.getItem(STORAGE_KEYS.GAS_URL) || '';
    } catch (e) {
        console.error('データ読み込みエラー:', e);
        items = [];
        stores = DEFAULT_STORES.slice();
        genres = DEFAULT_GENRES.slice();
        gasUrl = '';
    }
}

function saveData() {
    try {
        localStorage.setItem(STORAGE_KEYS.ITEMS, JSON.stringify(items));
        localStorage.setItem(STORAGE_KEYS.STORES, JSON.stringify(stores));
        localStorage.setItem(STORAGE_KEYS.GENRES, JSON.stringify(genres));
        localStorage.setItem(STORAGE_KEYS.GAS_URL, gasUrl);
    } catch (e) {
        console.error('データ保存エラー:', e);
    }
}

// ========================================
// UI初期化
// ========================================

function initializeUI() {
    updateStoreSelects();
    updateGenreSelects();
    renderCurrentView();
    document.getElementById('gasUrl').value = gasUrl;
}

function updateStoreSelects() {
    var selects = [document.getElementById('filterStore'), document.getElementById('itemStore')];
    selects.forEach(function(select) {
        var val = select.value;
        var isFilter = select.id === 'filterStore';
        select.innerHTML = '<option value="">' + (isFilter ? 'すべての店舗' : '選択してください') + '</option>';
        stores.forEach(function(store) {
            select.innerHTML += '<option value="' + escapeHtml(store) + '">' + escapeHtml(store) + '</option>';
        });
        select.value = val;
    });
}

function updateGenreSelects() {
    var selects = [document.getElementById('filterGenre'), document.getElementById('itemGenre')];
    selects.forEach(function(select) {
        var val = select.value;
        var isFilter = select.id === 'filterGenre';
        select.innerHTML = '<option value="">' + (isFilter ? 'すべてのジャンル' : '選択してください') + '</option>';
        genres.forEach(function(genre) {
            select.innerHTML += '<option value="' + escapeHtml(genre) + '">' + escapeHtml(genre) + '</option>';
        });
        select.value = val;
    });
}

// ========================================
// ビュー切り替え
// ========================================

function switchView(viewId) {
    currentView = viewId;
    document.querySelectorAll('.view').forEach(function(v) {
        v.classList.remove('active');
    });
    document.getElementById(viewId).classList.add('active');

    document.querySelectorAll('.tab-btn').forEach(function(btn) {
        btn.classList.toggle('active', btn.dataset.view === viewId);
    });

    renderCurrentView();
}

function renderCurrentView() {
    if (currentView === 'listView') {
        renderListView();
    } else if (currentView === 'calendarView') {
        renderCalendarView();
    } else if (currentView === 'timelineView') {
        renderTimelineView();
    }
}

// ========================================
// リストビュー
// ========================================

function getFilteredItems() {
    var filterStore = document.getElementById('filterStore').value;
    var filterGenre = document.getElementById('filterGenre').value;
    var filterStock = document.getElementById('filterStock').value;
    var search = document.getElementById('searchInput').value.toLowerCase();
    var showPurchased = document.getElementById('showPurchased').checked;

    return items.filter(function(item) {
        if (!showPurchased && item.purchased) return false;
        if (filterStore && item.store !== filterStore) return false;
        if (filterGenre && item.genre !== filterGenre) return false;
        if (filterStock && item.stock !== filterStock) return false;
        if (search) {
            var haystack = (item.name + ' ' + item.store + ' ' + item.genre + ' ' + item.memo).toLowerCase();
            if (haystack.indexOf(search) === -1) return false;
        }
        return true;
    });
}

function renderItemCard(item) {
    var deadlineLabel = getDeadlineLabel(item.deadline);
    var diff = daysDiff(item.deadline);
    var isOverdue = diff !== null && diff < 0 && !item.purchased;

    var classes = ['item-card'];
    if (item.purchased) classes.push('purchased');
    classes.push('priority-' + item.priority);
    if (isOverdue) classes.push('deadline-overdue');

    var html = '<div class="' + classes.join(' ') + '" data-id="' + item.id + '">';
    html += '<input type="checkbox" class="item-checkbox" ' + (item.purchased ? 'checked' : '') + ' data-id="' + item.id + '">';
    html += '<div class="item-card-body">';
    html += '<div class="item-card-top">';
    html += '<span class="item-card-name">' + escapeHtml(item.name) + '</span>';
    html += '<div class="item-card-badges">';
    html += '<span class="badge badge-priority-' + item.priority + '">' + item.priority + '</span>';
    if (item.stock && item.stock !== '未購入') {
        html += '<span class="badge badge-stock-' + item.stock + '">' + escapeHtml(item.stock) + '</span>';
    }
    html += '</div></div>';

    var infoParts = [];
    if (item.store) infoParts.push('<span>' + escapeHtml(item.store) + '</span>');
    if (item.genre) infoParts.push('<span>' + escapeHtml(item.genre) + '</span>');
    if (item.deadline) {
        var deadlineClass = isOverdue ? ' item-card-deadline' : '';
        infoParts.push('<span class="' + deadlineClass + '">' + deadlineLabel + '</span>');
    }
    if (infoParts.length > 0) {
        html += '<div class="item-card-info">' + infoParts.join('') + '</div>';
    }

    if (item.memo) {
        html += '<div class="item-card-memo">' + escapeHtml(item.memo) + '</div>';
    }

    html += '<div class="item-card-actions">';
    html += '<button class="btn-edit" data-id="' + item.id + '">編集</button>';
    html += '<button class="btn-delete" data-id="' + item.id + '">削除</button>';
    html += '</div>';

    html += '</div></div>';
    return html;
}

function renderListView() {
    var filtered = getFilteredItems();
    var listEl = document.getElementById('itemList');
    var countEl = document.getElementById('itemCount');

    var activeCount = items.filter(function(i) { return !i.purchased; }).length;
    countEl.textContent = activeCount + '件の未購入アイテム' + (filtered.length !== activeCount ? '（表示: ' + filtered.length + '件）' : '');

    if (filtered.length === 0) {
        listEl.innerHTML = '<div class="empty-state"><p>アイテムがありません</p></div>';
        return;
    }

    // 優先度でソート（高→中→低）、次に期限日でソート
    var priorityOrder = { '高': 0, '中': 1, '低': 2 };
    filtered.sort(function(a, b) {
        // 購入済みを後ろに
        if (a.purchased !== b.purchased) return a.purchased ? 1 : -1;
        // 優先度でソート
        if (priorityOrder[a.priority] !== priorityOrder[b.priority]) {
            return priorityOrder[a.priority] - priorityOrder[b.priority];
        }
        // 期限日でソート（期限なしは後ろ）
        if (a.deadline && b.deadline) return a.deadline.localeCompare(b.deadline);
        if (a.deadline) return -1;
        if (b.deadline) return 1;
        return 0;
    });

    listEl.innerHTML = filtered.map(renderItemCard).join('');
}

// ========================================
// カレンダービュー
// ========================================

function renderCalendarView() {
    var title = document.getElementById('calendarTitle');
    title.textContent = currentYear + '年' + (currentMonth + 1) + '月';

    var body = document.getElementById('calendarBody');
    var firstDay = new Date(currentYear, currentMonth, 1);
    var startDow = firstDay.getDay();
    var daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
    var prevMonthDays = new Date(currentYear, currentMonth, 0).getDate();
    var today = getToday();

    // 期限日ごとにアイテムを集計
    var deadlineMap = {};
    items.forEach(function(item) {
        if (item.deadline && !item.purchased) {
            if (!deadlineMap[item.deadline]) deadlineMap[item.deadline] = [];
            deadlineMap[item.deadline].push(item);
        }
    });

    var html = '';
    var totalCells = Math.ceil((startDow + daysInMonth) / 7) * 7;

    for (var i = 0; i < totalCells; i++) {
        var day, dateStr, isOtherMonth = false;

        if (i < startDow) {
            // 前月
            day = prevMonthDays - startDow + i + 1;
            var pm = currentMonth === 0 ? 11 : currentMonth - 1;
            var py = currentMonth === 0 ? currentYear - 1 : currentYear;
            dateStr = py + '-' + String(pm + 1).padStart(2, '0') + '-' + String(day).padStart(2, '0');
            isOtherMonth = true;
        } else if (i - startDow >= daysInMonth) {
            // 次月
            day = i - startDow - daysInMonth + 1;
            var nm = currentMonth === 11 ? 0 : currentMonth + 1;
            var ny = currentMonth === 11 ? currentYear + 1 : currentYear;
            dateStr = ny + '-' + String(nm + 1).padStart(2, '0') + '-' + String(day).padStart(2, '0');
            isOtherMonth = true;
        } else {
            day = i - startDow + 1;
            dateStr = currentYear + '-' + String(currentMonth + 1).padStart(2, '0') + '-' + String(day).padStart(2, '0');
        }

        var dow = i % 7;
        var classes = ['calendar-cell'];
        if (isOtherMonth) classes.push('other-month');
        if (dateStr === today) classes.push('today');
        if (dateStr === selectedDate) classes.push('selected');

        var dateClasses = ['cell-date'];
        if (dow === 0) dateClasses.push('sunday');
        if (dow === 6) dateClasses.push('saturday');

        var cellItems = deadlineMap[dateStr] || [];

        html += '<div class="' + classes.join(' ') + '" data-date="' + dateStr + '">';
        if (dateStr === today) {
            html += '<div class="' + dateClasses.join(' ') + '">' + day + '</div>';
        } else {
            html += '<span class="' + dateClasses.join(' ') + '">' + day + '</span>';
        }

        if (cellItems.length > 0) {
            if (cellItems.length <= 3) {
                html += '<div class="cell-dots">';
                cellItems.forEach(function(ci) {
                    html += '<span class="cell-dot priority-' + ci.priority + '"></span>';
                });
                html += '</div>';
            } else {
                html += '<span class="cell-count">' + cellItems.length + '件</span>';
            }
        }

        html += '</div>';
    }

    body.innerHTML = html;

    // 選択中の日付があれば詳細を表示
    if (selectedDate) {
        showCalendarDetail(selectedDate);
    }
}

function showCalendarDetail(dateStr) {
    selectedDate = dateStr;
    var detail = document.getElementById('calendarDetail');
    var titleEl = document.getElementById('calendarDetailTitle');
    var listEl = document.getElementById('calendarDetailList');

    var dayItems = items.filter(function(item) {
        return item.deadline === dateStr && !item.purchased;
    });

    if (dayItems.length === 0) {
        detail.classList.add('hidden');
        return;
    }

    detail.classList.remove('hidden');
    titleEl.textContent = formatFullDate(dateStr) + '（' + dayItems.length + '件）';
    listEl.innerHTML = dayItems.map(renderItemCard).join('');

    // セルのselectedクラスを更新
    document.querySelectorAll('.calendar-cell').forEach(function(cell) {
        cell.classList.toggle('selected', cell.dataset.date === dateStr);
    });
}

// ========================================
// タイムラインビュー
// ========================================

function renderTimelineView() {
    var content = document.getElementById('timelineContent');
    var activeItems = items.filter(function(i) { return !i.purchased; });

    if (activeItems.length === 0) {
        content.innerHTML = '<div class="empty-state"><p>未購入のアイテムがありません</p></div>';
        return;
    }

    var groups = {
        'overdue': { title: '期限超過', items: [], cssClass: 'overdue' },
        'today': { title: '今日', items: [], cssClass: '' },
        'tomorrow': { title: '明日', items: [], cssClass: '' },
        'thisWeek': { title: '今週中', items: [], cssClass: '' },
        'nextWeek': { title: '来週', items: [], cssClass: '' },
        'later': { title: 'それ以降', items: [], cssClass: '' },
        'noDeadline': { title: '期限なし', items: [], cssClass: '' }
    };

    activeItems.forEach(function(item) {
        var diff = daysDiff(item.deadline);
        if (diff === null) {
            groups.noDeadline.items.push(item);
        } else if (diff < 0) {
            groups.overdue.items.push(item);
        } else if (diff === 0) {
            groups.today.items.push(item);
        } else if (diff === 1) {
            groups.tomorrow.items.push(item);
        } else if (diff <= 7) {
            groups.thisWeek.items.push(item);
        } else if (diff <= 14) {
            groups.nextWeek.items.push(item);
        } else {
            groups.later.items.push(item);
        }
    });

    var html = '';
    var groupOrder = ['overdue', 'today', 'tomorrow', 'thisWeek', 'nextWeek', 'later', 'noDeadline'];

    groupOrder.forEach(function(key) {
        var group = groups[key];
        if (group.items.length === 0) return;

        // 優先度順にソート
        var priorityOrder = { '高': 0, '中': 1, '低': 2 };
        group.items.sort(function(a, b) {
            if (priorityOrder[a.priority] !== priorityOrder[b.priority]) {
                return priorityOrder[a.priority] - priorityOrder[b.priority];
            }
            if (a.deadline && b.deadline) return a.deadline.localeCompare(b.deadline);
            return 0;
        });

        html += '<div class="timeline-group ' + group.cssClass + '">';
        html += '<div class="timeline-group-header">';
        html += '<span class="timeline-group-title">' + group.title + '</span>';
        html += '<span class="timeline-group-count">' + group.items.length + '件</span>';
        html += '</div>';
        html += '<div class="timeline-group-items">';
        html += group.items.map(renderItemCard).join('');
        html += '</div></div>';
    });

    content.innerHTML = html;
}

// ========================================
// CRUD操作
// ========================================

function handleFormSubmit(e) {
    e.preventDefault();

    var name = document.getElementById('itemName').value.trim();
    if (!name) return;

    var now = new Date().toISOString();

    if (editingItemId) {
        // 編集モード
        var idx = items.findIndex(function(i) { return i.id === editingItemId; });
        if (idx !== -1) {
            items[idx].name = name;
            items[idx].store = document.getElementById('itemStore').value;
            items[idx].genre = document.getElementById('itemGenre').value;
            items[idx].deadline = document.getElementById('itemDeadline').value;
            items[idx].priority = document.getElementById('itemPriority').value;
            items[idx].stock = document.getElementById('itemStock').value;
            items[idx].memo = document.getElementById('itemMemo').value.trim();
            items[idx].updatedAt = now;
        }
        editingItemId = null;
    } else {
        // 新規追加
        var newItem = {
            id: 'sl_' + Date.now(),
            name: name,
            store: document.getElementById('itemStore').value,
            genre: document.getElementById('itemGenre').value,
            deadline: document.getElementById('itemDeadline').value,
            priority: document.getElementById('itemPriority').value,
            stock: document.getElementById('itemStock').value,
            memo: document.getElementById('itemMemo').value.trim(),
            purchased: false,
            createdAt: now,
            updatedAt: now
        };
        items.unshift(newItem);
    }

    saveData();
    closeItemModal();
    renderCurrentView();
}

function togglePurchased(id) {
    var item = items.find(function(i) { return i.id === id; });
    if (item) {
        item.purchased = !item.purchased;
        item.updatedAt = new Date().toISOString();
        saveData();
        renderCurrentView();
    }
}

function deleteItem(id) {
    if (!confirm('このアイテムを削除しますか？')) return;
    items = items.filter(function(i) { return i.id !== id; });
    saveData();
    renderCurrentView();
}

function editItem(id) {
    var item = items.find(function(i) { return i.id === id; });
    if (!item) return;

    editingItemId = id;
    document.getElementById('itemModalTitle').textContent = 'アイテムを編集';
    document.getElementById('editItemId').value = id;
    document.getElementById('itemName').value = item.name;
    document.getElementById('itemStore').value = item.store;
    document.getElementById('itemGenre').value = item.genre;
    document.getElementById('itemDeadline').value = item.deadline;
    document.getElementById('itemPriority').value = item.priority;
    document.getElementById('itemStock').value = item.stock;
    document.getElementById('itemMemo').value = item.memo || '';

    document.getElementById('itemModal').classList.remove('hidden');
}

// ========================================
// モーダル制御
// ========================================

function openItemModal() {
    editingItemId = null;
    document.getElementById('itemModalTitle').textContent = 'アイテムを追加';
    document.getElementById('itemForm').reset();
    document.getElementById('itemPriority').value = '中';
    document.getElementById('itemStock').value = '未購入';
    document.getElementById('itemModal').classList.remove('hidden');
}

function closeItemModal() {
    document.getElementById('itemModal').classList.add('hidden');
    editingItemId = null;
}

function openStoreModal() {
    document.getElementById('newStoreName').value = '';
    document.getElementById('storeModal').classList.remove('hidden');
}

function openGenreModal() {
    document.getElementById('newGenreName').value = '';
    document.getElementById('genreModal').classList.remove('hidden');
}

function addStore() {
    var name = document.getElementById('newStoreName').value.trim();
    if (!name) return;
    if (stores.indexOf(name) === -1) {
        stores.push(name);
        saveData();
        updateStoreSelects();
    }
    document.getElementById('storeModal').classList.add('hidden');
    // 新しく追加した店舗を選択
    document.getElementById('itemStore').value = name;
}

function addGenre() {
    var name = document.getElementById('newGenreName').value.trim();
    if (!name) return;
    if (genres.indexOf(name) === -1) {
        genres.push(name);
        saveData();
        updateGenreSelects();
    }
    document.getElementById('genreModal').classList.add('hidden');
    document.getElementById('itemGenre').value = name;
}

function removeStore(name) {
    if (!confirm('店舗「' + name + '」を削除しますか？')) return;
    stores = stores.filter(function(s) { return s !== name; });
    saveData();
    updateStoreSelects();
    renderSettingsTags();
}

function removeGenre(name) {
    if (!confirm('ジャンル「' + name + '」を削除しますか？')) return;
    genres = genres.filter(function(g) { return g !== name; });
    saveData();
    updateGenreSelects();
    renderSettingsTags();
}

function renderSettingsTags() {
    var storeList = document.getElementById('storeTagList');
    storeList.innerHTML = stores.map(function(s) {
        return '<span class="tag-item">' + escapeHtml(s) +
            '<button class="tag-remove" data-type="store" data-name="' + escapeHtml(s) + '">&times;</button></span>';
    }).join('');

    var genreList = document.getElementById('genreTagList');
    genreList.innerHTML = genres.map(function(g) {
        return '<span class="tag-item">' + escapeHtml(g) +
            '<button class="tag-remove" data-type="genre" data-name="' + escapeHtml(g) + '">&times;</button></span>';
    }).join('');
}

// ========================================
// 設定
// ========================================

function openSettings() {
    document.getElementById('gasUrl').value = gasUrl;
    renderSettingsTags();
    document.getElementById('settingsModal').classList.remove('hidden');
}

function saveGasUrlSetting() {
    gasUrl = document.getElementById('gasUrl').value.trim();
    saveData();
    alert('GAS URLを保存しました。');
}

function exportJson() {
    var data = {
        items: items,
        stores: stores,
        genres: genres,
        exportedAt: new Date().toISOString()
    };
    var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = '購入リスト_' + getToday() + '.json';
    a.click();
    URL.revokeObjectURL(url);
}

function importJson(file) {
    var reader = new FileReader();
    reader.onload = function(e) {
        try {
            var data = JSON.parse(e.target.result);
            if (data.items && Array.isArray(data.items)) {
                var importCount = 0;
                data.items.forEach(function(item) {
                    var exists = items.some(function(i) { return i.id === item.id; });
                    if (!exists) {
                        items.push(item);
                        importCount++;
                    }
                });
                if (data.stores) {
                    data.stores.forEach(function(s) {
                        if (stores.indexOf(s) === -1) stores.push(s);
                    });
                }
                if (data.genres) {
                    data.genres.forEach(function(g) {
                        if (genres.indexOf(g) === -1) genres.push(g);
                    });
                }
                saveData();
                updateStoreSelects();
                updateGenreSelects();
                renderCurrentView();
                renderSettingsTags();
                alert(importCount + '件のアイテムをインポートしました。');
            } else {
                alert('無効なデータ形式です。');
            }
        } catch (err) {
            alert('JSONの解析に失敗しました: ' + err.message);
        }
    };
    reader.readAsText(file);
}

function clearAllData() {
    if (!confirm('すべてのデータを削除しますか？この操作は取り消せません。')) return;
    if (!confirm('本当に削除しますか？')) return;
    items = [];
    stores = DEFAULT_STORES.slice();
    genres = DEFAULT_GENRES.slice();
    saveData();
    updateStoreSelects();
    updateGenreSelects();
    renderCurrentView();
    renderSettingsTags();
    alert('データを全削除しました。');
}

// ========================================
// Google Apps Script 同期
// ========================================

function syncWithGAS() {
    if (!gasUrl) {
        alert('設定画面でGAS URLを入力してください。');
        return;
    }

    var syncBtn = document.getElementById('syncBtn');
    syncBtn.classList.add('syncing');

    // まずサーバーからデータを取得
    fetch(gasUrl + '?action=getAll')
        .then(function(res) { return res.json(); })
        .then(function(serverData) {
            if (serverData.items && Array.isArray(serverData.items)) {
                // サーバーとローカルをマージ（updatedAtベース）
                mergeItems(serverData.items);
            }
            // マージ後のデータをサーバーに送信
            return fetch(gasUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'text/plain' },
                body: JSON.stringify({
                    action: 'sync',
                    items: items,
                    stores: stores,
                    genres: genres
                })
            });
        })
        .then(function(res) { return res.json(); })
        .then(function(result) {
            if (result.success) {
                saveData();
                renderCurrentView();
                alert('同期が完了しました。');
            } else {
                alert('同期エラー: ' + (result.error || '不明なエラー'));
            }
        })
        .catch(function(err) {
            alert('同期に失敗しました: ' + err.message);
        })
        .finally(function() {
            syncBtn.classList.remove('syncing');
        });
}

function mergeItems(serverItems) {
    var localMap = {};
    items.forEach(function(item) {
        localMap[item.id] = item;
    });

    serverItems.forEach(function(serverItem) {
        var localItem = localMap[serverItem.id];
        if (!localItem) {
            // サーバーにのみ存在 → ローカルに追加
            items.push(serverItem);
        } else {
            // 両方に存在 → updatedAtが新しい方を採用
            if (serverItem.updatedAt > localItem.updatedAt) {
                var idx = items.findIndex(function(i) { return i.id === serverItem.id; });
                if (idx !== -1) items[idx] = serverItem;
            }
        }
    });
}

// ========================================
// イベントリスナー
// ========================================

document.addEventListener('DOMContentLoaded', function() {
    loadData();
    initializeUI();

    // タブナビゲーション
    document.querySelectorAll('.tab-btn').forEach(function(btn) {
        btn.addEventListener('click', function() {
            switchView(this.dataset.view);
        });
    });

    // FAB
    document.getElementById('addFab').addEventListener('click', openItemModal);

    // フォーム送信
    document.getElementById('itemForm').addEventListener('submit', handleFormSubmit);
    document.getElementById('cancelItem').addEventListener('click', closeItemModal);

    // 店舗追加
    document.getElementById('addStoreBtn').addEventListener('click', openStoreModal);
    document.getElementById('confirmAddStore').addEventListener('click', addStore);
    document.getElementById('cancelAddStore').addEventListener('click', function() {
        document.getElementById('storeModal').classList.add('hidden');
    });

    // ジャンル追加
    document.getElementById('addGenreBtn').addEventListener('click', openGenreModal);
    document.getElementById('confirmAddGenre').addEventListener('click', addGenre);
    document.getElementById('cancelAddGenre').addEventListener('click', function() {
        document.getElementById('genreModal').classList.add('hidden');
    });

    // フィルター
    ['filterStore', 'filterGenre', 'filterStock', 'searchInput', 'showPurchased'].forEach(function(id) {
        var el = document.getElementById(id);
        el.addEventListener(el.type === 'checkbox' ? 'change' : 'input', renderListView);
    });

    // カレンダーナビゲーション
    document.getElementById('prevMonth').addEventListener('click', function() {
        currentMonth--;
        if (currentMonth < 0) { currentMonth = 11; currentYear--; }
        selectedDate = null;
        document.getElementById('calendarDetail').classList.add('hidden');
        renderCalendarView();
    });

    document.getElementById('nextMonth').addEventListener('click', function() {
        currentMonth++;
        if (currentMonth > 11) { currentMonth = 0; currentYear++; }
        selectedDate = null;
        document.getElementById('calendarDetail').classList.add('hidden');
        renderCalendarView();
    });

    document.getElementById('todayBtn').addEventListener('click', function() {
        var now = new Date();
        currentYear = now.getFullYear();
        currentMonth = now.getMonth();
        selectedDate = getToday();
        renderCalendarView();
        showCalendarDetail(selectedDate);
    });

    // カレンダーセルクリック（イベント委譲）
    document.getElementById('calendarBody').addEventListener('click', function(e) {
        var cell = e.target.closest('.calendar-cell');
        if (cell && cell.dataset.date) {
            showCalendarDetail(cell.dataset.date);
            // セルのselectedクラスを更新
            document.querySelectorAll('.calendar-cell').forEach(function(c) {
                c.classList.toggle('selected', c === cell);
            });
        }
    });

    // アイテムリスト操作（イベント委譲）
    document.addEventListener('click', function(e) {
        if (e.target.classList.contains('item-checkbox')) {
            togglePurchased(e.target.dataset.id);
        } else if (e.target.classList.contains('btn-edit')) {
            editItem(e.target.dataset.id);
        } else if (e.target.classList.contains('btn-delete')) {
            deleteItem(e.target.dataset.id);
        } else if (e.target.classList.contains('tag-remove')) {
            var type = e.target.dataset.type;
            var name = e.target.dataset.name;
            if (type === 'store') removeStore(name);
            else if (type === 'genre') removeGenre(name);
        }
    });

    // モーダル背景クリックで閉じる
    document.querySelectorAll('.modal').forEach(function(modal) {
        modal.addEventListener('click', function(e) {
            if (e.target === modal) {
                modal.classList.add('hidden');
                editingItemId = null;
            }
        });
    });

    // 設定
    document.getElementById('settingsBtn').addEventListener('click', openSettings);
    document.getElementById('closeSettings').addEventListener('click', function() {
        document.getElementById('settingsModal').classList.add('hidden');
    });
    document.getElementById('saveGasUrl').addEventListener('click', saveGasUrlSetting);
    document.getElementById('exportJson').addEventListener('click', exportJson);
    document.getElementById('importJson').addEventListener('click', function() {
        document.getElementById('importJsonFile').click();
    });
    document.getElementById('importJsonFile').addEventListener('change', function(e) {
        if (e.target.files[0]) importJson(e.target.files[0]);
        e.target.value = '';
    });
    document.getElementById('clearData').addEventListener('click', clearAllData);

    // 同期
    document.getElementById('syncBtn').addEventListener('click', syncWithGAS);
});
