"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Save, Settings } from "lucide-react";

export type AppSettings = {
  recommendationMode: "legacy" | "fsd50k";
  datasetPath: string;
  periodicAnalysisEnabled: boolean;
  legacyPrompt: string;
  fsd50kPrompt: string;
};

const DEFAULT_SETTINGS: AppSettings = {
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
あなたは状況に合った最適な環境音・効果音を選定するAIアシスタントです。
提供された「会話などの文字起こしテキスト」と「音声ファイルのリスト（名称）」を元に、
テキストの状況や感情、雰囲気に最も合致する音声をリストから5つ選び、関連度が高い順に並べてください。ただし、話題が複数推定できる場合は、できるだけ新しい話題を優先してください。

【出力形式】
以下のJSON形式のみ、かつ、英語のみで出力してください。理由などは不要です。
{
  "recommendations": ["keyword1", "keyword12", "keyword13", "keyword14", "keyword15"]
}`
};

export default function OptionsPage() {
  const router = useRouter();
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const loaded = localStorage.getItem("transcription-app-settings");
    if (loaded) {
      try {
        setSettings({ ...DEFAULT_SETTINGS, ...JSON.parse(loaded) });
      } catch (e) {
        console.error("Failed to parse settings", e);
      }
    }
  }, []);

  const handleSave = () => {
    localStorage.setItem("transcription-app-settings", JSON.stringify(settings));
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <main className="h-screen w-full bg-gray-50 p-8 font-sans overflow-y-auto">
      <div className="max-w-2xl mx-auto space-y-8">
        <header className="flex items-center gap-4">
          <button
            onClick={() => router.push("/")}
            className="p-2 rounded hover:bg-gray-200 transition text-gray-600"
          >
            <ArrowLeft className="w-6 h-6" />
          </button>
          <h1 className="text-3xl font-bold text-gray-800 flex items-center gap-3">
            <Settings className="w-8 h-8" />
            Settings
          </h1>
        </header>

        <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
          <div className="p-6 space-y-8">
            
            {/* Mode Selection */}
            <section className="space-y-4">
              <h2 className="text-xl font-semibold text-gray-800 border-b pb-2">Audio Recommendation Mode</h2>
              <div className="space-y-4">
                <label className="flex items-start gap-4 p-4 border rounded-lg cursor-pointer hover:bg-gray-50 transition relative">
                  <input
                    type="radio"
                    name="mode"
                    value="legacy"
                    checked={settings.recommendationMode === "legacy"}
                    onChange={(e) => setSettings({ ...settings, recommendationMode: "legacy" })}
                    className="mt-1 w-4 h-4 text-indigo-600 border-gray-300 focus:ring-indigo-500"
                  />
                  <div>
                    <span className="block font-bold text-gray-900">Legacy Mode (Standard)</span>
                    <span className="block text-sm text-gray-500 mt-1">
                      Uses Azure OpenAI to extract keywords and matches against the predefined `audio_data_list.csv`. 
                      Plays audio from `audio/IADS-E`.
                    </span>
                  </div>
                </label>

                <label className="flex items-start gap-4 p-4 border rounded-lg cursor-pointer hover:bg-gray-50 transition relative">
                  <input
                    type="radio"
                    name="mode"
                    value="fsd50k"
                    checked={settings.recommendationMode === "fsd50k"}
                    onChange={(e) => setSettings({ ...settings, recommendationMode: "fsd50k" })}
                    className="mt-1 w-4 h-4 text-indigo-600 border-gray-300 focus:ring-indigo-500"
                  />
                  <div>
                    <span className="block font-bold text-gray-900">FSD50K Embedding Mode (Experimental)</span>
                    <span className="block text-sm text-gray-500 mt-1">
                      Uses **Azure OpenAI Embeddings** (text-3-large) to find semantically similar audio files.
                      Uses `embeddings-cache...json` for search and plays from External SSD.
                    </span>
                  </div>
                </label>
              </div>
            </section>

            {/* Path Configurations (Read only for now or manual edit if needed by API) */}
             <section className="space-y-4">
              <h2 className="text-xl font-semibold text-gray-800 border-b pb-2">Analysis Settings</h2>
              
              <label className="flex items-center justify-between p-4 border rounded-lg hover:bg-gray-50 transition cursor-pointer">
                  <div>
                      <span className="block font-bold text-gray-900">Periodic Auto-Analysis (10s)</span>
                      <span className="block text-sm text-gray-500 mt-1">
                          Automatically analyze conversation every 10 seconds to generate keywords.
                          Disable to save API tokens or reduce distractions.
                      </span>
                  </div>
                  <div className="relative inline-block w-12 h-6 align-middle select-none">
                      <input 
                        type="checkbox" 
                        checked={settings.periodicAnalysisEnabled}
                        onChange={(e) => setSettings({...settings, periodicAnalysisEnabled: e.target.checked})}
                        className="toggle-checkbox absolute block w-6 h-6 rounded-full bg-white border-4 appearance-none cursor-pointer transition-transform duration-200 ease-in-out border-gray-300 checked:translate-x-full checked:border-indigo-600 checked:bg-indigo-600" 
                      />
                      <div className={`toggle-label block overflow-hidden h-6 rounded-full cursor-pointer transition-colors duration-200 ${settings.periodicAnalysisEnabled ? 'bg-indigo-200' : 'bg-gray-300'}`}></div>
                  </div>
                  {/* Fallback standard checkbox if styling gets complex without Tailwind config for toggle */}
                  <input 
                    type="checkbox"
                    className="ml-4 h-6 w-6 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded"
                    checked={settings.periodicAnalysisEnabled}
                    onChange={(e) => setSettings({...settings, periodicAnalysisEnabled: e.target.checked})}
                  />
              </label>

              {/* Legacy Prompt Editor */}
              <div className="space-y-2">
                  <label className="block text-sm font-bold text-gray-700">Legacy Mode System Prompt (Japanese)</label>
                  <textarea 
                    value={settings.legacyPrompt}
                    onChange={(e) => setSettings({...settings, legacyPrompt: e.target.value})}
                    className="w-full h-32 p-3 border border-gray-300 rounded bg-gray-50 text-gray-800 text-sm font-mono whitespace-pre-wrap resize-y focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                    placeholder="Enter system instructions for Legacy Mode..."
                  />
                  <p className="text-xs text-gray-500">
                    Used when Legacy Mode is active. Should instruct the AI to select from the provided list.
                  </p>
              </div>

              {/* FSD50K Prompt Editor */}
              <div className="space-y-2">
                  <label className="block text-sm font-bold text-gray-700">FSD50K Mode System Prompt (English recommended)</label>
                  <textarea 
                    value={settings.fsd50kPrompt}
                    onChange={(e) => setSettings({...settings, fsd50kPrompt: e.target.value})}
                    className="w-full h-32 p-3 border border-gray-300 rounded bg-gray-50 text-gray-800 text-sm font-mono whitespace-pre-wrap resize-y focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                    placeholder="Enter system instructions for FSD50K Mode..."
                  />
                  <p className="text-xs text-gray-500">
                     Used to extract keywords for Embedding Search. <strong>Request English keywords</strong> for better matching with FSD50K labels.
                  </p>
              </div>
            </section>

             <section className="space-y-4">
              <h2 className="text-xl font-semibold text-gray-800 border-b pb-2">Dataset Configuration</h2>
              <div className="space-y-2">
                  <label className="block text-sm font-medium text-gray-700">FSD50K Audio Path (On Server)</label>
                  <input 
                    type="text" 
                    value={settings.datasetPath}
                    // For now, we allow editing, though this effectively changes nothing unless we pass it to API
                    onChange={(e) => setSettings({...settings, datasetPath: e.target.value})}
                    className="w-full p-2 border border-gray-300 rounded bg-gray-50 text-gray-600 font-mono text-sm"
                  />
                  <p className="text-xs text-gray-400">
                    * Ensure this path is accessible by the server (local filesystem).
                  </p>
              </div>
            </section>

          </div>

          <div className="bg-gray-50 p-6 border-t border-gray-200 flex justify-end">
             <button
                onClick={handleSave}
                className="flex items-center gap-2 px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded shadow-sm transition"
             >
                 <Save className="w-5 h-5" />
                 {saved ? "Saved!" : "Save Settings"}
             </button>
          </div>
        </div>
      </div>
    </main>
  );
}
