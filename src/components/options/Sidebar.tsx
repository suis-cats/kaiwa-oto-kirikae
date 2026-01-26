import { ArrowLeft, Settings, MessageSquare, Database, Monitor, Save } from "lucide-react";
import { useRouter } from "next/navigation";
import { SettingsTab } from "./types";

interface SidebarProps {
  activeTab: SettingsTab;
  setActiveTab: (tab: SettingsTab) => void;
  saved: boolean;
  onSave: () => void;
}

export function Sidebar({ activeTab, setActiveTab, saved, onSave }: SidebarProps) {
  const router = useRouter();

  const SidebarItem = ({ id, label, icon: Icon }: { id: SettingsTab, label: string, icon: any }) => (
    <button
      onClick={() => setActiveTab(id)}
      className={`w-full flex items-center gap-3 px-4 py-3 text-sm font-medium rounded-lg transition-colors ${
        activeTab === id 
          ? "bg-indigo-50 text-indigo-700" 
          : "text-gray-600 hover:bg-gray-50"
      }`}
    >
      <Icon className="w-5 h-5" />
      {label}
    </button>
  );

  return (
    <aside className="w-64 bg-gray-50 border-r border-gray-200 flex flex-col">
      <div className="p-6">
        <button
          onClick={() => router.push("/")}
          className="flex items-center gap-2 text-gray-500 hover:text-gray-800 transition mb-6"
        >
          <ArrowLeft className="w-4 h-4" />
          <span className="text-sm font-bold">Back to App</span>
        </button>
        <h1 className="text-xl font-bold flex items-center gap-2 text-gray-800">
          <Settings className="w-5 h-5" />
          Settings
        </h1>
      </div>
      
      <nav className="flex-1 px-4 space-y-1">
        <SidebarItem id="general" label="General" icon={Monitor} />
        <SidebarItem id="prompts" label="AI Prompts" icon={MessageSquare} />
        <SidebarItem id="advanced" label="Advanced" icon={Database} />
      </nav>

      <div className="p-4 border-t border-gray-200">
          <button
              onClick={onSave}
              className={`w-full py-2.5 px-4 rounded-lg font-bold text-white shadow-sm transition-all flex items-center justify-center gap-2 ${
                  saved ? "bg-green-600" : "bg-indigo-600 hover:bg-indigo-700"
              }`}
          >
              <Save className="w-4 h-4" />
              {saved ? "Saved" : "Save Changes"}
          </button>
      </div>
    </aside>
  );
}
