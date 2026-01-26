"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, Trash2, Calendar, Clock, Download, Edit2, Check, X, Copy } from "lucide-react";

export default function HistoryPage() {
  const router = useRouter();
  const [sessions, setSessions] = useState<any[]>([]);
  const [selectedSession, setSelectedSession] = useState<any | null>(null);
  
  // Edit State
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [editTitle, setEditTitle] = useState("");

  useEffect(() => {
    const saved = localStorage.getItem("transcription-app-history");
    if (saved) {
        try {
            setSessions(JSON.parse(saved));
        } catch (e) {
            console.error("Failed to load history", e);
        }
    }
  }, []);

  const handleDelete = (id: string, e: React.MouseEvent) => {
      e.stopPropagation();
      if (!confirm("Delete this session permanently?")) return;
      
      const newSessions = sessions.filter(s => s.id !== id);
      setSessions(newSessions);
      localStorage.setItem("transcription-app-history", JSON.stringify(newSessions));
      
      if (selectedSession?.id === id) {
          setSelectedSession(null);
      }
  };

  const handleStartEdit = () => {
      if (!selectedSession) return;
      setEditTitle(selectedSession.title);
      setIsEditingTitle(true);
  };

  const handleSaveTitle = () => {
      if (!selectedSession || !editTitle.trim()) return;
      
      const updatedSessions = sessions.map(s => 
          s.id === selectedSession.id ? { ...s, title: editTitle } : s
      );
      
      setSessions(updatedSessions);
      setSelectedSession({ ...selectedSession, title: editTitle });
      localStorage.setItem("transcription-app-history", JSON.stringify(updatedSessions));
      setIsEditingTitle(false);
  };

  const handleDownloadJSON = () => {
      if (!selectedSession) return;
      
      const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(selectedSession, null, 2));
      const downloadAnchorNode = document.createElement('a');
      downloadAnchorNode.setAttribute("href", dataStr);
      downloadAnchorNode.setAttribute("download", `session_${selectedSession.date.replace(/\//g, '-')}_${selectedSession.startTime.replace(/:/g, '')}.json`);
      document.body.appendChild(downloadAnchorNode); // required for firefox
      downloadAnchorNode.click();
      downloadAnchorNode.remove();
  };

  return (
    <main className="flex flex-col h-screen bg-gray-100 text-gray-900 font-sans overflow-hidden">
      <header className="flex items-center gap-4 bg-white border-b border-gray-300 p-4 shadow-sm shrink-0">
         <button 
            onClick={() => router.push("/")}
            className="flex items-center gap-1 text-gray-600 hover:text-gray-900 transition"
         >
             <ChevronLeft className="w-5 h-5" /> Back to Recording
         </button>
         <h1 className="text-xl font-bold text-gray-800">Session History</h1>
      </header>
      
      <div className="flex flex-1 min-h-0">
          {/* Sidebar List */}
          <aside className="w-[300px] bg-white border-r border-gray-200 overflow-y-auto p-4 flex flex-col gap-3">
             {sessions.length === 0 && (
                 <div className="text-gray-400 text-center mt-10 italic">No history found.</div>
             )}
             
             {sessions.map(session => (
                 <div 
                    key={session.id}
                    onClick={() => {
                        setSelectedSession(session);
                        setIsEditingTitle(false); // Reset edit mode on switch
                    }}
                    className={`
                        p-3 rounded border cursor-pointer transition
                        ${selectedSession?.id === session.id 
                            ? "bg-blue-50 border-blue-300 ring-1 ring-blue-200" 
                            : "bg-white border-gray-200 hover:border-gray-300 hover:bg-gray-50"
                        }
                    `}
                 >
                    <h3 className="font-semibold text-gray-800 text-sm truncate mb-1">
                        {session.title}
                    </h3>
                    <div className="flex justify-between items-center text-xs text-gray-500">
                        <span className="flex items-center gap-1"><Calendar className="w-3 h-3"/> {session.date}</span>
                        <div className="flex items-center gap-2">
                             <span>{session.startTime}</span>
                             <button
                                onClick={(e) => handleDelete(session.id, e)}
                                className="text-gray-300 hover:text-red-500 transition"
                                title="Delete Session"
                             >
                                <Trash2 className="w-3.5 h-3.5" />
                             </button>
                        </div>
                    </div>
                 </div>
             ))}
          </aside>

          {/* Details View */}
          <section className="flex-1 bg-gray-50 p-6 overflow-y-auto">
              {selectedSession ? (
                  <div className="w-full px-8 space-y-6 h-full flex flex-col">
                      <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200 shrink-0">
                          
                          {/* Header of Details */}
                          <div className="flex justify-between items-start mb-4 border-b border-gray-100 pb-4">
                              <div className="flex-1">
                                  {isEditingTitle ? (
                                      <div className="flex items-center gap-2 mb-2">
                                          <input 
                                              value={editTitle}
                                              onChange={(e) => setEditTitle(e.target.value)}
                                              className="flex-1 text-2xl font-bold text-gray-900 border-b-2 border-blue-500 focus:outline-none bg-transparent"
                                              autoFocus
                                          />
                                          <button onClick={handleSaveTitle} className="p-1 bg-blue-100 text-blue-600 rounded hover:bg-blue-200"><Check className="w-5 h-5" /></button>
                                          <button onClick={() => setIsEditingTitle(false)} className="p-1 bg-gray-100 text-gray-600 rounded hover:bg-gray-200"><X className="w-5 h-5" /></button>
                                      </div>
                                  ) : (
                                       <div className="flex items-center gap-3 mb-2">
                                          <h2 className="text-2xl font-bold text-gray-900">{selectedSession.title}</h2>
                                          <button 
                                            onClick={handleStartEdit}
                                            className="text-gray-400 hover:text-blue-600 transition"
                                            title="Edit Title"
                                          >
                                              <Edit2 className="w-4 h-4" />
                                          </button>
                                      </div>
                                  )}
                                  
                                  <div className="flex gap-4 text-sm text-gray-500">
                                      <span className="flex items-center gap-1"><Calendar className="w-4 h-4"/> {selectedSession.date}</span>
                                      <span className="flex items-center gap-1"><Clock className="w-4 h-4"/> {selectedSession.startTime} - {selectedSession.endTime}</span>
                                  </div>
                              </div>

                              <button
                                onClick={handleDownloadJSON}
                                className="flex items-center gap-2 px-4 py-2 bg-gray-800 hover:bg-gray-900 text-white rounded text-sm transition"
                                title="Download as JSON"
                              >
                                  <Download className="w-4 h-4" /> Export JSON
                              </button>
                          </div>
                      </div>

                      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 flex-1 min-h-0">
                          {/* Col 1: Transcription */}
                          <div className="space-y-4 bg-white p-4 rounded-lg shadow-sm border border-gray-200 overflow-y-auto">
                              <h3 className="font-bold text-gray-700 border-b pb-2 sticky top-0 bg-white">Transcription</h3>
                              <div className="space-y-4">
                                  {selectedSession.transcriptionLogs.map((log: any) => (
                                      <div key={log.id}>
                                          <span className="text-xs font-mono text-gray-400 block mb-1">{log.timestamp}</span>
                                          <p className="text-gray-800 leading-relaxed text-sm">{log.text}</p>
                                      </div>
                                  ))}
                              </div>
                          </div>
                          
                          {/* Col 2: AI Analysis */}
                          <div className="space-y-4 bg-white p-4 rounded-lg shadow-sm border border-gray-200 overflow-y-auto">
                              <h3 className="font-bold text-gray-700 border-b pb-2 sticky top-0 bg-white">AI Analysis</h3>
                              <div className="space-y-3">
                                  {(selectedSession.analysisLogs || []).map((log: any) => (
                                      <div key={log.id} className="p-3 bg-blue-50/50 border border-blue-100 rounded-md">
                                           <span className="text-xs font-mono text-blue-400 block mb-1">{log.timestamp}</span>
                                           <p className="text-sm text-gray-800 whitespace-pre-wrap leading-relaxed">{log.content}</p>
                                      </div>
                                  ))}
                                  {(!selectedSession.analysisLogs || selectedSession.analysisLogs.length === 0) && (
                                     <p className="text-gray-400 text-sm italic">No analysis logs.</p>
                                  )}
                              </div>
                          </div>

                          {/* Col 3: Audio Logs (Wider & Detailed) */}
                          <div className="space-y-4 bg-white p-4 rounded-lg shadow-sm border border-gray-200 overflow-y-auto">
                              <h3 className="font-bold text-gray-700 border-b pb-2 sticky top-0 bg-white">Audio Recommendation Logs</h3>
                              <div className="space-y-4">
                                  {(selectedSession.audioLogs || []).map((log: any) => (
                                      <div key={log.id} className="p-4 border rounded-md bg-indigo-50/30 border-indigo-100 shadow-sm">
                                           <div className="flex justify-between items-center mb-2">
                                               <p className="font-bold text-indigo-900 text-lg">{log.name}</p>
                                               <span className="font-mono text-xs text-indigo-500 bg-indigo-50 px-2 py-1 rounded border border-indigo-100">
                                                   {log.timestamp}
                                               </span>
                                           </div>
                                           
                                           <div className="flex gap-4 text-xs font-mono text-gray-600 mb-3 bg-white p-2 rounded border border-indigo-50">
                                               <div><span className="text-gray-400">LLM:</span> <span className="font-bold">{log.timings?.llmLatency}ms</span></div>
                                               <div><span className="text-gray-400">Total:</span> <span className="font-bold">{log.timings?.totalLatency}ms</span></div>
                                           </div>
                                           
                                           <details className="text-xs group">
                                               <summary className="cursor-pointer text-indigo-600 hover:text-indigo-800 font-bold select-none flex items-center gap-1 p-1 hover:bg-indigo-50 rounded transition w-fit">
                                                   ▶ Show Full Details
                                               </summary>
                                               <div className="mt-3 space-y-4 px-1">
                                                   <DetailSection title="Context Input" content={log.fullInput} />
                                                   <DetailSection title="Full Prompt" content={log.fullPrompt} />
                                                   <DetailSection title="Raw Response" content={log.rawLlmResponse} isJson />
                                               </div>
                                           </details>
                                      </div>
                                  ))}
                                  {(!selectedSession.audioLogs || selectedSession.audioLogs.length === 0) && (
                                     <p className="text-gray-400 text-sm italic">No audio logs.</p>
                                  )}
                              </div>
                          </div>
                      </div>
                  </div>
              ) : (
                  <div className="h-full flex flex-col items-center justify-center text-gray-400">
                      <p>Select a session to view details</p>
                  </div>
              )}
          </section>
      </div>
    </main>
  );
}

