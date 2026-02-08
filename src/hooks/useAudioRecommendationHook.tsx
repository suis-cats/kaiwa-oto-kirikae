import { useState } from "react";
import { ProcessLog, ProcessStep } from "@/components/ProcessTable";
import { PromptData } from "@/components/PromptManager";

export function useAudioRecommendation(
    transcriptionLogs: { text: string }[],
    interimText: string,
    setAudioLogs: React.Dispatch<React.SetStateAction<ProcessLog[]>>,
    theme: string // New param
) {
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [currentAudio, setCurrentAudio] = useState<{ id: string, url: string | null, title?: string, description?: string } | null>(null);




    const closeAudio = () => setCurrentAudio(null);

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
        // Dynamic steps based on whether theme is present
        const initialSteps: ProcessStep[] = [
            { name: "1. User Input", status: 'success', detail: `"${combinedContext.slice(0, 30)}..." (${combinedContext.length} chars)` },
            { name: "2. System Prompt", status: 'pending', detail: "Loading..." },
            { name: "3. GPT Analysis", status: 'pending', detail: "Generating keywords..." },
            { name: "4. Keyword Output", status: 'pending', detail: "Waiting..." },
        ];

        if (theme) {
            initialSteps.push(
                { name: "5. Theme Embedding", status: 'pending', detail: "Embedding Theme & Keywords..." },
                { name: "6. Similarity Filter", status: 'pending', detail: "Calculating..." },
                { name: "7. Selection", status: 'pending', detail: "Selecting..." }
            );
        }

        initialSteps.push(
            { name: theme ? "8. Vector Search" : "5. Embedding Gen", status: 'pending', detail: "Waiting..." }, // If theme, embedding is done in step 5, so this is just search? Actually Backend does search. 
            // In Theme mode, "Vector Search" (Step 6 orig) corresponds to "Searching using selected keyword"
            // Let's Align:
            // No Theme: 1,2,3,4, 5(Embed), 6(Search), 7(Select), 8(Play)
            // Theme: 1,2,3,4, 5(Embed All), 6(Filter), 7(Select), 8(Result/Search), 9(Play)
            // Let's just push generic "Waiting" steps and update dynamically
            { name: theme ? "9. Selected Audio" : "6. Vector Search", status: 'pending', detail: "Waiting..." },
            { name: theme ? "10. Audio Playback" : "7. Selected Audio", status: 'pending', detail: "Waiting..." }
        );
        
        if (!theme) {
             initialSteps.push(
                { name: "8. Audio Playback", status: 'pending', detail: "Waiting..." }
             );
        }
  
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
                    systemPrompt: systemPrompt,
                    theme: theme // Send theme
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
            const timings = recData.timings || {};

            // Update Info with API Results
            updateLog(log => {
                let newSteps: ProcessStep[] = [];

                if (theme && recData.themeDebug) {
                     // Theme Mode Steps
                     // Theme Mode Steps
                     const allKeywords = recData.themeDebug.allKeywords;
                     const filteredCandidates = recData.themeDebug.filteredCandidates;
                     const scoredCandidates = recData.themeDebug.scoredCandidates || [];

                     const KeywordDetails = (
                         <div className="flex flex-col gap-1">
                             <div className="text-[10px] text-gray-500 mb-1">Generated: {scoredCandidates.length}</div>
                             <div className="max-h-40 overflow-y-auto border border-gray-100 rounded bg-gray-50 p-1">
                                 <table className="w-full text-[10px]">
                                     <tbody>
                                         {scoredCandidates.map((c: any, idx: number) => {
                                             const isMatch = c.score >= 0.3 && c.score < 0.4;
                                             return (
                                                 <tr key={idx} className={`border-b border-gray-200/50 last:border-0 ${isMatch ? 'bg-green-50' : ''}`}>
                                                     <td className={`pr-2 font-medium ${isMatch ? 'text-green-700' : ''}`}>{c.keyword}</td>
                                                     <td className="text-right text-gray-500 font-mono">{c.score.toFixed(4)}</td>
                                                 </tr>
                                             );
                                         })}
                                     </tbody>
                                 </table>
                             </div>
                         </div>
                     );

                     const FilterDetails = (
                         <div className="flex flex-col gap-1">
                             <div className="text-[10px] text-gray-500 mb-1">Filtered Matches: {filteredCandidates.length}</div>
                             <div className="max-h-24 overflow-y-auto border border-gray-100 rounded bg-gray-50 p-1">
                                 {filteredCandidates.length === 0 ? (
                                     <div className="text-gray-400 italic">No candidates in 0.3-0.4 range</div>
                                 ) : (
                                     <table className="w-full text-[10px]">
                                         <tbody>
                                             {filteredCandidates.map((c: any, idx: number) => (
                                                 <tr key={idx} className="border-b border-gray-200/50 last:border-0">
                                                     <td className="pr-2 font-medium">{c.keyword}</td>
                                                     <td className="text-right text-gray-500 font-mono">{c.score.toFixed(4)}</td>
                                                 </tr>
                                             ))}
                                         </tbody>
                                     </table>
                                 )}
                             </div>
                         </div>
                     );

                     newSteps = [
                        { name: "1. User Input", status: 'success', detail: `"${combinedContext.slice(0, 30)}..."` },
                        { name: "2. System Prompt", status: 'success', detail: (systemPrompt || "Default").slice(0, 30) + "..." },
                        { name: "3. GPT Analysis", status: 'success', detail: `Generated ${allKeywords.length} keywords`, time: timings.llm },
                        { name: "4. Keyword Output", status: 'success', detail: `Generated ${scoredCandidates.length} candidates` }, 
                        { name: "5. Theme Embedding", status: 'success', detail: "Embedded Theme & All Keywords", time: timings.embedding },
                        { name: "6. Similarity Filter", status: 'success', detail: `Filtered: ${filteredCandidates.length} match(es)` }, 
                        { name: "7. Selection", status: 'success', detail: `Selected: "${keyword}"` },
                        { name: "8. Vector Search", status: 'success', detail: `ID: ${topAudio?.file_title || 'N/A'}, Sim: ${topAudio?.score?.toFixed(4) ?? 'N/A'}`, time: timings.search },
                        topAudio 
                            ? { name: "9. Selected Audio", status: 'success', detail: `${topAudio.file_title}\nTitle: ${topAudio.title || 'Unknown'}` }
                            : { name: "9. Selected Audio", status: 'error', detail: "No recommendation found" },
                        { name: "10. Audio Playback", status: 'pending', detail: "Loading audio stream..." }
                     ];
                } else {
                    // Regular Mode Steps
                    newSteps = [
                        { name: "1. User Input", status: 'success', detail: `"${combinedContext.slice(0, 30)}..."` },
                        { name: "2. System Prompt", status: 'success', detail: (systemPrompt || "Default").slice(0, 30) + "..." },
                        { name: "3. GPT Analysis", status: 'success', detail: `API Call (${recData.modelName || 'Unknown'})`, time: timings.llm },
                        { name: "4. Keyword Output", status: 'success', detail: `Generated ${recData.allCandidates?.length || 0} keywords` },
                        { name: "5. Embedding Gen", status: 'success', detail: `Input: "${keyword}"`, time: timings.embedding },
                        { name: "6. Vector Search", status: 'success', detail: `ID: ${topAudio?.file_title || 'N/A'}, Score: ${topAudio?.score?.toFixed(4) ?? 'N/A'}`, time: timings.search },
                        topAudio 
                            ? { name: "7. Selected Audio", status: 'success', detail: `${topAudio.file_title}\nTitle: ${topAudio.title || 'Unknown'}` }
                            : { name: "7. Selected Audio", status: 'error', detail: "No recommendation found" },
                        { name: "8. Audio Playback", status: 'pending', detail: "Loading audio stream..." }
                    ];
                }
  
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
                    rawLlmResponse: recData.rawLlmResponse,
                    
                    // Add rich data fields for ProcessTable to render
                    themeDebug: recData.themeDebug,
                    allCandidates: recData.allCandidates
                };
            });
  
            
            if (topAudio && topAudio.file_title) {
                // 2. Play Audio via State
                const audioUrl = `/api/serve-audio?file=${encodeURIComponent(topAudio.file_title)}`;
                
                setCurrentAudio({
                    id: crypto.randomUUID(),
                    url: audioUrl,
                    title: topAudio.file_title,
                    description: topAudio.title || topAudio.name
                });
                
                const soundStartTime = Date.now();
                
                updateLog(log => {
                    const newSteps = [...log.steps];
                    const playbackStepIndex = newSteps.findIndex(s => s.name.includes("Audio Playback"));
                    if (playbackStepIndex !== -1) {
                        newSteps[playbackStepIndex] = { name: newSteps[playbackStepIndex].name, status: 'success', detail: "Ready to Play", time: 0 };
                    }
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
        
        const audioUrl = `/api/serve-audio?file=${encodeURIComponent(log.file_title)}`;
        setCurrentAudio({
            id: crypto.randomUUID(),
            url: audioUrl,
            title: log.file_title,
            description: log.name || "Replay"
        });
    };

    return { handleRecommendAudio, isAnalyzing, handleReplay, currentAudio, closeAudio };
}
