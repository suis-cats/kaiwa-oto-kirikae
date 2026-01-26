export type AppSettings = {
  recommendationMode: "legacy" | "fsd50k";
  datasetPath: string;
  periodicAnalysisEnabled: boolean;
  legacyPrompt: string;
  fsd50kPrompt: string;
  periodicAnalysisPrompt: string;
};

export const DEFAULT_SETTINGS: AppSettings = {
  recommendationMode: "legacy",
  datasetPath: "/Volumes/SSD2TB/土田_研究/audio/FSD50K.dev_audio",
  periodicAnalysisEnabled: true,
  legacyPrompt: `【指示】
あなたは状況に合った最適な環境音・効果音を選定するAIアシスタントです。
提供された「会話などの文字起こしテキスト」と「音声ファイルのリスト（名称）」を元に、
テキストの状況や感情、雰囲気に最も合致する音声をリストから5つ選び、関連度が高い順に並べてください。

【出力形式】
以下のJSON形式のみで出力してください。理由などは不要です。
{
  "recommendations": ["音声名1", "音声名2", "音声名3", "音声名4", "音声名5"]
}`,
  fsd50kPrompt: `【指示】
あなたは環境音や効果音を検索・選定するための検索キーワードを生成するAIアシスタントです。
入力された「会話や独り言のテキスト」の状況・感情・雰囲気に最も合致するBGM/効果音検索用キーワードを作成してください。

【抽出ルール】
1. テキストの主な主題、感情、シーンを特定してください。
2. 話題が複数ある場合は、**最新の話題（テキストの後半）を優先**してください。
3. キーワードは**必ず英語**で出力してください（FSD50Kデータセット検索のため）。
4. キーワードは**5つ**生成してください。
5. 各キーワードは1〜2単語の短いフレーズにしてください。
6. 固有名詞ではなく、音響的で汎用的な単語を使用してください（例: "Cafe ambience", "Rain", "Upbeat Jazz"）。
7. 以下のJSON形式のみで出力してください。説明や前置きは不要です。

【出力形式】
{
  "keywords": ["keyword1", "keyword2", "keyword3", "keyword4", "keyword5"]
}`,
  periodicAnalysisPrompt: `
【指示】
あなたは会話の内容を分析するAIアシスタントです。
ユーザーから提供された会話テキストを読み、重要なキーワードを重要度順に上位5つ抽出してください。

回答は必ず以下のJSON形式のみで行ってください。それ以外の文章は含めないでください。
{
  "keywords": ["キーワード1", "キーワード2", "キーワード3", "キーワード4", "キーワード5"]
}
`
};

export type SettingsTab = "general" | "prompts" | "advanced";
