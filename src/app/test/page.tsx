"use client";

import { useState, useEffect } from "react";
import { Check, X, Loader2, Play, Volume2, ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";

type TestStatus = "idle" | "running" | "success" | "error";

interface TestItem {
  id: string;
  name: string;
  status: TestStatus;
  message?: string;
  details?: string; // Added details field
}

export default function TestPage() {
  const router = useRouter();
  const [tests, setTests] = useState<TestItem[]>([
    { id: "speech", name: "Browser Speech API", status: "idle" },
    { id: "analyze", name: "Backend Analysis API", status: "idle" },
    { id: "recommend", name: "Audio Recommendation API", status: "idle" },
    { id: "serve", name: "Audio File Serving", status: "idle" },
  ]);

  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  
  // Manual Search State
  const [manualSearchResult, setManualSearchResult] = useState<{
      status: 'idle' | 'running' | 'success' | 'error';
      data?: any;
      keyword?: string;
      details?: string;
      latency?: number;
      error?: string;
  } | null>(null);

  const runManualSearch = async (text: string) => {
      setManualSearchResult({ status: 'running' });
      const startTime = Date.now();
      try {
          // Get settings for prompt if needed, OR just use default FSD50K prompt since this IS FSD50K test
          // We should probably read the FSD50K prompt setting to be accurate to what the main app uses.
          let systemPrompt = undefined;
          try {
             const settings = JSON.parse(localStorage.getItem("transcription-app-settings") || "{}");
             systemPrompt = settings.fsd50kPrompt;
          } catch {}

          const res = await fetch("/api/recommend-audio-embedding", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ text, systemPrompt }),
          });
          
          const data = await res.json();
          const latency = Date.now() - startTime;
          
          if (res.ok && data.recommendations && data.recommendations.length > 0) {
              // Extract keyword from detailed logs or response if available. 
              // The API returns 'rawLlmResponse' which might contain the keyword, or we parse 'fullPrompt'.
              // Ideally API should return it, but for now let's try to grab it from the logs or just show "N/A"
              // Actually our API logic logs it. 
              // Let's just show full detail.
              
              // Use extractedKeyword if available, otherwise fallback to parsing logic
              let keyword = data.extractedKeyword || "See details";
              
              if (!data.extractedKeyword) {
                  try {
                      if (data.rawLlmResponse) {
                           const parsed = JSON.parse(data.rawLlmResponse);
                           if (parsed.recommendations) keyword = parsed.recommendations[0];
                      }
                  } catch {}
              }

              setManualSearchResult({
                  status: 'success',
                  data: data.recommendations[0],
                  keyword,
                  details: JSON.stringify(data, null, 2),
                  latency
              });
          } else {
              setManualSearchResult({
                  status: 'error',
                  error: data.error || "No results found",
                  details: JSON.stringify(data, null, 2),
                  latency
              });
          }

      } catch (e: any) {
          setManualSearchResult({
              status: 'error',
              error: e.toString(),
              latency: Date.now() - startTime
          });
      }
  };

  const updateTest = (id: string, status: TestStatus, message?: string, details?: string) => {
    setTests((prev) =>
      prev.map((t) => (t.id === id ? { ...t, status, message, details } : t))
    );
  };

  const runAllTests = async () => {
    // Reset
    setTests((prev) => prev.map((t) => ({ ...t, status: "idle", message: "", details: undefined })));
    setAudioUrl(null);

    // 1. Speech API
    updateTest("speech", "running");
    try {
      const SpeechRecognition =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRecognition) {
        updateTest("speech", "success", "Supported", "Found: window.SpeechRecognition or window.webkitSpeechRecognition");
      } else {
        updateTest("speech", "error", "Not supported", "window.SpeechRecognition is undefined");
      }
    } catch (e: any) {
      updateTest("speech", "error", "Check failed", e.toString());
    }

    // 2. Analyze API
    updateTest("analyze", "running");
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: "テスト用テキスト" }),
      });
      const text = await res.text();
      // Try parsing JSON for pretty print
      let details = text;
      try {
          details = JSON.stringify(JSON.parse(text), null, 2);
      } catch {}

      if (res.ok) {
        updateTest("analyze", "success", "OK", `Status: ${res.status}\nResponse:\n${details}`);
      } else {
        updateTest("analyze", "error", `Status: ${res.status}`, `Response:\n${details}`);
      }
    } catch (e: any) {
      updateTest("analyze", "error", "Fetch failed", e.toString());
    }

    // 3. Recommend Audio API
    updateTest("recommend", "running");
    let recommendedFile = "";
    try {
      const res = await fetch("/api/recommend-audio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: "楽しい気持ちでいっぱいです" }),
      });
      const text = await res.text();
      let data: any = {};
      let details = text;
      try {
          data = JSON.parse(text);
          details = JSON.stringify(data, null, 2);
      } catch {}

      if (res.ok) {
        if (data.recommendations && data.recommendations.length > 0) {
            recommendedFile = data.recommendations[0].file_title;
            updateTest("recommend", "success", `OK (Found: ${recommendedFile})`, `Response:\n${details}`);
        } else {
            updateTest("recommend", "error", "No recommendations", `Response:\n${details}`);
        }
      } else {
        updateTest("recommend", "error", `Status: ${res.status}`, `Response:\n${details}`);
      }
    } catch (e: any) {
      updateTest("recommend", "error", "Fetch failed", e.toString());
    }

    // 4. Serve Audio API
    if (recommendedFile) {
        updateTest("serve", "running");
        try {
            const url = `/api/serve-audio?file=${recommendedFile}`;
            const detailsMsg = `Requesting: ${url}`;
            
            // Check headers first to ensure 200 OK (optional, but good for debugging)
            const headRes = await fetch(url, { method: 'HEAD' });
            
            if (headRes.ok) {
                 // Try loading
                 updateTest("serve", "running", "Loading audio...", `${detailsMsg}\nHEAD Status: ${headRes.status}`);
                 const audio = new Audio(url);
                 await new Promise((resolve, reject) => {
                    audio.oncanplaythrough = resolve;
                    audio.onerror = reject;
                    audio.src = url; 
                    audio.load();
                 });

                 setAudioUrl(url);
                 updateTest("serve", "success", "Ready to play", `${detailsMsg}\nHEAD Status: ${headRes.status}\nAudio load success.`);
            } else {
                 updateTest("serve", "error", `Status: ${headRes.status}`, `${detailsMsg}\nHEAD Status: ${headRes.status}\nContent-Type: ${headRes.headers.get('content-type')}`);
            }

        } catch (e: any) {
             updateTest("serve", "error", "Failed to load audio", e.toString());
        }
    } else {
        updateTest("serve", "idle", "Skipped (Dependency missing)", "Waiting for recommendation API success...");
    }
  };

   return (
    <main className="h-screen w-full bg-gray-50 p-8 font-sans overflow-y-auto">
      <div className="max-w-3xl mx-auto space-y-8">
        <header className="flex items-center gap-4">
            <button 
                onClick={() => router.push("/")}
                className="p-2 rounded hover:bg-gray-200 transition text-gray-600"
            >
                <ArrowLeft className="w-6 h-6" />
            </button>
            <h1 className="text-3xl font-bold text-gray-800">System Diagnosis</h1>
        </header>

        <section className="bg-white p-8 rounded-lg shadow-sm border border-gray-200">
            <div className="flex justify-between items-center mb-6">
                <div>
                   <p className="text-gray-500">Run diagnostics to verify system health.</p>
                </div>
                <button
                    onClick={runAllTests}
                    className="flex items-center gap-2 px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded shadow-sm transition"
                >
                    <Play className="w-4 h-4" /> Run All Tests
                </button>
            </div>

            <div className="space-y-4">
                {tests.map(test => (
                    <div key={test.id} className="bg-gray-50 rounded border border-gray-100 overflow-hidden">
                        <div className="flex items-center justify-between p-4">
                            <div className="flex items-center gap-3">
                                <StatusIcon status={test.status} />
                                <span className="font-medium text-gray-700">{test.name}</span>
                            </div>
                            <span className="text-sm text-gray-500 font-mono">
                                {test.message || (test.status === 'idle' ? 'Waiting...' : '')}
                            </span>
                        </div>
                        
                        {test.details && (
                             <details className="px-4 pb-2 text-xs" open={test.status === 'error'}>
                                 <summary className="cursor-pointer text-indigo-600 hover:text-indigo-800 font-medium mb-2 select-none w-fit">View Details</summary>
                                 <div className="p-4 bg-gray-900 text-gray-100 rounded mb-3 font-mono whitespace-pre-wrap break-all max-h-[600px] overflow-y-auto text-sm border border-gray-700 shadow-inner">
                                     {test.details}
                                 </div>
                             </details>
                        )}
                    </div>
                ))}
            </div>

            {audioUrl && (
                <div className="mt-8 p-4 bg-indigo-50 border border-indigo-100 rounded flex items-center justify-between">
                    <span className="text-indigo-900 font-medium text-sm flex items-center gap-2">
                        <Volume2 className="w-4 h-4"/> Audio Test Ready
                    </span>
                    <audio controls src={audioUrl} className="h-8" />
                </div>
            )}

            {/* Cache Status Monitor */}
            <div className="mt-8 pt-8 border-t border-gray-200">
                <CacheStatusMonitor />
            </div>

            {/* Manual Embedding Search Section */}
            <div className="mt-12 pt-8 border-t border-gray-200">
                <h3 className="text-lg font-bold text-gray-800 mb-4">Manual Embedding Search (FSD50K)</h3>
                <div className="space-y-4">
                    <div className="flex gap-2">
                        <input 
                            type="text" 
                            placeholder="Enter text to search (e.g., 'Happy office atmosphere')" 
                            className="flex-1 p-3 border border-gray-300 rounded focus:ring-2 focus:ring-indigo-500 outline-none"
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                    const val = (e.target as HTMLInputElement).value;
                                    if (val) runManualSearch(val);
                                }
                            }}
                            id="manual-search-input"
                        />
                        <button 
                            onClick={() => {
                                const el = document.getElementById('manual-search-input') as HTMLInputElement;
                                if (el && el.value) runManualSearch(el.value);
                            }}
                            disabled={manualSearchResult?.status === 'running'}
                            className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded shadow-sm transition whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                        >
                            {manualSearchResult?.status === 'running' ? (
                                <div className="flex flex-col items-center">
                                    <span className="flex items-center gap-2">
                                        <Loader2 className="w-4 h-4 animate-spin" /> Searching...
                                    </span>
                                    <span className="text-[9px] font-normal opacity-90">
                                        (May take time on first load)
                                    </span>
                                </div>
                            ) : "Search"}
                        </button>
                    </div>

                    {manualSearchResult && (
                        <div className="bg-gray-50 rounded border border-gray-200 p-4 space-y-3">
                            <div className="flex items-center justify-between">
                                <span className={`font-bold ${manualSearchResult.status === 'success' ? 'text-green-600' : 'text-red-500'}`}>
                                    {manualSearchResult.status === 'success' ? 'Found Match' : 'Error'}
                                </span>
                                <span className="text-xs text-gray-500 font-mono">
                                    Latency: {manualSearchResult.latency}ms
                                </span>
                            </div>
                            
                            {manualSearchResult.data && (
                                <div className="space-y-2">
                                     <div className="text-sm">
                                        <span className="font-semibold text-gray-700">Keyword:</span> {manualSearchResult.keyword}
                                     </div>
                                     <div className="text-sm">
                                        <span className="font-semibold text-gray-700">Top Match:</span> {manualSearchResult.data.name}
                                     </div>
                                     <div className="text-sm">
                                        <span className="font-semibold text-gray-700">File ID:</span> {manualSearchResult.data.file_title}
                                     </div>

                                     <AudioPlayer fileTitle={manualSearchResult.data.file_title} />
                                     
                                     <details className="mt-2">
                                        <summary className="text-xs text-indigo-600 cursor-pointer">View Raw API Response</summary>
                                        <pre className="mt-2 p-2 bg-gray-900 text-gray-100 text-xs rounded overflow-x-auto">
                                            {manualSearchResult.details}
                                        </pre>
                                     </details>
                                </div>
                            )}
                            
                            {manualSearchResult.error && (
                                <p className="text-red-600 text-sm">{manualSearchResult.error}</p>
                            )}
                        </div>
                    )}
                </div>
            </div>

        </section>
      </div>
    </main>
  );
}

