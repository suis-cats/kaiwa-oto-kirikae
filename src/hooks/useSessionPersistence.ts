import { useEffect, useRef, useState } from "react";
import { LogEntry } from "@/components/TranscriptionView";
import { AnalysisEntry } from "@/components/AnalysisLog";
import { ProcessLog } from "@/components/ProcessTable";

// Hook to manage session persistence
export function useSessionPersistence(
    transcriptionLogs: LogEntry[],
    analysisLogs: AnalysisEntry[],
    audioLogs: ProcessLog[],
    setTranscriptionLogs: (logs: LogEntry[]) => void,
    setAnalysisLogs: (logs: AnalysisEntry[]) => void,
    setAudioLogs: (logs: ProcessLog[]) => void,
    resetRecognition: () => void
) {
    const [isLoaded, setIsLoaded] = useState(false);
    const sessionIdRef = useRef<string>("");

    // Initialize ID
    useEffect(() => {
        sessionIdRef.current = crypto.randomUUID();
    }, []);

    // Load from SessionStorage on Mount
    useEffect(() => {
        const savedTrans = sessionStorage.getItem("current-session-transcription");
        const savedAnal = sessionStorage.getItem("current-session-analysis");
        const savedAudio = sessionStorage.getItem("current-session-audio");
        const savedId = sessionStorage.getItem("current-session-id");
  
        if (savedTrans) setTranscriptionLogs(JSON.parse(savedTrans));
        if (savedAnal) setAnalysisLogs(JSON.parse(savedAnal));
        if (savedAudio) setAudioLogs(JSON.parse(savedAudio));
        if (savedId) sessionIdRef.current = savedId;
        
        setIsLoaded(true);
    }, []);
  
    // Save to SessionStorage on Change (Only after load)
    useEffect(() => {
       if (!isLoaded) return;
       sessionStorage.setItem("current-session-transcription", JSON.stringify(transcriptionLogs));
    }, [transcriptionLogs, isLoaded]);
    
    useEffect(() => {
       if (!isLoaded) return;
       sessionStorage.setItem("current-session-analysis", JSON.stringify(analysisLogs));
    }, [analysisLogs, isLoaded]);
  
    useEffect(() => {
       if (!isLoaded) return;
       sessionStorage.setItem("current-session-audio", JSON.stringify(audioLogs));
    }, [audioLogs, isLoaded]);
  
    useEffect(() => {
       if (sessionIdRef.current) sessionStorage.setItem("current-session-id", sessionIdRef.current);
    }, [sessionIdRef.current]);

    // Auto-Save to History (LocalStorage)
    useEffect(() => {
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
              history[existingIndex] = sessionData;
              newHistory = history;
          } else {
              newHistory = [sessionData, ...history];
          }
          
          localStorage.setItem("transcription-app-history", JSON.stringify(newHistory));
        } catch (e) {
          console.error("Auto-save failed", e);
        }
    }, [transcriptionLogs, analysisLogs, audioLogs]);

    const handleReset = () => {
        if (confirm("Reset current session logs? This will start a NEW session locally.")) {
            resetRecognition();
            
            setTranscriptionLogs([]);
            setAnalysisLogs([]);
            setAudioLogs([]);
            
            // Generate new session ID for the fresh start
            sessionIdRef.current = crypto.randomUUID();
            
            // Clear persistence
            sessionStorage.removeItem("current-session-transcription");
            sessionStorage.removeItem("current-session-analysis");
            sessionStorage.removeItem("current-session-audio");
            sessionStorage.removeItem("current-session-id");
        }
    };

    return { handleReset, sessionIdRef };
}
