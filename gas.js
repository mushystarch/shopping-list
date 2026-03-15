// ========================================
// Google Apps Script - 購入リストアプリ用
// ========================================
//
// 【セットアップ手順】
// 1. Google スプレッドシートを新規作成し、URLからIDをコピー
//    例: https://docs.google.com/spreadsheets/d/【このID】/edit
// 2. https://script.google.com にアクセス
// 3. 「新しいプロジェクト」をクリック
// 4. 既存のコードを全削除し、このファイルの内容を貼り付け
// 5. ★ 下の SPREADSHEET_ID を自分のスプレッドシートIDに書き換える ★
// 6. 「デプロイ」→「新しいデプロイ」→種類「ウェブアプリ」を選択
//    - 実行ユーザー: 自分
//    - アクセスできるユーザー: 全員
// 7. 初回は権限の承認が必要:
//    - 「詳細」→「[プロジェクト名]（安全ではないページ）に移動」→「許可」
// 8. デプロイ後に表示されるURLをアプリの設定画面に入力
//
// 【注意】
// - コードを変更した場合は「新しいデプロイ」で再デプロイが必要
// - 「デプロイを管理」からの更新では反映されないことがあります
//

// ★★★ ここに自分のスプレッドシートIDを入力 ★★★
var SPREADSHEET_ID = '123Fy3OxQsKMt9vSUobk_Lvdwky-hqqEHYuBzlKw1Uuo';

// シートの設定
var SHEET_NAME = 'items';
var HEADER_ROW = ['id', 'name', 'store', 'genre', 'deadline', 'memo', 'priority', 'purchased', 'stock', 'createdAt', 'updatedAt'];

/**
 * スプレッドシートをIDで取得
 */
function getSpreadsheet() {
    return SpreadsheetApp.openById(SPREADSHEET_ID);
}

/**
 * スプレッドシートとシートを取得（なければ作成）
 */
function getOrCreateSheet() {
    var ss = getSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_NAME);

    if (!sheet) {
        sheet = ss.insertSheet(SHEET_NAME);
        // ヘッダー行を設定
        sheet.getRange(1, 1, 1, HEADER_ROW.length).setValues([HEADER_ROW]);
        sheet.getRange(1, 1, 1, HEADER_ROW.length).setFontWeight('bold');
        sheet.setFrozenRows(1);
    }

    return sheet;
}

/**
 * シートの全データをJSON配列として取得
 */
function getAllItems() {
    var sheet = getOrCreateSheet();
    var lastRow = sheet.getLastRow();

    if (lastRow <= 1) {
        return [];
    }

    var data = sheet.getRange(2, 1, lastRow - 1, HEADER_ROW.length).getValues();
    var items = [];

    data.forEach(function(row) {
        if (!row[0]) return; // idが空の行はスキップ

        items.push({
            id: String(row[0]),
            name: String(row[1]),
            store: String(row[2]),
            genre: String(row[3]),
            deadline: String(row[4]),
            memo: String(row[5]),
            priority: String(row[6]),
            purchased: row[7] === true || row[7] === 'true',
            stock: String(row[8]),
            createdAt: String(row[9]),
            updatedAt: String(row[10])
        });
    });

    return items;
}

/**
 * アイテムをシートに書き込み（全置換方式）
 */
function writeAllItems(items) {
    var sheet = getOrCreateSheet();

    // 既存データをクリア（ヘッダー行は残す）
    var lastRow = sheet.getLastRow();
    if (lastRow > 1) {
        sheet.getRange(2, 1, lastRow - 1, HEADER_ROW.length).clearContent();
    }

    if (items.length === 0) return;

    // データを2次元配列に変換
    var rows = items.map(function(item) {
        return [
            item.id || '',
            item.name || '',
            item.store || '',
            item.genre || '',
            item.deadline || '',
            item.memo || '',
            item.priority || '中',
            item.purchased ? 'true' : 'false',
            item.stock || '未購入',
            item.createdAt || '',
            item.updatedAt || ''
        ];
    });

    sheet.getRange(2, 1, rows.length, HEADER_ROW.length).setValues(rows);
}

/**
 * クライアントのデータとサーバーのデータをマージ
 * updatedAt タイムスタンプを比較し、新しい方を採用
 */
function mergeItems(clientItems, serverItems) {
    var mergedMap = {};

    // まずサーバーのデータをマップに入れる
    serverItems.forEach(function(item) {
        mergedMap[item.id] = item;
    });

    // クライアントのデータでマージ
    clientItems.forEach(function(clientItem) {
        var serverItem = mergedMap[clientItem.id];
        if (!serverItem) {
            // クライアントにのみ存在 → 追加
            mergedMap[clientItem.id] = clientItem;
        } else {
            // 両方に存在 → updatedAtが新しい方を採用
            if (clientItem.updatedAt > serverItem.updatedAt) {
                mergedMap[clientItem.id] = clientItem;
            }
        }
    });

    // マップを配列に変換
    var result = [];
    for (var key in mergedMap) {
        result.push(mergedMap[key]);
    }

    return result;
}

/**
 * GETリクエスト処理
 */
function doGet(e) {
    var action = e.parameter.action || 'getAll';
    var result;

    try {
        if (action === 'getAll') {
            var items = getAllItems();
            result = { success: true, items: items };
        } else {
            result = { success: false, error: '不明なアクション: ' + action };
        }
    } catch (err) {
        result = { success: false, error: err.message };
    }

    return ContentService.createTextOutput(JSON.stringify(result))
        .setMimeType(ContentService.MimeType.JSON);
}

/**
 * POSTリクエスト処理
 */
function doPost(e) {
    var result;

    try {
        var payload = JSON.parse(e.postData.contents);
        var action = payload.action || 'sync';

        if (action === 'sync') {
            var clientItems = payload.items || [];
            var serverItems = getAllItems();

            // マージ処理
            var merged = mergeItems(clientItems, serverItems);

            // シートに書き込み
            writeAllItems(merged);

            // 店舗・ジャンルもスプレッドシートに保存（metaシート）
            if (payload.stores || payload.genres) {
                saveMetaData(payload.stores, payload.genres);
            }

            result = { success: true, items: merged, message: merged.length + '件のアイテムを同期しました。' };
        } else {
            result = { success: false, error: '不明なアクション: ' + action };
        }
    } catch (err) {
        result = { success: false, error: err.message };
    }

    return ContentService.createTextOutput(JSON.stringify(result))
        .setMimeType(ContentService.MimeType.JSON);
}

/**
 * メタデータ（店舗・ジャンル）をmetaシートに保存
 */
function saveMetaData(stores, genres) {
    var ss = getSpreadsheet();
    var metaSheet = ss.getSheetByName('meta');

    if (!metaSheet) {
        metaSheet = ss.insertSheet('meta');
        metaSheet.getRange(1, 1).setValue('stores');
        metaSheet.getRange(1, 2).setValue('genres');
        metaSheet.getRange(1, 1, 1, 2).setFontWeight('bold');
    }

    // 既存データクリア
    var lastRow = metaSheet.getLastRow();
    if (lastRow > 1) {
        metaSheet.getRange(2, 1, lastRow - 1, 2).clearContent();
    }

    var maxLen = Math.max((stores || []).length, (genres || []).length);
    if (maxLen === 0) return;

    var rows = [];
    for (var i = 0; i < maxLen; i++) {
        rows.push([
            (stores && stores[i]) || '',
            (genres && genres[i]) || ''
        ]);
    }

    metaSheet.getRange(2, 1, rows.length, 2).setValues(rows);
}
