# Transcription App / Conversation Analysis Research

会話内容と環境に基づく音の自動選定による話題転換支援システムのフロントエンド／バックエンド（Next.js App Router）です。
音声入力 → 会話ログ蓄積 → LLMでのキーワード抽出 → 中関連音の選定 → 音源検索 → 再生、という流れを一画面で扱います。

## Screenshots

![Home screen](docs/screenshots/home.png)

![History screen](docs/screenshots/history.png)

## Features

- リアルタイム音声認識（Web Speech API）
- 会話ログの保存／履歴管理
- Azure OpenAI を使ったキーワード抽出・分析
- 中関連音（0.3 <= score < 0.4）によるフィルタリング
- FSD50k メタデータのベクトル検索による音源選定
- 推薦結果の再生・再生履歴

## Quick Start

### 1. 依存関係のインストール

```bash
npm install
```

### 2. 環境変数の設定

`.env.local.example` を `.env.local` にコピーし、Azure OpenAI の情報を設定します。

```ini
AZURE_OPENAI_API_KEY=...
AZURE_OPENAI_ENDPOINT=...
AZURE_OPENAI_DEPLOYMENT_NAME=...
```

### 3. データセットの準備

- `data/audio_data_list.csv` が存在する必要があります。
- 音声ファイルは `audio/` 以下に配置してください。

### 4. 起動

```bash
npm run dev
```

ブラウザで `http://localhost:3000` を開きます。

## 使い方

1. **SEARCH THEME** にテーマを入力します（例: `夏`, `雨の日`, `集中`).
2. **Start Rec** で録音開始（ブラウザのマイク許可が必要）。
3. 会話が蓄積されると **Recommend & Play Audio** が有効になります。
4. 推薦結果は右側の **Audio Recommendation History** に表示され、下部のプレイヤーで再生されます。
5. **End Session** で履歴ページへ移動し、過去セッションを確認・再利用できます。

## 設定ページ

`/options` で以下を編集できます。

- 解析プロンプト
- 定期分析の有効化
- 高度なデバッグ設定

## 履歴ページ

`/history` で過去セッションを一覧・編集できます。

- タイトル編集
- JSONエクスポート
- Result View での再表示

## テスト／デバッグ

`/test` にシステム診断ページがあります。

- テストスクリプト実行
- 接続テスト
- 手動検証ツール

## 技術スタック

- **Framework**: Next.js 16 (React 19)
- **LLM**: Azure OpenAI Service
- **Embedding**: text-embedding-3-large
- **Dataset**: FSD50k
- **Vector Search**: In-memory Cosine Similarity

## 注意事項

- Web Speech API はブラウザ依存です（Chrome 推奨）。
- マイク権限が必要です。
- 音声データとメタデータが未配置の場合、推薦処理が失敗します。
