import { AppSettings } from "./types";

interface PromptSettingsProps {
  settings: AppSettings;
  setSettings: (settings: AppSettings) => void;
}

export function PromptSettings({ settings, setSettings }: PromptSettingsProps) {
  return (
    <div className="space-y-8 animate-in fade-in duration-300">
        <div>
            <h2 className="text-2xl font-bold text-gray-900 mb-1">System Prompts</h2>
            <p className="text-gray-500 text-sm">Customize how the AI interprets context and generates keywords.</p>
        </div>

        <div className="space-y-8">
             {/* Periodic Analysis Prompt */}
            <div className="space-y-2">
                 <label className="text-sm font-bold text-gray-700 flex justify-between">
                    <span>Periodic Analysis (10s Interval)</span>
                    <span className="text-xs font-normal text-gray-400">Used for background context checks</span>
                 </label>
                 <textarea 
                    value={settings.periodicAnalysisPrompt}
                    onChange={(e) => setSettings({...settings, periodicAnalysisPrompt: e.target.value})}
                    className="w-full h-32 p-3 text-sm font-mono border border-gray-300 rounded-lg bg-gray-50 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition"
                    placeholder="Enter prompt for periodic analysis..."
                 />
            </div>

             {/* Legacy Prompt */}
            <div className="space-y-2">
                 <label className="text-sm font-bold text-gray-700 flex justify-between">
                    <span>Legacy Recommendation Mode</span>
                    <span className="text-xs font-normal text-gray-400">Used when Legacy Mode is active</span>
                 </label>
                 <textarea 
                    value={settings.legacyPrompt}
                    onChange={(e) => setSettings({...settings, legacyPrompt: e.target.value})}
                    className="w-full h-32 p-3 text-sm font-mono border border-gray-300 rounded-lg bg-gray-50 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition"
                 />
            </div>

             {/* FSD50K Prompt */}
            <div className="space-y-2">
                 <label className="text-sm font-bold text-gray-700 flex justify-between">
                    <span>FSD50K Embedding Mode</span>
                    <span className="text-xs font-normal text-gray-400">Used for Vector Search keywords</span>
                 </label>
                 <textarea 
                    value={settings.fsd50kPrompt}
                    onChange={(e) => setSettings({...settings, fsd50kPrompt: e.target.value})}
                    className="w-full h-32 p-3 text-sm font-mono border border-gray-300 rounded-lg bg-gray-50 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition"
                 />
                 <p className="text-xs text-amber-600 bg-amber-50 p-2 rounded">
                    ⚠️ <strong>Note:</strong> FSD50K model works best with English keywords. Please instruct the AI to output JSON with English keywords.
                 </p>
            </div>
        </div>
    </div>
  );
}
