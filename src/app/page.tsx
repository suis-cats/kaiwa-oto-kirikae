"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { useSpeechRecognition } from "@/hooks/useSpeechRecognition";
import { TranscriptionView, LogEntry } from "@/components/TranscriptionView";
import { AnalysisLog, AnalysisEntry } from "@/components/AnalysisLog";
import { PromptManager, PromptData } from "@/components/PromptManager";
import { Mic, MicOff, RotateCcw, Clock, Music, Settings, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useRouter } from "next/navigation";

export default function Home() {
  const [transcriptionLogs, setTranscriptionLogs] = useState<LogEntry[]>([]);
  const [analysisLogs, setAnalysisLogs] = useState<AnalysisEntry[]>([]);
  const [audioLogs, setAudioLogs] = useState<any[]>([]); // New State for Audio
  const [interimText, setInterimText] = useState("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  
  // Prompt State
  const [activePrompt, setActivePrompt] = useState<PromptData | null>(null);
  
  const textBufferRef = useRef<string>("");
  const autoStartRef = useRef<boolean>(false);

  const handleResult = useCallback((text: string) => {
    const timestamp = new Date().toLocaleTimeString("ja-JP");
    const newEntry = {
      id: crypto.randomUUID(),
      timestamp,
      text,
    };
    setTranscriptionLogs((prev) => [...prev, newEntry]);
    textBufferRef.current += " " + text;
    setInterimText(""); 
  }, []);

  const handleInterimResult = useCallback((text: string) => {
    setInterimText(text);
  }, []);

  const { isListening, error, startListening, stopListening, resetRecognition } = useSpeechRecognition({
    onResult: handleResult,
    onInterimResult: handleInterimResult,
  });

  const router = useRouter();

  const sessionIdRef = useRef<string>("");
  // Initialize ID on client only ensures consistent ID for session lifetime
  useEffect(() => {
      sessionIdRef.current = crypto.randomUUID();
  }, []);

  const handleReset = () => {
    if (confirm("Reset current session logs? This will start a NEW session locally.")) {
        resetRecognition();
        
        setTranscriptionLogs([]);
        setAnalysisLogs([]);
        setAudioLogs([]);
        setInterimText("");
        textBufferRef.current = "";
        
        // Generate new session ID for the fresh start
        sessionIdRef.current = crypto.randomUUID();
    }
  };

  // Auto-Save Effect
  useEffect(() => {
      // Don't save empty sessions
      if (transcriptionLogs.length === 0 && analysisLogs.length === 0 && audioLogs.length === 0) return;
      if (!sessionIdRef.current) return;

      const sessionData = {
          id: sessionIdRef.current,
          title: transcriptionLogs[0]?.text.slice(0, 30) + (transcriptionLogs[0]?.text.length > 30 ? "..." : "") || "Untitled Session",
          startTime: transcriptionLogs[0]?.timestamp || new Date().toLocaleTimeString(),
          endTime: new Date().toLocaleTimeString(),
          date: new Date().toLocaleDateString(),
          transcriptionLogs,
          analysisLogs,
          audioLogs
      };

      try {
        const savedHistory = localStorage.getItem("transcription-app-history");
        const history = savedHistory ? JSON.parse(savedHistory) : [];
        
        const existingIndex = history.findIndex((h: any) => h.id === sessionIdRef.current);
        
        let newHistory;
        if (existingIndex >= 0) {
            // Update existing entry
            history[existingIndex] = sessionData;
            newHistory = history;
        } else {
            // Create new entry
            newHistory = [sessionData, ...history];
        }
        
        localStorage.setItem("transcription-app-history", JSON.stringify(newHistory));
      } catch (e) {
        console.error("Auto-save failed", e);
      }
  }, [transcriptionLogs, analysisLogs, audioLogs]); // Run whenever data changes

  const handleEndSession = () => {
      // Since auto-save is active, we just confirm and navigate.
      if (transcriptionLogs.length === 0 && analysisLogs.length === 0 && audioLogs.length === 0) {
        router.push("/history");
        return;
      }
      
      // Optional: Just stop listening before leaving
      resetRecognition();
      router.push("/history");
  };

  // Debug Info State
  const [debugInfo, setDebugInfo] = useState<{
      id: string;
      status: 'idle' | 'running' | 'success' | 'error';
      steps: { name: string; status: 'pending'|'success'|'error'; detail?: string; time?: number }[];
      details?: any;
      error?: string;
  } | null>(null);

  // Audio Recommendation Logic
  const handleRecommendAudio = async () => {
      const fullHistory = transcriptionLogs.map(log => log.text).join(" ");
      const combinedContext = (fullHistory + " " + interimText).trim();

      if (!combinedContext.trim()) {
          alert("No conversation context to analyze.");
          return;
      }

      setIsAnalyzing(true);
      const pressTime = Date.now();
      
      // Initialize Detailed Steps
      // We will update these progressively
      const initialSteps = [
          { name: "1. User Input", status: 'success' as const, detail: `"${combinedContext.slice(0, 30)}..." (${combinedContext.length} chars)` },
          { name: "2. System Prompt", status: 'pending' as const, detail: "Loading..." },
          { name: "3. GPT Analysis", status: 'pending' as const, detail: "Generating keyword..." },
          { name: "4. Keyword Output", status: 'pending' as const, detail: "Waiting..." },
          { name: "5. Embedding Input", status: 'pending' as const, detail: "Waiting..." },
          { name: "6. Embedding Search", status: 'pending' as const, detail: "Waiting..." },
          { name: "7. Selected Audio", status: 'pending' as const, detail: "Waiting..." },
          { name: "8. Audio Playback", status: 'pending' as const, detail: "Waiting..." },
      ];

      setDebugInfo({
          id: crypto.randomUUID(),
          status: 'running',
          steps: initialSteps
      });

      try {
          // 1. Get Recommendation
          let apiEndpoint = "/api/recommend-audio";
          let systemPrompt = undefined;

          try {
              const settings = JSON.parse(localStorage.getItem("transcription-app-settings") || "{}");
              if (settings.recommendationMode === "fsd50k") {
                  apiEndpoint = "/api/recommend-audio-embedding";
                  systemPrompt = settings.fsd50kPrompt;
              } else {
                  systemPrompt = settings.legacyPrompt;
              }
          } catch(e) { console.error("Error reading settings", e); }

          const recRes = await fetch(apiEndpoint, {
              method: "POST",
              body: JSON.stringify({ 
                  text: combinedContext,
                  systemPrompt: systemPrompt
              }),
              headers: { "Content-Type": "application/json" }
          });
          
          const responseArrivedTime = Date.now();
          const apiLatency = responseArrivedTime - pressTime;
          const json = await recRes.json();

          if (!recRes.ok) throw new Error(json.error || json.message || "Recommendation failed");
          
          const recData = json;
          const keyword = recData.extractedKeyword || "N/A";
          const llmResponseSummary = (recData.rawLlmResponse || "").slice(0, 50) + "...";
          const topAudio = recData.recommendations?.[0];

          setDebugInfo(prev => {
              if (!prev) return null;
              const newSteps = [...prev.steps];
              
              // 1. System Prompt (Update with actual used prompt snippet)
              newSteps[1] = { name: "System Prompt", status: 'success', detail: (systemPrompt || "Default").slice(0, 30) + "..." };

              // 3. GPT Analysis
              newSteps[2] = { name: "3. GPT Analysis", status: 'success', detail: `API Call (${recData.modelName || 'Unknown'})`, time: recData.llmLatency };
              
              // 4. Keyword Output
              newSteps[3] = { name: "4. Keyword Output", status: 'success', detail: `"${keyword}"` };
              
              // 5. Embedding Input
              newSteps[4] = { name: "5. Embedding Input", status: 'success', detail: `"${keyword}"` };
              
              // 6. Embedding Search
              const searchTimeApprox = Math.max(0, apiLatency - (recData.llmLatency || 0));
              newSteps[5] = { name: "6. Embedding Search", status: 'success', detail: `Score: ${topAudio?.score?.toFixed(4) ?? 'N/A'}`, time: searchTimeApprox };
              
              // 7. Selected Audio
              if (topAudio) {
                 newSteps[6] = { name: "7. Selected Audio", status: 'success', detail: `${topAudio.name} (ID: ${topAudio.file_title})` };
              } else {
                 newSteps[6] = { name: "7. Selected Audio", status: 'error', detail: "No recommendation found" };
              }
              
              // 8. Playback - Loading
              newSteps[7] = { name: "8. Audio Playback", status: 'pending', detail: "Loading audio stream..." };

              return { ...prev, steps: newSteps };
          });

          
          if (topAudio && topAudio.file_title) {
              // 2. Play Audio
              const audioUrl = `/api/serve-audio?file=${topAudio.file_title}`;
              const audio = new Audio(audioUrl);
              
              await audio.play();
              
              const soundStartTime = Date.now();
              const playbackLatency = soundStartTime - responseArrivedTime;

              // Update Playback Status to Success
              setDebugInfo(prev => {
                  if (!prev) return null;
                  const newSteps = [...prev.steps];
                  newSteps[7] = { name: "8. Audio Playback", status: 'success', detail: "Playing", time: playbackLatency };
                  return { ...prev, status: 'success', steps: newSteps };
              });

              // Log ...
              const timestamp = new Date().toLocaleTimeString("ja-JP");
              setAudioLogs(prev => [{
                  id: crypto.randomUUID(),
                  timestamp,
                  input: combinedContext.slice(0, 50) + "...",
                  name: topAudio.name,
                  file_title: topAudio.file_title,
                  timings: {
                      llmLatency: recData.llmLatency,
                      apiTurnaround: apiLatency, 
                      totalLatency: soundStartTime - pressTime 
                  },
                  type: 'audio'
              }, ...prev]);

          } else {
              setDebugInfo(prev => prev ? { ...prev, status: 'error', error: "No audio recommended" } : null);
              alert("No suitable audio found.");
          }

      } catch (e: any) {
          console.error("Audio recommendation error", e);
          setDebugInfo(prev => prev ? { 
              ...prev, 
              status: 'error', 
              error: e.message || e.toString(),
              steps: prev.steps.map(s => s.status === 'pending' ? { ...s, status: 'error', detail: 'Aborted' } : s)
          } : null);
          alert(`Failed to recommend audio: ${e.message}`);
      } finally {
          setIsAnalyzing(false);
      }
  };

  // Periodic Analysis Logic
    useEffect(() => {
    if (!isListening) return;
    const checkSettings = () => {
        try {
            const settings = JSON.parse(localStorage.getItem("transcription-app-settings") || "{}");
            return settings.periodicAnalysisEnabled !== false; 
        } catch { return true; }
    };

    const intervalId = setInterval(async () => {
      if (!checkSettings()) return; 
      const currentBuffer = textBufferRef.current.trim();
      if (currentBuffer.length === 0) return;
      
      // Periodic logic kept simple, does not update debug table to avoid spam
      const textToAnalyze = currentBuffer;
      textBufferRef.current = ""; 
      if (textToAnalyze.length < 5) return; 

      setIsAnalyzing(true);
      try {
        const res = await fetch("/api/analyze", {
          method: "POST",
          body: JSON.stringify({ text: textToAnalyze, prompt: activePrompt?.content }),
          headers: { "Content-Type": "application/json" },
        });
        if (res.ok) {
            const data = await res.json();
            setAnalysisLogs(prev => [...prev, {
                id: crypto.randomUUID(),
                timestamp: new Date().toLocaleTimeString("ja-JP"),
                content: data.result
            }]);
        }
      } catch (e) { console.error("Analysis failed", e); } 
      finally { setIsAnalyzing(false); }
    }, 10000); 

    return () => clearInterval(intervalId);
  }, [isListening, activePrompt]); 

  return (
    <main className="flex flex-col h-screen w-full bg-gray-100 text-gray-900 font-sans p-4 gap-4 overflow-hidden">
      
      {/* Header */}
      <header className="flex justify-between items-center bg-white border border-gray-300 p-4 rounded-md shadow-sm shrink-0">
         <div>
            <h1 className="text-xl font-bold text-gray-800">
               Conversation Analysis Research
            </h1>
            <p className="text-xs text-gray-500">
               System Status: <span className={isListening ? "text-green-600 font-bold" : "text-gray-400"}>
                 {isListening ? "ACTIVE" : "STANDBY"}
               </span>
               {error && <span className="ml-2 text-red-500 font-medium">Error: {error}</span>}
            </p>
         </div>

         <div className="flex gap-4">
             <button onClick={() => router.push("/history")} className="flex items-center gap-2 px-4 py-2 rounded border border-gray-300 bg-white hover:bg-gray-50 text-gray-700 transition" title="View History">
                <Clock className="w-4 h-4" /> History
             </button>
             <button onClick={handleReset} className="flex items-center gap-2 px-4 py-2 rounded border border-gray-300 bg-gray-50 hover:bg-gray-100 text-gray-700 transition" title="Reset Session">
                <RotateCcw className="w-4 h-4" /> Reset
             </button>
             <button onClick={isListening ? stopListening : startListening} className={cn("flex items-center gap-2 px-6 py-2 rounded font-medium shadow-sm transition min-w-[140px] justify-center", isListening ? "bg-red-600 hover:bg-red-700 text-white border border-red-700" : "bg-blue-600 hover:bg-blue-700 text-white border border-blue-700")}>
                {isListening ? <><MicOff className="w-4 h-4" /> Stop Rec</> : <><Mic className="w-4 h-4" /> Start Rec</>}
              </button>
              <button onClick={handleEndSession} className="flex items-center gap-2 px-4 py-2 rounded border border-gray-300 bg-gray-800 hover:bg-gray-900 text-white transition ml-2" title="Go to History">
                End Session
             </button>
             <button onClick={() => router.push("/options")} className="p-2 text-gray-400 hover:text-gray-600 transition" title="Settings">
                 <Settings className="w-5 h-5" />
             </button>
         </div>
      </header>

      {/* Main Content Area - Split View */}
      <div className="flex flex-1 gap-4 min-h-0">
        
        {/* Left: Transcription */}
        <section className="flex-1 min-w-0 flex flex-col">
            <TranscriptionView logs={transcriptionLogs} interimText={interimText} isListening={isListening} />
        </section>

      {/* Right Column: Analysis & Controls */}
      <div className="w-[350px] shrink-0 flex flex-col gap-4 min-h-0">
         {/* Prompt Manager (Top) */}
         <div className="shrink-0 z-20 space-y-2">
            <PromptManager onPromptSelect={setActivePrompt} />
            
            <button
                onClick={handleRecommendAudio}
                disabled={isAnalyzing || !transcriptionLogs.length}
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

         {/* Detailed Process Table */}
         {debugInfo && (
             <div className="bg-white p-3 rounded border border-gray-200 shadow-sm text-xs overflow-hidden">
                 <div className="flex justify-between items-center mb-2 text-gray-700 font-bold border-b pb-1">
                     <span>Processing Details</span>
                     <span className={cn(
                         "px-2 py-0.5 rounded text-[10px] uppercase",
                         debugInfo.status === 'success' ? "bg-green-100 text-green-700" :
                         debugInfo.status === 'error' ? "bg-red-100 text-red-700" :
                         "bg-blue-100 text-blue-700"
                     )}>
                         {debugInfo.status}
                     </span>
                 </div>
                 
                 <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-gray-50 text-gray-500 border-b">
                                <th className="py-1 px-2 font-medium">Step / Item</th>
                                <th className="py-1 px-2 font-medium">Value / Result</th>
                                <th className="py-1 px-2 font-medium text-right w-16">Time</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {debugInfo.steps.map((step, i) => (
                                <tr key={i} className={cn(
                                    step.status === 'error' ? "bg-red-50" : "",
                                    "hover:bg-gray-50 transition-colors"
                                )}>
                                    <td className="py-1.5 px-2 align-top text-gray-600 font-medium whitespace-nowrap">
                                        {step.name}
                                    </td>
                                    <td className="py-1.5 px-2 align-top text-gray-800 break-all font-mono text-[11px]">
                                        {step.status === 'pending' ? (
                                            <span className="flex items-center gap-1 text-gray-400">
                                                <Loader2 className="w-3 h-3 animate-spin" /> ...
                                            </span>
                                        ) : (
                                            step.detail
                                        )}
                                    </td>
                                    <td className="py-1.5 px-2 align-top text-right text-gray-400 font-mono text-[10px]">
                                        {step.time ? `${step.time}ms` : '-'}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                 </div>

                 {debugInfo.error && (
                     <div className="mt-2 p-2 bg-red-50 text-red-600 border border-red-100 rounded text-[11px] font-mono whitespace-pre-wrap">
                         <strong>Error:</strong> {debugInfo.error}
                     </div>
                 )}
             </div>
         )}

         {/* Analysis Log (Bottom) */}
         <section className="flex-1 min-h-0 flex flex-col gap-2 overflow-hidden">
            <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wider shrink-0">Analysis & Audio</h3>
            <div className="flex-1 overflow-y-auto space-y-3 pr-1">
                {[...analysisLogs, ...audioLogs].sort((a, b) => a.timestamp.localeCompare(b.timestamp)).map((log) => (
                    <div key={log.id} className={cn("p-3 rounded border text-sm", (log as any).type === 'audio' ? "bg-indigo-50 border-indigo-200" : "bg-white border-gray-200")}>
                        <div className="flex justify-between items-center mb-1">
                            <span className={cn("text-xs font-mono", (log as any).type === 'audio' ? "text-indigo-500" : "text-gray-400")}>{log.timestamp}</span>
                            {(log as any).type === 'audio' && <span className="text-[10px] bg-indigo-100 text-indigo-700 px-1.5 py-0.5 rounded">Audio</span>}
                        </div>
                        {(log as any).type === 'audio' ? (
                            <div className="space-y-1">
                                <p className="font-semibold text-indigo-900">Played: {(log as any).name}</p>
                                <div className="text-xs text-indigo-600 space-y-0.5 font-mono">
                                    <p>LLM: {(log as any).timings.llmLatency}ms</p>
                                    <p>Total: {(log as any).timings.totalLatency}ms</p>
                                </div>
                            </div>
                        ) : <p className="text-gray-800 whitespace-pre-wrap">{log.content}</p>}
                    </div>
                ))}
            </div>
         </section>
      </div>

      </div>
    </main>
  );
}
