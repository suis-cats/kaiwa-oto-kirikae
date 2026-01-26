"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";

// Hooks
import { useSpeechRecognition } from "@/hooks/useSpeechRecognition";
import { useSessionPersistence } from "@/hooks/useSessionPersistence";
import { useAudioRecommendation } from "@/hooks/useAudioRecommendation";

// Components
import { TranscriptionView, LogEntry } from "@/components/TranscriptionView";
import { AnalysisEntry } from "@/components/AnalysisLog";
import { ProcessLog } from "@/components/ProcessTable";
import { PromptData } from "@/components/PromptManager";
import { Header } from "@/components/home/Header";
import { ControlPanel } from "@/components/home/ControlPanel";

export default function Home() {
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

  const { handleRecommendAudio, isAnalyzing, handleReplay } = useAudioRecommendation(
      transcriptionLogs, interimText, setAudioLogs
  );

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
    <main className="flex flex-col h-screen w-full bg-gray-100 text-gray-900 font-sans p-4 gap-4 overflow-hidden">
      
      <Header 
          isListening={isListening} 
          error={error} 
          startListening={startListening} 
          stopListening={stopListening} 
          handleReset={handleReset} 
          handleEndSession={handleEndSession} 
      />

      <div className="flex flex-1 gap-4 min-h-0">
        
        {/* Left: Transcription */}
        <section className="flex-1 min-w-0 flex flex-col">
            <TranscriptionView logs={transcriptionLogs} interimText={interimText} isListening={isListening} />
        </section>

        {/* Right: Analysis & Controls */}
        <ControlPanel 
            isAnalyzing={isAnalyzing} 
            hasContext={transcriptionLogs.length > 0} 
            audioLogs={audioLogs} 
            analysisLogs={analysisLogs} 
            setActivePrompt={setActivePrompt} 
            handleRecommendAudio={handleRecommendAudio} 
            handleReplay={handleReplay} 
        />
        
      </div>
    </main>
  );
}
