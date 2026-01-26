import { useState } from "react";
import { ProcessLog, ProcessStep } from "@/components/ProcessTable";
import { PromptData } from "@/components/PromptManager";

export function useAudioRecommendation(
    transcriptionLogs: { text: string }[],
    interimText: string,
    setAudioLogs: React.Dispatch<React.SetStateAction<ProcessLog[]>>
) {
    const [isAnalyzing, setIsAnalyzing] = useState(false);

    const handleRecommendAudio = async () => {
        const fullHistory = transcriptionLogs.map(log => log.text).join(" ");
        const combinedContext = (fullHistory + " " + interimText).trim();
  
        if (!combinedContext.trim()) {
            alert("No conversation context to analyze.");
            return;
        }
  
        setIsAnalyzing(true);
        const pressTime = Date.now();
        const newLogId = crypto.randomUUID();
        
        // Initialize Detailed Steps
        const initialSteps: ProcessStep[] = [
            { name: "1. User Input", status: 'success', detail: `"${combinedContext.slice(0, 30)}..." (${combinedContext.length} chars)` },
            { name: "2. System Prompt", status: 'pending', detail: "Loading..." },
            { name: "3. GPT Analysis", status: 'pending', detail: "Generating keyword..." },
            { name: "4. Keyword Output", status: 'pending', detail: "Waiting..." },
            { name: "5. Embedding Gen", status: 'pending', detail: "Waiting..." },
            { name: "6. Vector Search", status: 'pending', detail: "Waiting..." },
            { name: "7. Selected Audio", status: 'pending', detail: "Waiting..." },
            { name: "8. Audio Playback", status: 'pending', detail: "Waiting..." },
        ];
  
        // Create new log entry
        const newLog: ProcessLog = {
            id: newLogId,
            timestamp: new Date().toLocaleTimeString("ja-JP"),
            status: 'running',
            steps: initialSteps,
            fullInput: combinedContext
        };
  
        setAudioLogs(prev => [newLog, ...prev]);
  
        // Helper to update specific log
        const updateLog = (updater: (log: ProcessLog) => ProcessLog) => {
            setAudioLogs(prev => prev.map(log => log.id === newLogId ? updater(log) : log));
        };
  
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
            const json = await recRes.json();
  
            if (!recRes.ok) {
                const msg = json.details ? `${json.error}: ${json.details}` : (json.error || json.message || "Recommendation failed");
                throw new Error(msg);
            }
            
            const recData = json;
            const keyword = recData.extractedKeyword || "N/A";
            const topAudio = recData.recommendations?.[0];
  
            // Update Info with API Results
            updateLog(log => {
                const newSteps = [...log.steps];
                const timings = recData.timings || {};
  
                newSteps[1] = { name: "2. System Prompt", status: 'success', detail: (systemPrompt || "Default").slice(0, 30) + "..." };
                newSteps[2] = { name: "3. GPT Analysis", status: 'success', detail: `API Call (${recData.modelName || 'Unknown'})`, time: timings.llm || recData.llmLatency };
                newSteps[3] = { name: "4. Keyword Output", status: 'success', detail: `"${keyword}"` };
                newSteps[4] = { name: "5. Embedding Gen", status: 'success', detail: `Input: "${keyword}"`, time: timings.embedding };
                newSteps[5] = { name: "6. Vector Search", status: 'success', detail: `ID: ${topAudio?.file_title || 'N/A'}, Score: ${topAudio?.score?.toFixed(4) ?? 'N/A'}`, time: timings.search };
                
                if (topAudio) {
                   newSteps[6] = { name: "7. Selected Audio", status: 'success', detail: `${topAudio.file_title}\nTitle: ${topAudio.title || 'Unknown'}` };
                } else {
                   newSteps[6] = { name: "7. Selected Audio", status: 'error', detail: "No recommendation found" };
                }
                newSteps[7] = { name: "8. Audio Playback", status: 'pending', detail: "Loading audio stream..." };
  
                return { 
                    ...log, 
                    steps: newSteps, 
                    extractedKeyword: keyword,
                    modelName: recData.modelName,
                    timings: timings,
                    recommendations: recData.recommendations,
                    name: topAudio?.name,
                    file_title: topAudio?.file_title,
                    fullPrompt: recData.fullPrompt,
                    rawLlmResponse: recData.rawLlmResponse
                };
            });
  
            
            if (topAudio && topAudio.file_title) {
                // 2. Play Audio
                const audioUrl = `/api/serve-audio?file=${topAudio.file_title}`;
                const audio = new Audio(audioUrl);
                
                await audio.play();
                
                const soundStartTime = Date.now();
                const playbackLatency = soundStartTime - responseArrivedTime;
  
                updateLog(log => {
                    const newSteps = [...log.steps];
                    newSteps[7] = { name: "8. Audio Playback", status: 'success', detail: "Playing", time: playbackLatency };
                    return { ...log, status: 'success', steps: newSteps, 
                             timings: { ...log.timings, total: soundStartTime - pressTime } 
                    };
                });
  
            } else {
                updateLog(log => ({ ...log, status: 'error', error: "No audio recommended" }));
                alert("No suitable audio found.");
            }
  
        } catch (e: any) {
            console.error("Audio recommendation error", e);
            updateLog(log => ({ 
                ...log, 
                status: 'error', 
                error: e.message || e.toString(),
                steps: log.steps.map(s => s.status === 'pending' ? { ...s, status: 'error', detail: 'Aborted' } : s)
            }));
            alert(`Failed to recommend audio: ${e.message}`);
        } finally {
            setIsAnalyzing(false);
        }
    };

    const handleReplay = async (log: ProcessLog) => {
        if (!log.file_title) return;
        
        // Update to "Replaying" status visually if desired, 
        // OR just play sound. For now let's just play sound to keep it simple and robust.
        // Or update the existing log's status? 
        // Updating existing log might be confusing if we change 'steps' that were 'success'.
        // Let's just play.
        try {
            const audioUrl = `/api/serve-audio?file=${log.file_title}`;
            const audio = new Audio(audioUrl);
            await audio.play();
        } catch(e) {
            console.error("Replay failed", e);
            alert("Failed to replay audio.");
        }
    };

    return { handleRecommendAudio, isAnalyzing, handleReplay };
}
