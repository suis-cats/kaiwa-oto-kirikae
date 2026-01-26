"use client";

import { useState, useEffect, useRef } from "react";
import { Loader2, Play, Download, FileSpreadsheet, RefreshCw, Archive, Square } from "lucide-react";
import { JsonViewer } from "@/components/JsonViewer";

interface ScriptRow {
    id: number;
    file_name: string;
    topic: string;
    labels: string[];
    transcription: string; // "Input"
}

interface RunResult {
    status: "pending" | "running" | "success" | "error";
    fullPrompt?: string;
    rawLlmResponse?: string; // GPT Output
    extractedKeyword?: string; // Embedding Input
    recommendations?: { file_title: string; score: number; title?: string }[]; // Embedding Output
    error?: string;
    timestamp?: string; // For export
    timings?: {
        llm: number;
        embedding: number;
        search: number;
        total: number;
    };
}

export function TestScriptRunner() {
    const [files, setFiles] = useState<{name: string}[]>([]);
    const [selectedFile, setSelectedFile] = useState<string>("test_script.csv");
    const [data, setData] = useState<ScriptRow[]>([]);
    const [results, setResults] = useState<Record<number, RunResult>>({});
    const [loading, setLoading] = useState(false);
    const [running, setRunning] = useState(false);
    const [systemPrompt, setSystemPrompt] = useState<string>("");

    const [historyFiles, setHistoryFiles] = useState<{name: string}[]>([]);
    const [selectedHistoryFile, setSelectedHistoryFile] = useState<string>("");
    
    const fileInputRef = useRef<HTMLInputElement>(null);
    const scriptInputRef = useRef<HTMLInputElement>(null);
    const stopRef = useRef(false); // Ref to control loop interruption

    // Load available files on mount
    useEffect(() => {
        fetch("/api/test-data/files")
            .then(res => res.json())
            .then(json => {
                if (json.files) setFiles(json.files);
            })
            .catch(err => console.error("Failed to load files", err));

        // Load System Prompt from Settings
        try {
            const settings = JSON.parse(localStorage.getItem("transcription-app-settings") || "{}");
            if (settings.fsd50kPrompt) {
                setSystemPrompt(settings.fsd50kPrompt);
            }
        } catch (e) {
            console.error("Failed to load settings", e);
        }
    }, []);

    const importLocalHistory = () => {
        fileInputRef.current?.click();
    };

    const importLocalScript = () => {
        scriptInputRef.current?.click();
    };

    const handleScriptUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
             const content = event.target?.result as string;
             if (!content) return;
             
             const rows = parseCSV(content);
             
             const newRows: ScriptRow[] = [];
             // Start from index 1 (Header)
             for(let i=1; i<rows.length; i++) {
                 const r = rows[i];
                 if(r.length < 2) continue;
                 
                 // Assumed Format from test_script.csv: 
                 // file_name, topic, label1, label2, label3, transcription
                 // Transcription is last column.
                 
                 const fileName = r[0];
                 const topic = r[1];
                 const transcription = r[r.length-1];
                 const labels = r.slice(2, r.length-1).filter(l => l && l.trim().length > 0 && l !== transcription);

                 newRows.push({
                     id: i,
                     file_name: fileName,
                     topic: topic,
                     labels: labels,
                     transcription: transcription
                 });
             }
             
             if (newRows.length > 0) {
                 setData(newRows);
                 setSelectedFile(file.name);
                 setResults({});
                 alert(`Loaded ${newRows.length} rows from script.`);
             } else {
                 alert("Failed to parse script. Ensure format: file_name,topic,labels...,transcription");
             }
             if (scriptInputRef.current) scriptInputRef.current.value = "";
        };
        reader.readAsText(file);
    };

    const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
            const content = event.target?.result as string;
            if (!content) return;

            const rows = parseCSV(content); // Use helper

            if (rows.length < 2) {
                 alert("CSV is empty or invalid.");
                 return;
            }

            // Check if it's a Result CSV (has Execution Time) or Script CSV
            // If it's a Result CSV, we can reconstruct the Source Data + Results.
            const header = rows[0];
            const isResultFile = header[0]?.includes("Execution Time") || header.length > 8; // Heuristic

            if (!isResultFile) {
                 // Fallback to Script Upload logic if it looks like a script
                 alert("This looks like a script file (not a result log). Please use 'Load (Local)' button instead.");
                 if (fileInputRef.current) fileInputRef.current.value = "";
                 return;
            }

            const newScriptRows: ScriptRow[] = [];
            const newResults: Record<number, RunResult> = {};
            let count = 0;

            for (let i = 1; i < rows.length; i++) {
                const vals = rows[i];
                if (vals.length < 7) continue; // Minimum valid columns for result

                // Mapping based on Export format:
                // 0: Time, 1: CSV Name, 2: ID, 3: FileName, 4: Topic, 5: Labels, 6: Transcription
                // 7: GPT Input, 8: GPT Output, 9: Embedding Input, 10: Top Rec, 11: Top Score, 12: Full Recs, 13: Error
                
                const id = parseInt(vals[2]);
                if (isNaN(id)) continue;

                // 1. Reconstruct Script Data
                newScriptRows.push({
                    id: id,
                    file_name: vals[3]?.replace(/"/g, "") || "",
                    topic: vals[4]?.replace(/"/g, "") || "",
                    labels: vals[5] ? vals[5].split(",").map(s => s.trim()) : [],
                    transcription: vals[6]?.replace(/"/g, "") || ""
                });

                // 2. Reconstruct Result
                let recs = [];
                try {
                    if (vals[12]) {
                        recs = JSON.parse(vals[12]);
                    }
                } catch (e) {
                        // console.error("Failed to parse local recs", e);
                }

                newResults[id] = {
                    status: vals[13] ? "error" : "success",
                    timestamp: vals[0],
                    fullPrompt: vals[7],
                    rawLlmResponse: vals[8],
                    extractedKeyword: vals[9],
                    recommendations: recs,
                    error: vals[13] || undefined,
                    timings: {
                        total: parseFloat(vals[14]) || 0,
                        llm: parseFloat(vals[15]) || 0,
                        embedding: parseFloat(vals[16]) || 0,
                        search: parseFloat(vals[17]) || 0
                    }
                };
                count++;
            }
            
            if (newScriptRows.length > 0) {
                 setData(newScriptRows);
                 setResults(newResults);
                 setSelectedFile(file.name); // Set the "selected file" context to this result file
                 localStorage.setItem(`test-results-${file.name}`, JSON.stringify(newResults));
                 alert(`Imported ${count} results and reconstructed ${newScriptRows.length} rows from history file.`);
            } else {
                 alert("No valid rows found in result file.");
            }
            
            if (fileInputRef.current) fileInputRef.current.value = ""; // Reset
        };
        reader.readAsText(file);
    };

    const loadHistory = async () => {
        if (!selectedHistoryFile) return;
        setLoading(true);
        try {
            const res = await fetch(`/api/test-data/results/content?file=${selectedHistoryFile}`);
            const json = await res.json();
            
            if (json.data && Array.isArray(json.data)) {
                let count = 0;
                // Create a Set of valid IDs from the currently loaded script
                const validIds = new Set(data.map(r => r.id));
                
                setResults(prev => {
                    const next = { ...prev };
                    json.data.forEach((row: any) => {
                        // Relaxed Import: Match by ID only
                        // This allows importing results even if the file was renamed or if importing across similar files
                        
                        // We iterate top-to-bottom, so later entries (newer) overwrite earlier ones.
                        // Ideally we should check timestamps, but the file order is usually chronological.
                        
                        if (row.id && validIds.has(row.id)) {
                             // Parse recommendations JSON
                            let recs = [];
                            try {
                                if (row.recommendations) {
                                    // It might be double quoted in CSV string
                                    let jsonStr = row.recommendations;
                                    if (jsonStr.startsWith('"') && jsonStr.endsWith('"')) {
                                        jsonStr = jsonStr.substring(1, jsonStr.length - 1);
                                        // Unescape double quotes
                                        jsonStr = jsonStr.replace(/""/g, '"');
                                    }
                                    recs = JSON.parse(jsonStr);
                                }
                            } catch (e) { console.error("Failed to parse recs", e); }

                            next[row.id] = {
                                status: row.error ? "error" : "success",
                                timestamp: row.executionTime ? row.executionTime.replace(/"/g, "") : new Date().toISOString(),
                                fullPrompt: row.fullPrompt ? row.fullPrompt.replace(/"/g, "") : "",
                                rawLlmResponse: row.gptOutput ? row.gptOutput.replace(/"/g, "") : "",
                                extractedKeyword: row.keyword ? row.keyword.replace(/"/g, "") : "",
                                recommendations: recs,
                                error: row.error ? row.error.replace(/"/g, "") : undefined,
                                timings: row.timings
                            };
                            count++;
                        }
                    });
                    
                    // Persist merged results
                    localStorage.setItem(`test-results-${selectedFile}`, JSON.stringify(next));
                    return next;
                });
                
                alert(`Imported ${count} results (matched by ID).`);
            } else {
                 alert("History file appeared empty or invalid.");
            }
        } catch (e) {
            console.error(e);
            alert("Failed to load history");
        } finally {
            setLoading(false);
        }
    };
    
    // Load results from storage when file changes
    useEffect(() => {
        const saved = localStorage.getItem(`test-results-${selectedFile}`);
        if (saved) {
            try {
                setResults(JSON.parse(saved));
            } catch {
                setResults({});
            }
        } else {
            setResults({});
        }
    }, [selectedFile]);

    // Helper to update and persist
    const saveResult = (id: number, result: RunResult) => {
        setResults(prev => {
            const next = { ...prev, [id]: result };
            localStorage.setItem(`test-results-${selectedFile}`, JSON.stringify(next));
            return next;
        });
    };

    // Load rows from selected file
    const loadData = async () => {
        if (!selectedFile) return;
        setLoading(true);
        // Do NOT clear results here, so we keep history if IDs match.
        // If file content changed completely, IDs might mismatch/be garbage, but that's user risk.
        // usually file name implies content identity.
        
        try {
            const res = await fetch(`/api/test-data/script?file=${selectedFile}`);
            const json = await res.json();
            if (json.data) {
                setData(json.data);
            }
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    };

    const runRow = async (row: ScriptRow) => {
        // Initial state: Running
        saveResult(row.id, { 
            status: "running", 
            timestamp: new Date().toISOString()
        });

        try {
            const res = await fetch("/api/recommend-audio-embedding", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ 
                    text: row.transcription,
                    systemPrompt: systemPrompt 
                })
            });
            const json = await res.json();

            if (!res.ok) {
                throw new Error(json.error || json.message || "Unknown error");
            }
            
            saveResult(row.id, {
                status: "success",
                timestamp: new Date().toISOString(),
                fullPrompt: json.fullPrompt,
                rawLlmResponse: json.rawLlmResponse,
                extractedKeyword: json.extractedKeyword,
                recommendations: json.recommendations,
                timings: json.timings
            });

            // Server-side Log
            await fetch("/api/test-data/log-result", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    csvName: selectedFile,
                    rowId: row.id,
                    fileName: row.file_name,
                    topic: row.topic,
                    labels: row.labels,
                    transcription: row.transcription,
                    gptInput: json.fullPrompt,
                    gptOutput: json.rawLlmResponse,
                    keyword: json.extractedKeyword,
                    topRec: json.recommendations?.[0]?.file_title,
                    topScore: json.recommendations?.[0]?.score,
                    allRecs: json.recommendations,
                    timings: json.timings,
                    error: ""
                })
            }).catch(e => console.error("Logging failed", e)); 

        } catch (e: any) {
             saveResult(row.id, {
                status: "error",
                timestamp: new Date().toISOString(),
                error: e.message
            });

            // Server-side Log (Error)
            await fetch("/api/test-data/log-result", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    csvName: selectedFile,
                    rowId: row.id,
                    fileName: row.file_name,
                    topic: row.topic,
                    labels: row.labels,
                    transcription: row.transcription,
                    gptInput: "",
                    gptOutput: "",
                    keyword: "",
                    topRec: "",
                    topScore: "",
                    allRecs: [],
                    error: e.message
                })
            }).catch(e => console.error("Logging failed", e)); 
        }
    };

    const runAll = async () => {
        setRunning(true);
        stopRef.current = false;
        // Run sequentially
        for (const row of data) {
            if (stopRef.current) break; // Check for stop signal
            await runRow(row);
        }
        setRunning(false);
    };

    const handleStop = () => {
        stopRef.current = true;
    };

    const handleExport = () => {
        // Headers
        const headers = [
            "Execution Time",
            "CSV Filename",
            "ID",
            "File Name",
            "Topic",
            "Labels",
            "Transcription",
            "GPT Input (Full Prompt)",
            "GPT Output",
            "Embedding Input (Keyword)",
            "Top Recommendation",
            "Top Score",
            "Full Recommendations (JSON)",
            "Error"
        ];

        // Rows
        const csvRows = data.map(row => {
            const res = results[row.id];
            const recs = res?.recommendations || [];
            
            // Format time
            const time = res?.timestamp ? new Date(res.timestamp).toLocaleString() : "";
            
            return [
                `"${time}"`, // Time
                `"${selectedFile}"`, // CSV Name
                row.id,
                `"${row.file_name.replace(/"/g, '""')}"`,
                `"${row.topic.replace(/"/g, '""')}"`,
                `"${row.labels.join(", ")}"`,
                `"${row.transcription.replace(/"/g, '""')}"`,
                `"${(res?.fullPrompt || "").replace(/"/g, '""')}"`, // GPT Input
                `"${(res?.rawLlmResponse || "").replace(/"/g, '""')}"`, // GPT Output
                `"${(res?.extractedKeyword || "").replace(/"/g, '""')}"`,
                `"${(recs[0]?.file_title || "").replace(/"/g, '""')}"`,
                recs[0]?.score || "",
                `"${JSON.stringify(recs).replace(/"/g, '""')}"`,
                `"${(res?.error || "").replace(/"/g, '""')}"`
            ].join(",");
        });

        const csvContent = [headers.join(","), ...csvRows].join("\n");
        // Add BOM for Excel to recognize UTF-8
        const blob = new Blob(["\uFEFF" + csvContent], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.setAttribute("href", url);
        link.setAttribute("download", `test_results_${selectedFile}_${new Date().getTime()}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    return (
        <section className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden mb-8 h-full flex flex-col">
            {/* Legend */}
            <div className="bg-gray-50 px-6 py-2 border-b border-gray-100 text-[10px] text-gray-500 flex gap-4 flex-wrap">
                <span><strong className="text-gray-700">L (LLM):</strong> 書き起こしから検索キーワードを抽出する時間（gpt-5-mini）</span>
                <span><strong className="text-gray-700">E (Embedding):</strong> キーワードをベクトル数値に変換する時間（text-embedding-3-large）</span>
                <span><strong className="text-gray-700">S (Search):</strong> 何万件ものデータから類似した曲を探す時間（コサイン類似度計算）</span>
            </div>

            {/* Control Bar */}
            <div className="bg-indigo-50/50 px-6 py-4 border-b border-indigo-100 flex flex-wrap gap-4 justify-between items-center shrink-0">
                <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2 bg-white p-1 rounded border border-gray-200">
                        <FileSpreadsheet className="w-4 h-4 text-gray-400 ml-2" />
                        <select 
                            value={selectedFile}
                            onChange={(e) => setSelectedFile(e.target.value)}
                            className="text-sm bg-transparent outline-none p-1 w-48 font-medium text-gray-700"
                        >
                            {files.map(f => <option key={f.name} value={f.name}>{f.name}</option>)}
                        </select>
                    </div>
                
                    <button 
                        onClick={loadData}
                        className="flex items-center gap-2 px-3 py-1.5 bg-white border border-indigo-200 text-indigo-700 rounded text-sm font-medium hover:bg-indigo-50 transition shadow-sm"
                        title="Load from Server"
                    >
                        <RefreshCw className="w-3.5 h-3.5" />
                        Load (Server)
                    </button>

                    <input 
                        type="file" 
                        accept=".csv" 
                        ref={scriptInputRef} 
                        onChange={handleScriptUpload} 
                        className="hidden" 
                    />
                     <button 
                        onClick={importLocalScript}
                        className="flex items-center gap-2 px-3 py-1.5 bg-indigo-50 border border-indigo-200 text-indigo-700 rounded text-sm font-medium hover:bg-indigo-100 transition shadow-sm"
                        title="Load Script from Local File"
                    >
                        <FileSpreadsheet className="w-3.5 h-3.5" />
                        Load (Local)
                    </button>
                </div>

                <div className="flex gap-2">
                    <div className="flex items-center gap-1 bg-gray-50 p-1 rounded border border-gray-200 mr-2">
                        <select 
                            value={selectedHistoryFile}
                            onChange={(e) => setSelectedHistoryFile(e.target.value)}
                            className="text-xs bg-transparent outline-none p-1 w-24 font-medium text-gray-600 truncate"
                        >
                            {historyFiles.map(f => <option key={f.name} value={f.name}>{f.name}</option>)}
                        </select>
                        <button 
                            onClick={loadHistory}
                            className="text-xs bg-gray-400 text-white px-2 py-1 rounded hover:bg-gray-500 transition"
                            title="Import from Server"
                        >
                            Server
                        </button>
                    </div>

                    <input 
                        type="file" 
                        accept=".csv" 
                        ref={fileInputRef} 
                        onChange={handleFileUpload} 
                        className="hidden" 
                    />
                    <button 
                        onClick={importLocalHistory}
                        className="px-4 py-2 bg-gray-700 text-white rounded text-sm font-bold hover:bg-gray-800 transition flex items-center gap-2 shadow-sm mr-2"
                        title="Import Results from Local File"
                    >
                        <FileSpreadsheet className="w-4 h-4" />
                        Import Results
                    </button>

                    <a 
                        href="/api/test-data/history"
                        target="_blank"
                        className="px-4 py-2 bg-gray-600 text-white rounded text-sm font-bold hover:bg-gray-700 transition flex items-center gap-2 shadow-sm no-underline"
                    >
                        <Archive className="w-4 h-4" />
                        Server Log
                    </a>

                     <button 
                        onClick={handleExport}
                        disabled={data.length === 0 || Object.keys(results).length === 0}
                        className="px-4 py-2 bg-green-600 text-white rounded text-sm font-bold hover:bg-green-700 transition disabled:opacity-50 disabled:bg-gray-300 flex items-center gap-2 shadow-sm"
                    >
                        <Download className="w-4 h-4" />
                        Export CSV
                    </button>

                     <button 
                        onClick={running ? handleStop : runAll}
                        disabled={data.length === 0}
                        className={`px-4 py-2 rounded text-sm font-bold transition flex items-center gap-2 shadow-sm ${
                            running 
                            ? "bg-red-500 hover:bg-red-600 text-white" 
                            : "bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-50"
                        }`}
                    >
                        {running ? <Square className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4" />}
                        {running ? "Stop Run" : "Run All Scenarios"}
                    </button>
                </div>
            </div>
            
            {loading && <div className="p-12 text-center text-gray-500 flex flex-col items-center"><Loader2 className="w-8 h-8 animate-spin mb-2 text-indigo-300"/>Loading CSV Data...</div>}
            
            {!loading && data.length > 0 && (
                <div className="flex-1 overflow-auto">
                    <table className="w-full text-left text-sm border-collapse relative">
                        <thead className="bg-gray-50 text-gray-500 border-b border-gray-200 font-medium whitespace-nowrap sticky top-0 z-10 shadow-sm">
                            <tr>
                                <th className="p-3 w-12 bg-gray-50">ID</th>
                                <th className="p-3 w-64 bg-gray-50">Source File / Topic</th>
                                <th className="p-3 min-w-[300px] bg-gray-50">Transcription</th>
                                <th className="p-3 w-16 bg-gray-50">GPT Input</th>
                                <th className="p-3 w-48 bg-gray-50">GPT Output</th>
                                <th className="p-3 w-40 bg-gray-50">Embedding Input</th>
                                <th className="p-3 w-48 bg-gray-50">Embedding Output</th>
                                <th className="p-3 w-28 bg-gray-50">Timings</th>
                                <th className="p-3 w-24 bg-gray-50">Audio</th>
                                <th className="p-3 w-16 bg-gray-50">Action</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {data.map(row => {
                                const result = results[row.id];
                                return (
                                    <tr key={row.id} className="hover:bg-gray-50 transition-colors align-top group bg-white">
                                        <td className="p-3 text-gray-400 font-mono text-xs">{row.id}</td>
                                        
                                        {/* Source / Topic - Widened */}
                                        <td className="p-3">
                                            <div className="font-bold text-gray-800 break-all">{row.file_name}</div>
                                            {row.topic && <div className="text-xs text-indigo-600 mt-1 font-medium">{row.topic}</div>}
                                            <div className="flex gap-1 mt-1 flex-wrap">
                                                {row.labels.map(l => (
                                                    <span key={l} className="px-1.5 py-0.5 bg-gray-100 rounded text-[10px] text-gray-500 border border-gray-100">{l}</span>
                                                ))}
                                            </div>
                                        </td>
                                        
                                        {/* Transcription - Widened & Styled */}
                                        <td className="p-3">
                                            <div className="max-h-[150px] overflow-y-auto text-xs text-gray-700 leading-relaxed bg-gray-50/50 p-2.5 rounded border border-gray-200 shadow-sm">
                                                {row.transcription}
                                            </div>
                                        </td>

                                        {/* GPT Input (Prompt) */}
                                        <td className="p-3">
                                            {result?.fullPrompt ? (
                                                <ExpandablePrompt prompt={result.fullPrompt} />
                                            ) : (
                                                 <span className="text-gray-300">-</span>
                                            )}
                                        </td>
                                        
                                        {/* GPT Output - Compact */}
                                        <td className="p-3">
                                            {result?.rawLlmResponse ? (
                                                <FormattedGptOutput content={result.rawLlmResponse} />
                                            ) : (
                                                <span className="text-gray-300">-</span>
                                            )}
                                        </td>

                                        {/* Embedding Input */}
                                        <td className="p-3 text-xs">
                                            {result?.extractedKeyword ? (
                                                 <span className="font-bold text-green-700 bg-green-50 px-2 py-1 rounded inline-block border border-green-100">
                                                    {result.extractedKeyword}
                                                 </span>
                                            ) : (
                                                <span className="text-gray-300">-</span>
                                            )}
                                        </td>

                                        {/* Embedding Output */}
                                        <td className="p-3 text-xs">
                                             {result?.recommendations ? (
                                                <div className="space-y-1">
                                                    {result.recommendations.map((rec: any, i) => (
                                                        <div key={i} className="flex flex-col border-b border-gray-100 last:border-0 pb-1">
                                                            <div className="font-bold text-gray-800 text-[11px] break-words leading-tight mb-0.5">{rec.title || "(No Title)"}</div>
                                                            <div className="flex justify-between items-center">
                                                                <span className="text-[10px] text-gray-400 font-mono">ID: {rec.file_title}</span>
                                                                <span className="font-mono text-gray-600 text-[10px] bg-gray-100 px-1 rounded">{rec.score.toFixed(3)}</span>
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                             ) : (
                                                 <span className="text-gray-300">-</span>
                                             )}
                                        </td>
                                        
                                        {/* Timings */}
                                        <td className="p-3 text-[10px] font-mono whitespace-nowrap">
                                            {result?.timings ? (
                                                <div className="flex flex-col gap-0.5 text-gray-500">
                                                    <div className="font-bold text-gray-700">Total: {result.timings.total}ms</div>
                                                    <div className="grid grid-cols-[20px_1fr] gap-1">
                                                        <span className="text-gray-400 cursor-help" title="LLM (Keyword Extraction)">L:</span>
                                                        <span>{result.timings.llm}ms</span>
                                                        <span className="text-gray-400 cursor-help" title="Embedding Generation">E:</span>
                                                        <span>{result.timings.embedding}ms</span>
                                                        <span className="text-gray-400 cursor-help" title="Vector Search">S:</span>
                                                        <span>{result.timings.search}ms</span>
                                                    </div>
                                                </div>
                                            ) : (
                                                <span className="text-gray-300">-</span>
                                            )}
                                        </td>

                                        {/* Audio Player */}
                                        <td className="p-3">
                                            {result?.recommendations?.[0]?.file_title && (
                                                <SimpleAudioPlayer fileTitle={result.recommendations[0].file_title} />
                                            )}
                                        </td>

                                        <td className="p-3 text-right">
                                            <button 
                                                onClick={() => runRow(row)}
                                                disabled={result?.status === 'running'}
                                                className="text-indigo-600 hover:text-indigo-800 disabled:text-gray-300 transition-transform active:scale-95"
                                            >
                                                {result?.status === 'running' ? <Loader2 className="w-5 h-5 animate-spin" /> : 
                                                 result?.status === 'success' ? <RefreshCw className="w-4 h-4 mt-1" /> :
                                                 <Play className="w-5 h-5" />}
                                            </button>
                                            
                                        </td>
                                    </tr>
                                )
                            })}
                        </tbody>
                    </table>
                </div>
            )}
        </section>
    );
}

function ExpandablePrompt({ prompt }: { prompt: string }) {
    const [open, setOpen] = useState(false);
    return (
        <div className="relative">
            <button onClick={() => setOpen(true)} className="text-[10px] text-blue-500 underline hover:text-blue-600">View</button>
            {open && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm" onClick={() => setOpen(false)}>
                    <div className="bg-white p-6 rounded-xl max-w-3xl w-full max-h-[85vh] overflow-hidden flex flex-col shadow-2xl" onClick={e => e.stopPropagation()}>
                        <div className="flex justify-between items-center mb-4">
                            <h3 className="font-bold text-lg text-gray-800">Full Input Context</h3>
                             <button onClick={() => setOpen(false)} className="text-gray-400 hover:text-gray-600">✕</button>
                        </div>
                        <div className="flex-1 overflow-y-auto bg-gray-50 p-4 rounded border border-gray-100">
                             <pre className="text-xs text-gray-700 whitespace-pre-wrap font-mono">{prompt}</pre>
                        </div>
                        <div className="mt-4 flex justify-end">
                             <button onClick={() => setOpen(false)} className="px-4 py-2 bg-gray-800 text-white rounded text-sm hover:bg-gray-900">Close</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

function FormattedGptOutput({ content }: { content: string }) {
    try {
        const parsed = JSON.parse(content);
        const keywords = parsed.keywords || parsed.recommendations; // Handle both formats
        
        if (Array.isArray(keywords) && keywords.length > 0) {
            return (
                <div className="flex flex-wrap gap-1 max-w-[200px]">
                    {keywords.map((k: string, i: number) => (
                        <span key={i} className="px-1.5 py-0.5 bg-blue-50 text-blue-700 border border-blue-100 rounded text-[10px] font-medium whitespace-nowrap">
                            {k}
                        </span>
                    ))}
                </div>
            );
        }
    } catch {
        // Not JSON or other format
    }

    // Fallback: Raw text
    return (
        <div className="max-h-[100px] overflow-y-auto text-[10px] font-mono bg-gray-50 p-1.5 rounded border border-gray-100 text-gray-600 whitespace-pre-wrap break-all">
            {content}
        </div>
    );
}

function SimpleAudioPlayer({ fileTitle }: { fileTitle: string }) {
    const [url, setUrl] = useState<string | null>(null);
    return (
        <div className="w-full">
             {!url ? (
                 <button 
                    onClick={() => setUrl(`/api/serve-audio?file=${fileTitle}`)}
                    className="flex items-center gap-1.5 bg-indigo-50 text-indigo-700 px-3 py-1.5 rounded-full text-[10px] hover:bg-indigo-100 font-bold w-full justify-center transition"
                 >
                    <Play className="w-3 h-3 fill-current" /> Play
                 </button>
             ) : (
                 <audio controls autoPlay src={url} className="w-full h-8" />
             )}
        </div>
    )
}

function parseCSV(content: string): string[][] {
    const rows: string[][] = [];
    let currentRow: string[] = [];
    let currentCell = "";
    let inQuote = false;
    
    // Skip BOM if present
    let startIdx = 0;
    if (content.charCodeAt(0) === 0xFEFF) {
        startIdx = 1;
    }

    for (let i = startIdx; i < content.length; i++) {
        const char = content[i];
        const nextChar = content[i + 1];

        if (char === '"') {
            if (inQuote && nextChar === '"') {
                // Escaped quote
                currentCell += '"';
                i++; // Skip next quote
            } else {
                // Toggle quote
                inQuote = !inQuote;
            }
        } else if (char === ',' && !inQuote) {
            // End of cell
            currentRow.push(currentCell);
            currentCell = "";
        } else if ((char === '\r' || char === '\n') && !inQuote) {
            // End of row
             // Handle \r\n
            if (char === '\r' && nextChar === '\n') {
                i++;
            }
            
            // Push last cell
            currentRow.push(currentCell);
            currentCell = "";
            
            // Process row if not empty
            if (currentRow.length > 0) {
                // Check for empty rows
                if (currentRow.some(c => c.length > 0)) {
                   rows.push(currentRow);
                }
                currentRow = [];
            }
        } else {
            currentCell += char;
        }
    }
    // End of file
    if (currentRow.length > 0 || currentCell.length > 0) {
        currentRow.push(currentCell);
        rows.push(currentRow);
    }
    return rows;
}


