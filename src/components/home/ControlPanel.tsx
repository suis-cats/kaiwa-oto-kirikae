import { PromptManager, PromptData } from "@/components/PromptManager";
import { Loader2, Music } from "lucide-react";
import { ProcessTable, ProcessLog } from "@/components/ProcessTable";
import { AnalysisEntry } from "@/components/AnalysisLog";

interface ControlPanelProps {
    isAnalyzing: boolean;
    hasContext: boolean;
    audioLogs: ProcessLog[];
    analysisLogs: AnalysisEntry[];
    setActivePrompt: (data: PromptData | null) => void;
    handleRecommendAudio: () => void;
    handleReplay: (log: ProcessLog) => void;
    theme: string;
    setTheme: (theme: string) => void;
}

export function ControlPanel({ 
    isAnalyzing, 
    hasContext, 
    audioLogs, 
    analysisLogs, 
    setActivePrompt, 
    handleRecommendAudio, 
    handleReplay,
    theme,
    setTheme
}: ControlPanelProps) {
    return (
        <div className="flex-1 min-w-0 flex flex-col gap-4 min-h-0">
             {/* Prompt Manager (Top) */}
             <div className="shrink-0 z-20 space-y-2">
                <PromptManager onPromptSelect={setActivePrompt} />

                {/* Theme Input */}
                <div className="flex flex-col gap-1">
                    <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Search Theme (Optional)</label>
                    <input 
                        type="text" 
                        value={theme}
                        onChange={(e) => setTheme(e.target.value)}
                        placeholder="e.g. Sadness, Morning, Energetic..."
                        className="w-full px-3 py-2 text-sm border border-gray-300 rounded focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                    />
                </div>
                
                <button
                    onClick={handleRecommendAudio}
                    disabled={isAnalyzing || !hasContext}
                    className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded shadow-sm flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed transition"
                >
                    {isAnalyzing ? (
                       <div className="flex flex-col items-center">
                           <span className="flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Processing...</span>
                           <span className="text-[10px] font-normal opacity-80 animate-pulse">(Initial load may take ~1-2 mins)</span>
                       </div>
                    ) : (
                        <><Music className="w-5 h-5" /> Recommend & Play Audio</>
                    )}
                </button>
             </div>
    
             {/* Audio Logs (Detailed Process Table) */}
             <div className="flex-1 min-h-[40%] flex flex-col bg-gray-50 rounded border border-gray-200 overflow-hidden">
                 <div className="bg-indigo-50 px-3 py-2 border-b border-indigo-100 font-bold text-indigo-900 text-sm flex justify-between items-center">
                     <span>Audio Recommendation History</span>
                     <span className="text-xs bg-white px-2 py-0.5 rounded shadow-sm text-indigo-500">{audioLogs.length} Events</span>
                 </div>
                 <div className="overflow-y-auto p-2 space-y-2 flex-1">
                     {audioLogs.map((log, i) => (
                         <ProcessTable 
                             key={log.id} 
                             log={log} 
                             onReplay={handleReplay} 
                             isLatest={i === 0}
                         />
                     ))}
                     {audioLogs.length === 0 && (
                         <p className="text-center text-gray-400 text-xs mt-10">No recommendations yet.</p>
                     )}
                 </div>
             </div>
    
             {/* Periodic Analysis Log (Bottom) */}
             <div className="h-[200px] shrink-0 flex flex-col gap-2 overflow-hidden">
                <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wider shrink-0">定期的に話題をLLMが認識</h3>
                <div className="flex-1 overflow-y-auto space-y-3 pr-1 bg-white p-2 rounded border border-gray-200 shadow-inner">
                    {analysisLogs.slice().reverse().map((log) => (
                        <div key={log.id} className="p-2 rounded border bg-blue-50 border-blue-100">
                            <span className="text-[10px] font-mono text-blue-400 block mb-0.5">{log.timestamp}</span>
                            <p className="text-xs text-gray-800 whitespace-pre-wrap">{log.content}</p>
                        </div>
                    ))}
                    {analysisLogs.length === 0 && <p className="text-gray-400 text-xs italic text-center py-4">Waiting for analysis...</p>}
                </div>
             </div>
          </div>
    );
}
