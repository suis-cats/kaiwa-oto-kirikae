"use client";

import { useState } from "react";
import { ArrowLeft, Terminal, LayoutList, PlayCircle, Wrench } from "lucide-react";
import { useRouter } from "next/navigation";

// Sub-components
import { TestScriptRunner } from "./TestScriptRunner";
import { SystemTestRunner } from "./SystemTestRunner";
import { ManualValidationTools } from "./ManualValidationTools";

type TestTab = "batch" | "suites" | "manual";

export default function TestPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<TestTab>("batch");

  return (
    <main className="h-screen w-full bg-gray-50 font-sans flex flex-col">
       {/* Top Header (Global) */}
       <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between shrink-0 z-10 relative">
          <div className="flex items-center gap-4">
              <button onClick={() => router.push("/")} className="p-2 hover:bg-gray-100 rounded text-gray-600 transition">
                  <ArrowLeft className="w-5 h-5" />
              </button>
              <div>
                  <h1 className="text-xl font-bold text-gray-800 flex items-center gap-2">
                     <Terminal className="w-5 h-5 text-indigo-600" />
                     System Diagnostics
                  </h1>
              </div>
          </div>
      </header>

      <div className="flex-1 flex overflow-hidden">
          {/* Sidebar */}
          <aside className="w-64 bg-white border-r border-gray-200 flex flex-col shrink-0">
             <div className="p-4 space-y-1">
                 <SidebarItem 
                    active={activeTab === "batch"} 
                    onClick={() => setActiveTab("batch")}
                    icon={<LayoutList className="w-4 h-4" />}
                    label="Test Script Execution"
                    description="Batch CSV scenarios"
                 />
                 <SidebarItem 
                    active={activeTab === "suites"} 
                    onClick={() => setActiveTab("suites")}
                    icon={<PlayCircle className="w-4 h-4" />}
                    label="Regular Tests"
                    description="System connectivity suites"
                 />
                 <SidebarItem 
                    active={activeTab === "manual"} 
                    onClick={() => setActiveTab("manual")}
                    icon={<Wrench className="w-4 h-4" />}
                    label="Manual Validation"
                    description="Tools & Cache Monitor"
                 />
             </div>
          </aside>

          {/* Main Content Area */}
          <div className="flex-1 overflow-y-auto bg-gray-50 p-8">
              <div className="max-w-[95%] mx-auto">
                    {activeTab === "batch" && (
                        <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
                            <div className="mb-6">
                                <h2 className="text-2xl font-bold text-gray-800">Test Script Execution</h2>
                                <p className="text-gray-500">Execute batch scenarios from <code>data/test_script.csv</code> against the configured Audio Recommendation API.</p>
                            </div>
                            <TestScriptRunner />
                        </div>
                    )}

                    {activeTab === "suites" && (
                        <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
                             <div className="mb-6">
                                <h2 className="text-2xl font-bold text-gray-800">Regular System Tests</h2>
                                <p className="text-gray-500">Run predefined system test suites to verify API connectivity, latency, and integration.</p>
                            </div>
                            <SystemTestRunner />
                        </div>
                    )}

                    {activeTab === "manual" && (
                        <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
                            <div className="mb-6">
                                <h2 className="text-2xl font-bold text-gray-800">Manual Validation Tools</h2>
                                <p className="text-gray-500">Directly interact with the embedding API and monitor vector cache status.</p>
                            </div>
                            <ManualValidationTools />
                        </div>
                    )}
              </div>
          </div>
      </div>
    </main>
  );
}

function SidebarItem({ 
    active, 
    onClick, 
    icon, 
    label, 
    description 
}: { 
    active: boolean; 
    onClick: () => void; 
    icon: React.ReactNode; 
    label: string; 
    description: string;
}) {
    return (
        <button
            onClick={onClick}
            className={`w-full text-left p-3 rounded-lg flex items-start gap-3 transition-colors ${
                active 
                    ? "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200" 
                    : "text-gray-600 hover:bg-gray-100"
            }`}
        >
            <div className={`mt-0.5 ${active ? "text-indigo-600" : "text-gray-400"}`}>
                {icon}
            </div>
            <div>
                <div className={`font-medium text-sm ${active ? "font-bold" : ""}`}>{label}</div>
                <div className={`text-xs ${active ? "text-indigo-500" : "text-gray-400"}`}>{description}</div>
            </div>
        </button>
    );
}
