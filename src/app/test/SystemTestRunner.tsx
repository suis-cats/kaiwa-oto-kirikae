"use client";

import { useState, useRef, useEffect } from "react";
import { Check, X, Loader2, Play, RefreshCw, AlertTriangle, History, Trash2, XCircle } from "lucide-react";
import { SYSTEM_TEST_SUITES } from "@/tests/suites";
import { TestCase, TestResult, TestStatus, TestHistoryEntry } from "@/tests/types";
import { ProcessTable, ProcessLog } from "@/components/ProcessTable";
import { JsonViewer } from "@/components/JsonViewer";

interface TestState {
    status: TestStatus;
    message?: string;
    details?: string;
    logs: string[];
    latency?: number;
    playableFile?: string;
    structuredLog?: ProcessLog;
}

export function SystemTestRunner() {
    const [testStates, setTestStates] = useState<Record<string, TestState>>({});
    const [runningAll, setRunningAll] = useState(false);
    const [showHistory, setShowHistory] = useState(false);
    const [history, setHistory] = useState<TestHistoryEntry[]>([]);
    
    useEffect(() => {
        // Load history on mount
        const saved = localStorage.getItem("test-result-history");
        if (saved) {
            try {
                setHistory(JSON.parse(saved));
            } catch {}
        }
    }, []);

    const saveTestLog = (testId: string, testName: string, result: TestResult) => {
        const entry: TestHistoryEntry = {
            id: crypto.randomUUID(),
            testId,
            testName,
            status: result.status,
            timestamp: new Date().toLocaleTimeString(),
            message: result.message,
            details: result.details,
            structuredLog: result.structuredLog
        };
        
        setHistory(prev => {
            const newState = [entry, ...prev].slice(0, 100); // Keep last 100
            localStorage.setItem("test-result-history", JSON.stringify(newState));
            return newState;
        });
    };
  
    const addHistoryMarker = (msg: string) => {
         const entry: TestHistoryEntry = {
            id: crypto.randomUUID(),
            testId: "marker",
            testName: msg,
            status: "idle",
            timestamp: new Date().toLocaleTimeString(),
            message: "",
         };
         setHistory(prev => {
            const newState = [entry, ...prev].slice(0, 100);
            localStorage.setItem("test-result-history", JSON.stringify(newState));
            return newState;
        });
    };
  
    const clearHistory = () => {
        if(confirm("Clear all test history?")) {
          setHistory([]);
          localStorage.removeItem("test-result-history");
        }
    };

    const runTest = async (test: TestCase) => {
        setTestStates(prev => ({
            ...prev,
            [test.id]: { status: "running", logs: [] }
        }));
  
        const logger = (msg: string) => {
            setTestStates(prev => ({
                ...prev,
                [test.id]: { 
                    ...prev[test.id], 
                    logs: [...(prev[test.id]?.logs || []), msg] 
                }
            }));
        };
  
        try {
            const result = await test.run(logger);
            setTestStates(prev => ({
                ...prev,
                [test.id]: { 
                    ...prev[test.id], 
                    status: result.status, 
                    message: result.message,
                    details: result.details,
                    latency: result.latency,
                    playableFile: result.playableFile,
                    structuredLog: result.structuredLog
                }
            }));
            saveTestLog(test.id, test.name, result);
        } catch (e: any) {
             setTestStates(prev => ({
                ...prev,
                [test.id]: { 
                    ...prev[test.id], 
                    status: "error", 
                    message: "Exception",
                    details: e.toString()
                }
            }));
        }
    };
  
    const startAll = async () => {
        setRunningAll(true);
        setTestStates({});
        addHistoryMarker("=== RUN ALL TESTS START ===");
        
        for (const group of SYSTEM_TEST_SUITES) {
            for (const test of group.tests) {
                await runTest(test);
                // Small delay for visual pacing
                await new Promise(r => setTimeout(r, 200));
            }
        }
        setRunningAll(false);
    };

    return (
        <div className="space-y-6">
             <div className="flex justify-between items-center bg-white p-4 rounded-lg border border-gray-200 shadow-sm">
                 <div>
                     <h2 className="text-lg font-bold text-gray-800">System Diagnostic Suites</h2>
                     <p className="text-xs text-gray-500">Run standard connectivity and functional tests</p>
                 </div>
                 <div className="flex gap-2">
                     <button
                        onClick={startAll}
                        disabled={runningAll}
                        className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded shadow-sm disabled:opacity-50 transition text-sm"
                    >
                        {runningAll ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
                        {runningAll ? "Running..." : "Run All Suites"}
                    </button>
                    <button
                        onClick={() => setShowHistory(true)}
                        className="flex items-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold rounded shadow-sm transition text-sm"
                    >
                        <History className="w-4 h-4" />
                        History
                    </button>
                 </div>
             </div>

             <div className="space-y-4">
                {SYSTEM_TEST_SUITES.map(group => (
                    <section key={group.id} className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden">
                        <div className="bg-gray-50/50 px-4 py-3 border-b border-gray-100">
                            <h2 className="font-bold text-gray-800">{group.title}</h2>
                            <p className="text-xs text-gray-500">{group.description}</p>
                        </div>
                        <div className="divide-y divide-gray-100">
                            {group.tests.map(test => {
                                const state = testStates[test.id] || { status: "idle", logs: [] };
                                return (
                                    <div key={test.id} className="p-4 hover:bg-gray-50 transition-colors">
                                        <div className="flex items-center justify-between mb-2">
                                            <div className="flex items-center gap-3">
                                                <StatusBadge status={state.status} />
                                                <span className="font-medium text-gray-700 text-sm">{test.name}</span>
                                            </div>
                                            <div className="flex items-center gap-4">
                                                {state.playableFile && (
                                                    <div className="mr-2">
                                                        <AudioPlayer fileTitle={state.playableFile} />
                                                    </div>
                                                )}
                                                {state.latency !== undefined && (
                                                    <span className={`text-xs font-mono font-bold ${getStateColor(state.latency)}`}>
                                                        {state.latency}ms
                                                    </span>
                                                )}
                                                <button 
                                                    onClick={() => runTest(test)}
                                                    disabled={runningAll || state.status === 'running'}
                                                    className="p-1.5 text-gray-400 hover:text-indigo-600 rounded hover:bg-indigo-50 transition"
                                                    title="Run Single Test"
                                                >
                                                    {state.status === 'running' ? <Loader2 className="w-3.5 h-3.5 animate-spin"/> : <RefreshCw className="w-3.5 h-3.5"/>}
                                                </button>
                                            </div>
                                        </div>
                                        
                                        {/* Message / Logs */}
                                        <div className="pl-9 space-y-2">
                                            {state.message && (
                                                <p className={`text-xs font-medium ${
                                                    state.status === 'success' ? 'text-green-700' :
                                                    state.status === 'error' ? 'text-red-700' :
                                                    state.status === 'warning' ? 'text-yellow-700' : 'text-gray-500'
                                                }`}>
                                                    {state.message}
                                                </p>
                                            )}
                                            
                                            {/* Logs Stream */}
                                            {state.logs.length > 0 && state.status === 'running' && (
                                                <div className="text-[10px] font-mono text-gray-500 bg-gray-50 p-1.5 rounded border border-gray-100">
                                                    {state.logs.map((l, i) => <div key={i}>{'>'} {l}</div>)}
                                                </div>
                                            )}

                                            {/* Structured Table View */}
                                            {state.structuredLog && (
                                                <div className="mt-3">
                                                    <ProcessTable log={state.structuredLog} defaultExpanded={true} />
                                                </div>
                                            )}

                                            {/* Details Objects */}
                                            {state.details && !state.structuredLog && (
                                                <div className="mt-3">
                                                    <JsonViewer 
                                                        title="Raw Output" 
                                                        data={state.details} 
                                                        initialExpanded={false}
                                                    />
                                                </div>
                                            )}

                                            {/* Variable Check Visualization for FSD50K */}
                                            {test.id === 'rec-japanese-transcript' && (
                                                <SystemTestHistoryConsistency 
                                                    history={history} 
                                                    testId={test.id} 
                                                />
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </section>
                ))}
             </div>

             <HistoryModal 
                show={showHistory} 
                onClose={() => setShowHistory(false)} 
                history={history} 
                onClear={clearHistory} 
             />
        </div>
    )
}

// Sub-components used within SystemTestRunner

function StatusBadge({ status }: { status: TestStatus }) {
    if (status === 'idle') return <span className="w-2.5 h-2.5 rounded-full bg-gray-300 ring-2 ring-gray-100" />;
    if (status === 'running') return <Loader2 className="w-4 h-4 text-blue-500 animate-spin" />;
    if (status === 'success') return <Check className="w-4 h-4 text-white bg-green-500 rounded-full p-0.5" />;
    if (status === 'error') return <X className="w-4 h-4 text-white bg-red-500 rounded-full p-0.5" />;
    if (status === 'warning') return <AlertTriangle className="w-4 h-4 text-yellow-500" />;
    return null;
}

function getStateColor(latency: number) {
    if (latency < 500) return "text-green-600";
    if (latency < 1500) return "text-yellow-600";
    return "text-red-500";
}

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

function SystemTestHistoryConsistency({ history, testId }: { history: TestHistoryEntry[], testId: string }) {
    const relevantHistory = history
        .filter(h => h.testId === testId && h.structuredLog?.recommendations)
        .slice(0, 5);
    
    if (relevantHistory.length === 0) return <div className="text-[10px] text-gray-400 italic">No history available yet.</div>;

    const tops = relevantHistory.map(h => h.structuredLog?.recommendations?.[0]?.file_title).filter(Boolean);
    const uniqueTops = new Set(tops);
    const isConsistent = uniqueTops.size === 1 && tops.length > 1;
    
    return (
        <div className="mt-4 pt-3 border-t border-gray-100">
            <h4 className="text-xs font-bold text-gray-500 mb-2">Variability Check (Last 5 Runs)</h4>
            
            <div className={`mb-3 p-2 rounded text-xs border ${
                isConsistent ? "bg-green-50 border-green-200 text-green-700" : "bg-yellow-50 border-yellow-200 text-yellow-700"
            }`}>
                <div className="font-bold flex justify-between">
                    <span>Top-1 Consistency: {isConsistent ? "MATCH" : "DIFFERS"}</span>
                    <span>({uniqueTops.size} unique in {tops.length})</span>
                </div>
                {!isConsistent && tops.length > 0 && (
                        <div className="mt-1 text-[10px] opacity-80">
                        Result varies. GPT randomness is active.
                        </div>
                )}
            </div>

            <div className="overflow-x-auto">
                <table className="w-full text-left text-[10px] border-collapse">
                    <thead>
                        <tr className="border-b border-gray-200 text-gray-500">
                            <th className="py-1 pl-1 font-normal">#</th>
                            <th className="py-1 font-normal">Time</th>
                            <th className="py-1 font-normal">Top Recommendation</th>
                            <th className="py-1 font-normal">Extracted Keywords (JSON)</th>
                        </tr>
                    </thead>
                    <tbody>
                        {relevantHistory.map((h, i) => {
                            const topRec = h.structuredLog?.recommendations?.[0];
                            let keywordsDisplay = null;
                            try {
                                    const parsed = typeof h.structuredLog?.rawLlmResponse === 'string' 
                                        ? JSON.parse(h.structuredLog.rawLlmResponse) 
                                        : h.structuredLog?.rawLlmResponse;
                                    
                                    if (parsed?.keywords && Array.isArray(parsed.keywords)) {
                                        keywordsDisplay = (
                                            <div className="flex flex-wrap gap-1">
                                                {parsed.keywords.map((k: string, ki: number) => (
                                                    <span key={ki} className="inline-block bg-gray-100 px-1 rounded text-gray-600 border border-gray-200 whitespace-nowrap">
                                                        {k}
                                                    </span>
                                                ))}
                                            </div>
                                        );
                                    }
                            } catch {}

                            return (
                                <tr key={h.id} className="border-b border-gray-50 last:border-0 hover:bg-gray-50 transition">
                                    <td className="py-2 pl-1 text-gray-400 font-mono w-8">#{i+1}</td>
                                    <td className="py-2 text-gray-500 whitespace-nowrap w-24">
                                        {h.timestamp}
                                        <div className="scale-75 origin-top-left inline-block ml-1">
                                            <StatusBadge status={h.status} />
                                        </div>
                                    </td>
                                    <td className="py-2 w-1/3 max-w-[200px]">
                                        {topRec ? (
                                            <div>
                                                    <div className="font-bold text-gray-700 truncate" title={topRec.file_title}>{topRec.file_title}</div>
                                                    <div className="text-[9px] text-gray-400">Score: {topRec.score?.toFixed(4)}</div>
                                            </div>
                                        ) : (
                                            <span className="text-gray-300">-</span>
                                        )}
                                    </td>
                                    <td className="py-2 align-top">
                                        {keywordsDisplay || (
                                            <div className="opacity-70">
                                                <JsonViewer 
                                                    data={h.structuredLog?.rawLlmResponse || "{}"} 
                                                    initialExpanded={false}
                                                    className="border-none bg-transparent p-0 max-h-[60px] overflow-y-auto"
                                                />
                                            </div>
                                        )}
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

function HistoryModal({ show, onClose, history, onClear }: { show: boolean, onClose: () => void, history: TestHistoryEntry[], onClear: () => void }) {
    if (!show) return null;

    return (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[80vh] flex flex-col">
                <div className="p-4 border-b border-gray-100 flex justify-between items-center">
                    <h2 className="font-bold text-lg flex items-center gap-2">
                        <History className="w-5 h-5 text-gray-500" />
                        Test Execution History
                    </h2>
                    <div className="flex gap-2">
                        <button onClick={onClear} className="text-red-500 hover:text-red-700 p-2 rounded hover:bg-red-50" title="Clear History">
                            <Trash2 className="w-4 h-4" />
                        </button>
                        <button onClick={onClose} className="text-gray-500 hover:text-gray-700 p-2 rounded hover:bg-gray-100">
                           <XCircle className="w-5 h-5" />
                        </button>
                    </div>
                </div>
                <div className="flex-1 overflow-y-auto p-4 space-y-2">
                    {history.length === 0 && <p className="text-center text-gray-400 py-8">No history yet.</p>}
                    {history.map(entry => {
                        if (entry.testId === 'marker') {
                             return (
                                 <div key={entry.id} className="bg-gray-100 p-1 text-center text-xs font-bold text-gray-500 rounded my-2">
                                     {entry.testName} ({entry.timestamp})
                                 </div>
                             );
                        }

                        return (
                        <div key={entry.id} className="border border-gray-100 rounded p-3 text-sm hover:bg-gray-50">
                            <div className="flex justify-between items-start mb-1">
                                <span className="font-bold text-gray-700">{entry.testName}</span>
                                <span className="text-xs text-gray-400 tabular-nums">{entry.timestamp}</span>
                            </div>
                            <div className="flex items-center gap-2 mb-2">
                                <StatusBadge status={entry.status} />
                                <span className={`${entry.status === 'success' ? 'text-green-700' : entry.status === 'error' ? 'text-red-700' : 'text-gray-600'}`}>
                                    {entry.message}
                                </span>
                            </div>
                            
                            {/* Rich structured log view */}
                            {entry.structuredLog && (
                                <div className="mt-2">
                                    <ProcessTable log={entry.structuredLog} defaultExpanded={false} />
                                </div>
                            )}

                            {/* Fallback details */}
                            {!entry.structuredLog && entry.details && (
                                <details className="mt-1">
                                    <summary className="text-[10px] text-gray-400 cursor-pointer hover:text-indigo-500">Details</summary>
                                    <pre className="mt-1 text-[10px] bg-gray-50 p-2 rounded overflow-x-auto text-gray-600">
                                        {entry.details}
                                    </pre>
                                </details>
                            )}
                        </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}

