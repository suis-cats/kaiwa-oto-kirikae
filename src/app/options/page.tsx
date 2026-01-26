"use client";

import { useState, useEffect } from "react";
import { AppSettings, DEFAULT_SETTINGS, SettingsTab } from "@/components/options/types";
import { Sidebar } from "@/components/options/Sidebar";
import { GeneralSettings } from "@/components/options/GeneralSettings";
import { PromptSettings } from "@/components/options/PromptSettings";
import { AdvancedSettings } from "@/components/options/AdvancedSettings";

export default function OptionsPage() {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [activeTab, setActiveTab] = useState<SettingsTab>("general");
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
    <main className="h-screen w-full bg-white flex overflow-hidden font-sans text-gray-900">
      {/* Sidebar navigation */}
      <Sidebar 
        activeTab={activeTab} 
        setActiveTab={setActiveTab} 
        saved={saved} 
        onSave={handleSave} 
      />

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto bg-white">
        <div className="max-w-3xl mx-auto py-10 px-8">
            
            {activeTab === "general" && (
                <GeneralSettings settings={settings} setSettings={setSettings} />
            )}

            {activeTab === "prompts" && (
                <PromptSettings settings={settings} setSettings={setSettings} />
            )}

            {activeTab === "advanced" && (
                <AdvancedSettings settings={settings} setSettings={setSettings} />
            )}

        </div>
      </div>
    </main>
  );
}
