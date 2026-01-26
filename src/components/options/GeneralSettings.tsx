import { Sparkles } from "lucide-react";
import { AppSettings } from "./types";

interface GeneralSettingsProps {
  settings: AppSettings;
  setSettings: (settings: AppSettings) => void;
}

export function GeneralSettings({ settings, setSettings }: GeneralSettingsProps) {
  return (
    <div className="space-y-8 animate-in fade-in duration-300">
        <div>
            <h2 className="text-2xl font-bold text-gray-900 mb-1">General Settings</h2>
            <p className="text-gray-500 text-sm">Configure basic application behavior.</p>
        </div>

        <div className="space-y-6">
            <section className="space-y-4">
                <h3 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
                    <Sparkles className="w-4 h-4" /> Recommendation Engine
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <label className={`border-2 rounded-xl p-4 cursor-pointer transition-all ${settings.recommendationMode === 'legacy' ? 'border-indigo-600 bg-indigo-50/50' : 'border-gray-200 hover:border-gray-300'}`}>
                        <input
                            type="radio"
                            name="mode"
                            value="legacy"
                            className="sr-only"
                            checked={settings.recommendationMode === "legacy"}
                            onChange={() => setSettings({ ...settings, recommendationMode: "legacy" })}
                        />
                        <div className="font-bold text-gray-900 mb-1">Legacy Mode</div>
                        <p className="text-xs text-gray-500">
                            Uses defined list (CSV) matching. Plays from predefined folder. Standard behavior.
                        </p>
                    </label>

                    <label className={`border-2 rounded-xl p-4 cursor-pointer transition-all ${settings.recommendationMode === 'fsd50k' ? 'border-indigo-600 bg-indigo-50/50' : 'border-gray-200 hover:border-gray-300'}`}>
                        <input
                          type="radio"
                          name="mode"
                          value="fsd50k"
                          className="sr-only"
                          checked={settings.recommendationMode === "fsd50k"}
                          onChange={() => setSettings({ ...settings, recommendationMode: "fsd50k" })}
                        />
                        <div className="font-bold text-gray-900 mb-1">FSD50K Embeddings</div>
                        <p className="text-xs text-gray-500">
                            Uses Vector Search on FSD50K dataset. Experimental. Requires Azure Embeddings.
                        </p>
                    </label>
                </div>
            </section>

            <section className="space-y-4 pt-6 border-t border-gray-100">
                <div className="flex items-center justify-between">
                    <div>
                        <h3 className="text-lg font-semibold text-gray-800">Periodic Background Analysis</h3>
                        <p className="text-sm text-gray-500">Analyze conversation every 10 seconds.</p>
                    </div>
                    <div className="relative inline-block w-12 h-6 align-middle select-none transition duration-200 ease-in">
                        <input 
                            type="checkbox" 
                            name="toggle" 
                            id="toggle" 
                            checked={settings.periodicAnalysisEnabled}
                            onChange={(e) => setSettings({...settings, periodicAnalysisEnabled: e.target.checked})}
                            className="toggle-checkbox absolute block w-6 h-6 rounded-full bg-white border-4 appearance-none cursor-pointer transition-transform duration-200 ease-in-out border-gray-300 checked:translate-x-full checked:border-indigo-600 checked:bg-indigo-600"
                        />
                        <label htmlFor="toggle" className={`toggle-label block overflow-hidden h-6 rounded-full cursor-pointer transition-colors duration-200 ${settings.periodicAnalysisEnabled ? 'bg-indigo-200' : 'bg-gray-300'}`}></label>
                    </div>
                </div>
            </section>
        </div>
    </div>
  );
}