function StatusIcon({ status }: { status: TestStatus }) {
    switch (status) {
        case "running":
            return <Loader2 className="w-5 h-5 text-blue-500 animate-spin" />;
        case "success":
            return <Check className="w-5 h-5 text-green-500 bg-green-100 rounded-full p-0.5" />;
        case "error":
            return <X className="w-5 h-5 text-red-500 bg-red-100 rounded-full p-0.5" />;
        default:
            return <div className="w-5 h-5 rounded-full border-2 border-gray-300" />;
    }
}

function AudioPlayer({ fileTitle }: { fileTitle: string }) {
    const [url, setUrl] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(false);

    const load = () => {
        setLoading(true);
        setError(false);
        // Direct stream URL
        const streamUrl = `/api/serve-audio?file=${fileTitle}`;
        // Verify it works with HEAD
        fetch(streamUrl, { method: 'HEAD' })
            .then(res => {
                if(res.ok) setUrl(streamUrl);
                else setError(true);
            })
            .catch(() => setError(true))
            .finally(() => setLoading(false));
    };

    if (loading) return <span className="text-xs text-blue-500 flex items-center gap-1"><Loader2 className="w-3 h-3 animate-spin"/> Loading audio...</span>;
    if (error) return <span className="text-xs text-red-500">Failed to load audio</span>;

    if (!url) {
        return (
            <button 
                onClick={load}
                className="text-xs bg-indigo-100 text-indigo-700 px-2 py-1 rounded hover:bg-indigo-200 transition flex items-center gap-1 w-fit"
            >
                <Play className="w-3 h-3" /> Load Audio
            </button>
        );
    }

    return <audio controls src={url} className="h-8 w-full max-w-xs" autoPlay />;
}

