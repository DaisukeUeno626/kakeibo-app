# ちいさな家計簿

AIとの連携を前提にした家計簿アプリです。Google Apps ScriptとGoogleスプレッドシートで動き、AIに支出の相談や振り返りをしてもらう使い方を想定しています。

## 構成

- `sync/Code.gs` — スプレッドシートへの保存・読み込み・削除
- `sync/Index.html` — 同期版の画面
- `browser/index.html` — ブラウザ内に保存する旧版

## 使い方

1. スプレッドシートを用意し、そのIDを `sync/Code.gs` の `SPREADSHEET_ID` に設定します
2. Apps Scriptプロジェクトに `Code.gs` と `Index.html` を追加します
3. ウェブアプリとしてデプロイします（実行ユーザー「自分」、アクセス「自分のみ」）