function DetailSection({ title, content, isJson = false }: { title: string, content: string, isJson?: boolean }) {
    const handleCopy = (e: React.MouseEvent) => {
        e.stopPropagation();
        navigator.clipboard.writeText(content);
        // Could show a toast, but keeping it simple
        alert("Copied to clipboard!");
    };

    return (
        <div className="relative group/section">
            <div className="flex justify-between items-center mb-1">
                 <p className="font-bold text-gray-600">{title}</p>
                 <button 
                    onClick={handleCopy}
                    className="flex items-center gap-1 text-[10px] text-gray-400 hover:text-blue-600 bg-gray-50 hover:bg-white px-2 py-0.5 rounded border border-transparent hover:border-gray-200 transition"
                 >
                     <Copy className="w-3 h-3" /> Copy
                 </button>
            </div>
            
            <div className={`
                bg-white p-2 rounded border border-gray-200 text-gray-700 text-xs font-mono
                max-h-[300px] overflow-y-auto whitespace-pre-wrap break-all
            `}>
                {isJson ? (
                    // Try to format JSON if it looks like one
                    <pre>{(() => {
                        try { return JSON.stringify(JSON.parse(content), null, 2); }
                        catch { return content; }
                    })()}</pre>
                ) : content}
            </div>
        </div>
    );
}
