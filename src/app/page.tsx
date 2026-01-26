"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { useSpeechRecognition } from "@/hooks/useSpeechRecognition";
import { TranscriptionView, LogEntry } from "@/components/TranscriptionView";
import { AnalysisLog, AnalysisEntry } from "@/components/AnalysisLog";
import { PromptManager, PromptData } from "@/components/PromptManager";
import { Mic, MicOff, RotateCcw, Clock, Music, Settings } from "lucide-react";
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

  // Audio Recommendation Logic
  const handleRecommendAudio = async () => {
      // Reconstruct full conversation history from logs + current unconfirmed text
      // textBufferRef is transient (cleared periodically), so we must rely on transcriptionLogs for full history.
      const fullHistory = transcriptionLogs.map(log => log.text).join(" ");
      const combinedContext = (fullHistory + " " + interimText).trim();

      if (!combinedContext.trim()) {
          alert("No conversation context to analyze.");
          return;
      }

      setIsAnalyzing(true);
      const pressTime = Date.now();
      const pressTimeStr = new Date(pressTime).toLocaleTimeString("ja-JP") + "." + new Date(pressTime).getMilliseconds();

      try {
          // 1. Get Recommendation
          // Check Settings for Mode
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

          console.log(`Using API Endpoint: ${apiEndpoint}`);

          const recRes = await fetch(apiEndpoint, {
              method: "POST",
              body: JSON.stringify({ 
                  text: combinedContext,
                  systemPrompt: systemPrompt // Pass the configured prompt
              }),
              headers: { "Content-Type": "application/json" }
          });
          
          const responseArrivedTime = Date.now();
          if (!recRes.ok) throw new Error("Recommendation failed");
          const recData = await recRes.json();
          const topAudio = recData.recommendations[0]; // Top 1
          
          if (topAudio && topAudio.file_title) {
              // 2. Play Audio
              const audioUrl = `/api/serve-audio?file=${topAudio.file_title}`;
              const audio = new Audio(audioUrl);
              
              // Wait for play to actually start to measure 'time until sound'
              // or just measure until we call play()
              await audio.play();
              
              const soundStartTime = Date.now();

              // Calculate Latencies
              const apiTurnaround = responseArrivedTime - pressTime; // Time until JSON received
              const processingAndPlayDelay = soundStartTime - responseArrivedTime; // Time to process and start play
              const totalLatency = soundStartTime - pressTime; // Total time from press to sound

              // 3. Log
              const timestamp = new Date().toLocaleTimeString("ja-JP");
              setAudioLogs(prev => [{
                  id: crypto.randomUUID(),
                  timestamp,
                  input: combinedContext.slice(0, 50) + "...",
                  name: topAudio.name,
                  file_title: topAudio.file_title,
                  
                  // Detailed Logs
                  fullInput: combinedContext,
                  fullPrompt: recData.fullPrompt,
                  rawLlmResponse: recData.rawLlmResponse,

                  // Detailed Timings
                  timings: {
                      pressTime: pressTimeStr,
                      responseArrivedTime: new Date(responseArrivedTime).toLocaleTimeString("ja-JP") + "." + new Date(responseArrivedTime).getMilliseconds(),
                      soundStartTime: new Date(soundStartTime).toLocaleTimeString("ja-JP") + "." + new Date(soundStartTime).getMilliseconds(),
                      
                      llmLatency: recData.llmLatency, // Server-side measurement
                      apiTurnaround, // Client perceived API time
                      totalLatency // Total user perceived latency
                  },
                  
                  type: 'audio'
              }, ...prev]);

          } else {
              alert("No suitable audio found.");
          }

      } catch (e) {
          console.error("Audio recommendation error", e);
          alert("Failed to recommend audio.");
      } finally {
          setIsAnalyzing(false);
      }
  };

  // Periodic Analysis Logic
    useEffect(() => {
    if (!isListening) return;

    // Check settings immediately and inside interval to respect changes
    const checkSettings = () => {
        try {
            const settings = JSON.parse(localStorage.getItem("transcription-app-settings") || "{}");
            // If explicit false, disable. Default true (undefined is true-ish for safety? No, let's look for explicit property or default behavior)
            // DEFAULT_SETTINGS had it as true.
            return settings.periodicAnalysisEnabled !== false; 
        } catch { return true; }
    };

    const intervalId = setInterval(async () => {
      if (!checkSettings()) return; // Skip if disabled

      const currentBuffer = textBufferRef.current.trim();
      
      if (currentBuffer.length === 0) return;

      const textToAnalyze = currentBuffer;
      textBufferRef.current = ""; 

      if (textToAnalyze.length < 5) return; // Reduced threshold slightly

      setIsAnalyzing(true);
      try {
        const res = await fetch("/api/analyze", {
          method: "POST",
          body: JSON.stringify({ 
              text: textToAnalyze,
              prompt: activePrompt?.content // Pass custom prompt
          }),
          headers: { "Content-Type": "application/json" },
        });
        
        if (res.ok) {
            const data = await res.json();
            const timestamp = new Date().toLocaleTimeString("ja-JP");
            setAnalysisLogs(prev => [...prev, {
                id: crypto.randomUUID(),
                timestamp,
                content: data.result
            }]);
        }
      } catch (e) {
        console.error("Analysis failed", e);
      } finally {
        setIsAnalyzing(false);
      }

    }, 10000); 

    return () => clearInterval(intervalId);
  }, [isListening, activePrompt]); // Added activePrompt dependency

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
             <button
                onClick={() => router.push("/history")}
                className="flex items-center gap-2 px-4 py-2 rounded border border-gray-300 bg-white hover:bg-gray-50 text-gray-700 transition"
                title="View History"
             >
                <Clock className="w-4 h-4" />
                History
             </button>

             <button
                onClick={handleReset}
                className="flex items-center gap-2 px-4 py-2 rounded border border-gray-300 bg-gray-50 hover:bg-gray-100 text-gray-700 transition"
                title="Reset Session"
             >
                <RotateCcw className="w-4 h-4" />
                Reset
             </button>

             <button
                onClick={isListening ? stopListening : startListening}
                className={cn(
                  "flex items-center gap-2 px-6 py-2 rounded font-medium shadow-sm transition min-w-[140px] justify-center",
                  isListening 
                    ? "bg-red-600 hover:bg-red-700 text-white border border-red-700" 
                    : "bg-blue-600 hover:bg-blue-700 text-white border border-blue-700"
                )}
              >
                {isListening ? (
                  <>
                    <MicOff className="w-4 h-4" /> Stop Rec
                  </>
                ) : (
                  <>
                    <Mic className="w-4 h-4" /> Start Rec
                  </>
                )}
              </button>

              <button
                onClick={handleEndSession}
                className="flex items-center gap-2 px-4 py-2 rounded border border-gray-300 bg-gray-800 hover:bg-gray-900 text-white transition ml-2"
                title="Go to History"
             >
                End Session
             </button>

             <button
                onClick={() => router.push("/options")}
                className="p-2 text-gray-400 hover:text-gray-600 transition"
                title="Settings"
             >
                 <Settings className="w-5 h-5" />
             </button>
         </div>
      </header>

      {/* Main Content Area - Split View */}
      <div className="flex flex-1 gap-4 min-h-0">
        
        {/* Left: Transcription */}
        <section className="flex-1 min-w-0 flex flex-col">
            <TranscriptionView 
                logs={transcriptionLogs} 
                interimText={interimText} 
                isListening={isListening} 
            />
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
                {isAnalyzing ? "Processing..." : (
                    <>
                        <Music className="w-5 h-5" /> 
                        Recommend & Play Audio
                    </>
                )}
            </button>
         </div>

         {/* Analysis Log (Bottom) */}
         <section className="flex-1 min-h-0 flex flex-col gap-2 overflow-hidden">
            <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wider shrink-0">Analysis & Audio</h3>
            <div className="flex-1 overflow-y-auto space-y-3 pr-1">
                {/* Combined list of Analysis and Audio Logs, sorted by timestamp could be better, but for now specific lists or mixed */}
                {/* Let's just stack analysis logs for now as per previous design, maybe inject audio logs? 
                    Actually, user might want to see them separate or distinct. 
                    Let's use the existing AnalysisLog component but maybe allow it to render different types if we change it,
                    OR just render audio logs here simply.
                */}
                
                {/* Merging lists for display is complex without unified type. 
                    Let's just show AnalysisLogs as before, and maybe a separate "Last Played Audio" or interleave them.
                    For simplicity and robustness, let's keep AnalysisLog as is, and maybe show Audio actions in a list below or above?
                    Actually, let's put them in the same container.
                */}
                
                {[...analysisLogs, ...audioLogs].sort((a, b) => a.timestamp.localeCompare(b.timestamp)).map((log) => (
                    <div key={log.id} className={cn(
                        "p-3 rounded border text-sm",
                        (log as any).type === 'audio' 
                            ? "bg-indigo-50 border-indigo-200" 
                            : "bg-white border-gray-200"
                    )}>
                        <div className="flex justify-between items-center mb-1">
                            <span className={cn(
                                "text-xs font-mono",
                                (log as any).type === 'audio' ? "text-indigo-500" : "text-gray-400"
                            )}>{log.timestamp}</span>
                            {(log as any).type === 'audio' && (
                                <span className="text-[10px] bg-indigo-100 text-indigo-700 px-1.5 py-0.5 rounded">Audio</span>
                            )}
                        </div>
                        
                        {(log as any).type === 'audio' ? (
                            <div className="space-y-1">
                                <p className="font-semibold text-indigo-900">Played: {(log as any).name}</p>
                                <div className="text-xs text-indigo-600 space-y-0.5 font-mono">
                                    <p>LLM: {(log as any).timings.llmLatency}ms</p>
                                    <p>Total: {(log as any).timings.totalLatency}ms</p>
                                </div>
                            </div>
                        ) : (
                            <p className="text-gray-800 whitespace-pre-wrap">{log.content}</p>
                        )}
                    </div>
                ))}
            </div>
         </section>
      </div>

      </div>
    </main>
  );
}