function CacheStatusMonitor() {
    const [status, setStatus] = useState<'idle'|'loading'|'ready'|'unknown'>('unknown');
    const [count, setCount] = useState(0);
    
    const checkStatus = async () => {
        try {
            const res = await fetch('/api/recommend-audio-embedding');
            const data = await res.json();
            setStatus(data.status);
            setCount(data.count);
        } catch {
            setStatus('unknown');
        }
    };

    useEffect(() => {
        checkStatus();
        const interval = setInterval(checkStatus, 2000);
        return () => clearInterval(interval);
    }, []);

    const total = 52000; // Approx
    const progress = Math.min(100, (count / total) * 100);

    return (
        <div className="bg-white p-4 rounded border border-gray-200 shadow-sm">
            <h3 className="text-md font-bold text-gray-700 mb-2">Embedding Memory Cache Status</h3>
            <div className="flex items-center gap-4 mb-2">
                <div className={`px-3 py-1 rounded-full text-xs font-bold ${
                    status === 'ready' ? 'bg-green-100 text-green-700' :
                    status === 'loading' ? 'bg-yellow-100 text-yellow-700' :
                    'bg-gray-100 text-gray-600'
                }`}>
                    {status.toUpperCase()}
                </div>
                <span className="text-sm text-gray-500 font-mono">
                    Vectors Loaded: {count.toLocaleString()}
                </span>
            </div>
            {status === 'loading' && (
                <div className="w-full bg-gray-200 rounded-full h-2.5">
                    <div className="bg-indigo-600 h-2.5 rounded-full transition-all duration-500" style={{ width: `${progress}%` }}></div>
                </div>
            )}
            {status === 'idle' && (
                 <div className="mt-2 text-center">
                     <p className="text-xs text-gray-400 mb-2">
                        Cache is empty. Load it into memory to enable fast search.
                     </p>
                     <button 
                        onClick={() => fetch('/api/recommend-audio-embedding?trigger=true')}
                        className="text-xs bg-indigo-600 text-white px-3 py-1 rounded hover:bg-indigo-700 transition shadow-sm"
                     >
                        Start Loading Cache (Background)
                     </button>
                 </div>
            )}
        </div>
    );
}
