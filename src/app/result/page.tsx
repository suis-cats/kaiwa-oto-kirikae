"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";

// Hooks
import { useSpeechRecognition } from "@/hooks/useSpeechRecognition";
import { useSessionPersistence } from "@/hooks/useSessionPersistence";
import { useAudioRecommendation } from "@/hooks/useAudioRecommendationHook";

// Components
import { TranscriptionView, LogEntry } from "@/components/TranscriptionView";
import { AnalysisEntry, AnalysisLog } from "@/components/AnalysisLog";
import { ProcessLog } from "@/components/ProcessTable";
import { PromptData } from "@/components/PromptManager";
import { Header } from "@/components/home/Header";
import { TopControls } from "@/components/home/TopControls";
import { HistoryPanel } from "@/components/home/HistoryPanel";

import { AudioPlayer } from "@/components/AudioPlayer";

export default function ResultPage() {
  const router = useRouter();
  
  // --- Core State ---
  const [transcriptionLogs, setTranscriptionLogs] = useState<LogEntry[]>([]);
  const [analysisLogs, setAnalysisLogs] = useState<AnalysisEntry[]>([]);
  const [audioLogs, setAudioLogs] = useState<ProcessLog[]>([]);
  const [interimText, setInterimText] = useState("");
  const [activePrompt, setActivePrompt] = useState<PromptData | null>(null);
  
  const textBufferRef = useRef<string>("");

  // --- Speech Recognition Setup ---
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

  // --- Custom Hooks ---
  const { handleReset } = useSessionPersistence(
      transcriptionLogs, analysisLogs, audioLogs,
      setTranscriptionLogs, setAnalysisLogs, setAudioLogs, 
      resetRecognition
  );

  const [theme, setTheme] = useState("");
  const [selectedSpeakerId, setSelectedSpeakerId] = useState("");

  const { handleRecommendAudio, isAnalyzing, handleReplay, currentAudio, closeAudio } = useAudioRecommendation(
      transcriptionLogs, interimText, setAudioLogs, theme
  );

  // Load preferred speaker
  useEffect(() => {
    const savedSpeaker = localStorage.getItem("preferred-speaker-id");
    if (savedSpeaker) setSelectedSpeakerId(savedSpeaker);
  }, []);

  const handleSpeakerChange = (id: string) => {
    setSelectedSpeakerId(id);
    localStorage.setItem("preferred-speaker-id", id);
  };

  // --- Session Navigation ---
  const handleEndSession = () => {
      // Auto-save is handled by useSessionPersistence hook, just navigate
      if (isListening) resetRecognition();
      router.push("/history");
  };

  // --- Periodic Background Analysis (kept here as it depends on local refs) ---
  useEffect(() => {
    if (!isListening) return;
    const checkSettings = () => {
        try {
            const settings = JSON.parse(localStorage.getItem("transcription-app-settings") || "{}");
            return {
                enabled: settings.periodicAnalysisEnabled !== false,
                prompt: settings.periodicAnalysisPrompt // Get prompt from settings
            };
        } catch { return { enabled: true, prompt: undefined }; }
    };

    const intervalId = setInterval(async () => {
      const settings = checkSettings();
      if (!settings.enabled) return; 
      
      const currentBuffer = textBufferRef.current.trim();
      if (currentBuffer.length === 0) return;
      
      const textToAnalyze = currentBuffer;
      textBufferRef.current = ""; 
      if (textToAnalyze.length < 5) return; 

      try {
        const res = await fetch("/api/analyze", {
          method: "POST",
          body: JSON.stringify({ 
              text: textToAnalyze, 
              prompt: settings.prompt // Pass the centralized prompt
          }),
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
    }, 10000); 

    return () => clearInterval(intervalId);
  }, [isListening, activePrompt]); 


  return (
    <div className="min-h-screen bg-gray-100 flex flex-col pb-20"> {/* pb-20 for AudioPlayer space */}
      <Header 
          title="Result"
          isListening={isListening} 
          error={error} 
          startListening={startListening} 
          stopListening={stopListening} 
          handleReset={handleReset} 
          handleEndSession={handleEndSession} 
          selectedSpeakerId={selectedSpeakerId}
          onSpeakerChange={handleSpeakerChange}
      />

      {/* Main Content Area - 2 Columns - Full Page Scroll (Growth Enabled) */}
      <main className="flex-1 max-w-[1600px] mx-auto w-full p-4 grid grid-cols-1 lg:grid-cols-2 gap-6 h-auto">
        
        {/* LEFT COLUMN: Controls + Transcription + Analysis */}
        <section className="flex flex-col gap-4 h-full overflow-hidden">
             {/* 1. Top Controls */}
             <div className="shrink-0">
                <TopControls 
                    isAnalyzing={isAnalyzing}
                    hasContext={transcriptionLogs.length > 0}
                    onRecommend={handleRecommendAudio}
                    onPromptSelect={setActivePrompt}
                    theme={theme}
                    setTheme={setTheme}
                />
             </div>

             {/* Split Left Column: Transcription (Top) / Analysis (Bottom) */}
             <div className="flex-1 flex flex-col gap-4 min-h-0">
                 {/* 2. Transcription Log */}
                 <div className="flex-1 bg-white rounded shadow-sm border border-gray-200 flex flex-col min-h-0 overflow-hidden">
                    <div className="p-3 border-b border-gray-100 bg-gray-50/50 font-semibold text-gray-700 flex justify-between items-center shrink-0">
                        <div className="flex items-center gap-2">
                            <span>Transcription Log</span>
                            {isListening && (
                                <div className="flex items-center gap-2 px-2 py-0.5 rounded bg-red-100 border border-red-200">
                                    <div className="w-1.5 h-1.5 bg-red-500 rounded-full animate-pulse"></div>
                                    <span className="text-[10px] font-medium text-red-700 tracking-wide uppercase">Rec</span>
                                </div>
                            )}
                        </div>
                        <div className="flex gap-2">
                            <button onClick={resetRecognition} className="text-xs text-red-500 hover:text-red-700 underline">Reset</button>
                        </div>
                    </div>
                    <div className="flex-1 overflow-y-auto"> 
                         <TranscriptionView 
                            logs={transcriptionLogs} 
                            interimText={interimText} 
                            isListening={isListening}
                        />
                    </div>
                 </div>

                 {/* 3. AI Analysis Log */}
                 <div className="flex-1 min-h-0 overflow-hidden">
                    <AnalysisLog 
                        entries={analysisLogs}
                        isLoading={false} // Loading state is implicit in async flow for now
                    />
                 </div>
             </div>
        </section>

        {/* RIGHT COLUMN: History Only */}
        <section className="flex flex-col h-full overflow-hidden">
            <HistoryPanel 
                audioLogs={audioLogs}
                handleReplay={handleReplay}
            />
        </section>

      </main>

      {/* Audio Player Bar */}
      {currentAudio && (
          <AudioPlayer 
              key={currentAudio.id}
              src={currentAudio.url}
              title={currentAudio.title}
              description={currentAudio.description}
              autoPlay={true}
              sinkId={selectedSpeakerId}
              onSinkChange={handleSpeakerChange}
          />
      )}
    </div>
  );
}

