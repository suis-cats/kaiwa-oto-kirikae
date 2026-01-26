import { AppSettings } from "./types";

interface AdvancedSettingsProps {
  settings: AppSettings;
  setSettings: (settings: AppSettings) => void;
}

export function AdvancedSettings({ settings, setSettings }: AdvancedSettingsProps) {
  return (
    <div className="space-y-8 animate-in fade-in duration-300">
        <div>
            <h2 className="text-2xl font-bold text-gray-900 mb-1">Advanced Configuration</h2>
            <p className="text-gray-500 text-sm">System paths and developer settings.</p>
        </div>

        <div className="space-y-6">
            <div className="space-y-2">
                 <label className="block text-sm font-bold text-gray-700">FSD50K Audio Path</label>
                 <input 
                    type="text"
                    value={settings.datasetPath}
                    onChange={(e) => setSettings({...settings, datasetPath: e.target.value})}
                    className="w-full p-2.5 bg-gray-50 border border-gray-300 rounded-lg text-sm font-mono text-gray-600 focus:ring-2 focus:ring-indigo-500 outline-none"
                 />
                 <p className="text-xs text-gray-400">
                    This path must be accessible by the server process (local filesystem).
                 </p>
            </div>
        </div>
    </div>
  );
}
