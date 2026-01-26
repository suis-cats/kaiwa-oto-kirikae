"use client";

import { useState, useRef, useEffect } from "react";
import { Loader2, Play } from "lucide-react";
import { TestResult, TestStatus } from "@/tests/types";
import { JsonViewer } from "@/components/JsonViewer";

export function ManualValidationTools() {
    // Manual Search State
    const [manualInput, setManualInput] = useState("");
    const [manualResult, setManualResult] = useState<TestResult | null>(null);

    return (
        <div className="space-y-6 max-w-2xl mx-auto">
            <h2 className="text-lg font-bold text-gray-800 border-b border-gray-200 pb-2">Manual Validation Tools</h2>
            
            {/* Cache Status */}
            <section className="bg-white rounded-lg border border-gray-200 shadow-sm p-4">
                 <h3 className="text-sm font-bold text-gray-700 mb-3">Vector Cache Status</h3>
                 <CacheStatusMonitor />
            </section>

            {/* Manual Search */}
            <section className="bg-white rounded-lg border border-gray-200 shadow-sm p-4">
                <h3 className="text-sm font-bold text-gray-700 mb-2">Manual Embedding Search (Single Request)</h3>
                <p className="text-xs text-gray-500 mb-3">Check how a specific text is processed by the current API configuration.</p>
                <div className="flex gap-2 mb-2">
                    <input 
                        className="flex-1 border p-2 rounded text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                        placeholder="Type text to analyze..."
                        value={manualInput}
                        onChange={e => setManualInput(e.target.value)}
                        onKeyDown={e => e.key === 'Enter' && manualInput && document.getElementById('manual-btn')?.click()}
                    />
                    <button 
                        id="manual-btn"
                        onClick={async () => {
                            if (!manualInput) return;
                            setManualResult(null);
                            const start = Date.now();
                            try {
                            const res = await fetch("/api/recommend-audio-embedding", {
                                method: "POST", headers: {"Content-Type":"application/json"},
                                body: JSON.stringify({ 
                                    text: manualInput
                                    // systemPrompt omitted -> Direct mode
                                })
                            });
                            const data = await res.json();
                            setManualResult({ 
 
                                status: res.ok ? "success" : "error", 
                                message: res.ok ? "Found" : "Error",
                                details: JSON.stringify(data, null, 2),
                                latency: Date.now() - start
                            });
                            } catch (e: any) {
                                setManualResult({ status: "error", message: "Ex", details: e.toString() });
                            }
                        }}
                        className="bg-indigo-600 text-white px-4 rounded hover:bg-indigo-700 text-sm font-bold"
                    >
                        Go
                    </button>
                </div>

                {manualResult && (
                    <div className={`p-4 rounded border text-sm mt-4 ${
                        manualResult.status === 'success' ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'
                    }`}>
                        <div className="flex justify-between font-bold mb-2">
                            <span>{manualResult.status.toUpperCase()}</span>
                            <span>{manualResult.latency}ms</span>
                        </div>
                        
                        <JsonViewer 
                            data={manualResult.details || "{}"} 
                            title="Result Details"
                            initialExpanded={true}
                        />
                        
                        {/* Quick Player for First Result */}
                        {(() => {
                            try {
                                const d = JSON.parse(manualResult.details || "{}");
                                const file = d.recommendations?.[0]?.file_title;
                                if (file) return (
                                    <div className="mt-3 pt-3 border-t border-black/10">
                                        <AudioPlayer fileTitle={file} />
                                    </div>
                                );
                            } catch {}
                        })()}
                    </div>
                )}
            </section>
        </div>
    );
}


// --- Helpers ---

// Minimal Audio Player
function AudioPlayer({ fileTitle }: { fileTitle: string }) {
    const [url, setUrl] = useState<string | null>(null);
    const [error, setError] = useState(false);

    const load = () => {
        const u = `/api/serve-audio?file=${fileTitle}`;
        fetch(u, { method: 'HEAD' }).then(r => r.ok ? setUrl(u) : setError(true)).catch(() => setError(true));
    };

    if (error) return <span className="text-red-500 font-bold">Audio Load Failed</span>;
    if (!url) return <button onClick={load} className="text-indigo-600 underline hover:text-indigo-800">Play Audio ({fileTitle})</button>;
    return <audio controls src={url} className="w-full h-8 mt-1" autoPlay />;
}

// Cache Monitor
function CacheStatusMonitor() {
    const [status, setStatus] = useState<any>({status: 'unknown', count: 0});
    // Use intervalRef to avoid accumulating intervals if strict mode or fast refresh
    const intervalRef = useRef<NodeJS.Timeout | null>(null);

    const check = async () => {
        try {
            const res = await fetch('/api/recommend-audio-embedding');
            const data = await res.json();
            setStatus(data);
        } catch {}
    };

    useEffect(() => {
        check();
        const i = setInterval(check, 5000);
        return () => clearInterval(i);
    }, []);

    return (
        <div className="bg-gray-100 p-3 rounded text-sm">
            <div className="flex justify-between items-center mb-2">
                <span className="text-gray-600">Status: <strong className="text-gray-800">{status.status}</strong></span>
                <span className="font-mono bg-white px-2 py-0.5 rounded border border-gray-200">{status.count?.toLocaleString()} loaded</span>
            </div>
            {status.status === 'idle' && (
                <button onClick={() => fetch('/api/recommend-audio-embedding?trigger=true')} className="w-full bg-blue-600 text-white py-1.5 rounded font-bold hover:bg-blue-700 transition">
                    Load Cache to Memory
                </button>
            )}
             {status.status === 'ready' && (
                <button onClick={() => fetch('/api/recommend-audio-embedding?unload=true')} className="w-full bg-white border border-red-200 text-red-600 py-1.5 rounded hover:bg-red-50 transition">
                    Unload Cache
                </button>
            )}
            {status.status === 'loading' && (
                <div className="w-full bg-gray-200 py-1.5 rounded text-center text-gray-500 flex items-center justify-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" /> Loading...
                </div>
            )}
        </div>
    );
}
