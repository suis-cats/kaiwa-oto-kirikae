import React, { useState } from 'react';
import { Loader2, RotateCcw, ChevronDown, ChevronRight, Copy } from "lucide-react";
import { cn } from "@/lib/utils";
import { JsonViewer } from "./JsonViewer";

export type ProcessStep = {
    name: string;
    status: 'pending' | 'success' | 'error';
    detail?: string | React.ReactNode;
    time?: number;
};

export type ProcessLog = {
    id: string;
    timestamp: string;
    status: 'idle' | 'running' | 'success' | 'error';
    steps: ProcessStep[];
    error?: string;
    
    // API Details
    extractedKeyword?: string;
    modelName?: string;
    timings?: {
        llm?: number;
        embedding?: number;
        search?: number;
        total?: number;
    };
    recommendations?: any[];
    
    // Legacy fields for backward compatibility or pure info
    name?: string; // Top audio name
    file_title?: string;
    fullInput?: string;
    fullPrompt?: string; 
    rawLlmResponse?: string;
    expectedResponse?: string;
    
    // Rich Data for UI Rendering (Serializable)
    themeDebug?: any;
    allCandidates?: string[];
};

interface ProcessTableProps {
    log: ProcessLog;
    onReplay?: (log: ProcessLog) => void;
    isLatest?: boolean; // Highlight the latest one?
    defaultExpanded?: boolean;
}

export function ProcessTable({ log, onReplay, isLatest, defaultExpanded = false }: ProcessTableProps) {
    const [expanded, setExpanded] = useState(defaultExpanded || log.status === 'running');

    // Auto-expand if running
    React.useEffect(() => {
        if (log.status === 'running') setExpanded(true);
    }, [log.status]);

    return (
        <div className={cn("bg-white rounded border shadow-sm text-xs overflow-hidden transition-all duration-200", 
            isLatest ? "border-indigo-200 ring-1 ring-indigo-100" : "border-gray-200"
        )}>
            {/* Header */}
            <div 
                className="flex justify-between items-center p-2 bg-gray-50 cursor-pointer hover:bg-gray-100 transition select-none"
                onClick={() => setExpanded(!expanded)}
            >
                <div className="flex items-center gap-2">
                     <span className="text-gray-400">
                         {expanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                     </span>
                     <span className="font-bold text-gray-700">
                         {log.timestamp} - {log.status === 'running' ? 'Processing...' : (log.name || 'Analysis Result')}
                     </span>
                </div>
                
                <div className="flex items-center gap-2">
                    {onReplay && log.status === 'success' && (
                        <button 
                            onClick={(e) => { e.stopPropagation(); onReplay(log); }}
                            className="px-2 py-0.5 bg-indigo-100 text-indigo-700 rounded hover:bg-indigo-200 transition text-[10px] flex items-center gap-1"
                        >
                            <RotateCcw className="w-3 h-3" /> Replay
                        </button>
                    )}
                    <span className={cn(
                        "px-2 py-0.5 rounded text-[10px] uppercase font-bold",
                        log.status === 'success' ? "bg-green-100 text-green-700" :
                        log.status === 'error' ? "bg-red-100 text-red-700" :
                        "bg-blue-100 text-blue-700"
                    )}>
                        {log.status}
                    </span>
                </div>
            </div>
            {/* Total Duration Info */}
            {log.timings?.total && (
                 <div className="px-2 pb-1 text-[10px] text-right font-mono text-gray-400">
                     Total: {log.timings.total}ms
                 </div>
            )}

            {/* Content (Collapsible) */}
            {expanded && (
                <div className="border-t border-gray-100 p-2">
                     <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="text-gray-400 border-b border-gray-100">
                                    <th className="py-1 px-2 font-medium w-1/3">Step</th>
                                    <th className="py-1 px-2 font-medium w-1/2">Result</th>
                                    <th className="py-1 px-2 font-medium text-right">Time</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {log.steps?.map((step, i) => {
                                    // Custom Renderer for Rich Data Steps
                                    let detailContent: React.ReactNode;
                                    
                                    if (step.status === 'pending') {
                                        detailContent = (
                                            <span className="flex items-center gap-1 text-gray-400">
                                                <Loader2 className="w-3 h-3 animate-spin" /> ...
                                            </span>
                                        );
                                    } else {
                                        // Safety Check: serialized JSX objects from storage cause crash
                                        const isInvalidObject = typeof step.detail === 'object' && step.detail !== null && !React.isValidElement(step.detail);
                                        
                                        if (isInvalidObject) {
                                            detailContent = "[Result Data]"; // Fallback for bad data
                                        } else {
                                            detailContent = (step.detail as React.ReactNode) || '-';
                                        }
                                    }

                                    // 1. Keyword Output (Rich View)
                                    if (step.name === "4. Keyword Output" && step.status === 'success') {
                                        // Theme Mode
                                        if (log.themeDebug?.scoredCandidates) {
                                            const scored = log.themeDebug.scoredCandidates;
                                            detailContent = (
                                                <div className="flex flex-col gap-1">
                                                    <div className="text-[10px] text-gray-500 mb-1">Generated: {scored.length}</div>
                                                    <div className="max-h-40 overflow-y-auto border border-gray-100 rounded bg-gray-50 p-1">
                                                        <table className="w-full text-[10px]">
                                                            <tbody>
                                                                {scored.map((c: any, idx: number) => {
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
                                        } 
                                        // Regular Mode
                                        else if (log.allCandidates && Array.isArray(log.allCandidates)) {
                                            detailContent = (
                                                <div className="flex flex-col gap-1">
                                                    <div className="text-[10px] text-gray-500 mb-1">Generated: {log.allCandidates.length}</div>
                                                    <div className="max-h-24 overflow-y-auto border border-gray-100 rounded bg-gray-50 p-1">
                                                        <div className="text-[10px] text-gray-700 font-mono break-words">
                                                             {log.allCandidates.join(", ") || log.extractedKeyword}
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        }
                                    }

                                    // 2. Similarity Filter (Rich View)
                                    if (step.name === "6. Similarity Filter" && step.status === 'success' && log.themeDebug?.filteredCandidates) {
                                        const filtered = log.themeDebug.filteredCandidates;
                                        detailContent = (
                                            <div className="flex flex-col gap-1">
                                                <div className="text-[10px] text-gray-500 mb-1">Filtered Matches: {filtered.length}</div>
                                                <div className="max-h-24 overflow-y-auto border border-gray-100 rounded bg-gray-50 p-1">
                                                    {filtered.length === 0 ? (
                                                        <div className="text-gray-400 italic">No candidates in 0.3-0.4 range</div>
                                                    ) : (
                                                        <table className="w-full text-[10px]">
                                                            <tbody>
                                                                {filtered.map((c: any, idx: number) => (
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
                                    }

                                    return (
                                    <tr key={i} className={cn(
                                        step.status === 'error' ? "bg-red-50" : "",
                                        "hover:bg-gray-50 transition-colors"
                                    )}>
                                        <td className="py-1.5 px-2 align-top text-gray-600 font-medium whitespace-nowrap">
                                            {step.name}
                                        </td>
                                        <td className="py-1.5 px-2 align-top text-gray-800 break-all font-mono text-[11px]">
                                            {detailContent}
                                        </td>
                                        <td className="py-1.5 px-2 align-top text-right text-gray-400 font-mono text-[10px]">
                                            {step.time ? `${step.time}ms` : '-'}
                                        </td>
                                    </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                     </div>

                     {log.error && (
                         <div className="mt-2 p-2 bg-red-50 text-red-600 border border-red-100 rounded text-[11px] font-mono whitespace-pre-wrap">
                             <strong>Error:</strong> {log.error}
                         </div>
                     )}
                     
                     {/* Extra Details (Input/Prompt) */}
                     {log.fullPrompt && (
                         <div className="mt-3 pt-2 border-t border-gray-100 space-y-3">
                             {log.fullInput && (
                                 <JsonViewer 
                                     title="Input Context" 
                                     data={log.fullInput} 
                                     className="border-gray-100"
                                     initialExpanded={false}
                                 />
                             )}
                             
                             <JsonViewer 
                                 title="Full Prompt" 
                                 data={log.fullPrompt} 
                                 className="border-gray-100"
                                 initialExpanded={false}
                             />

                             <JsonViewer 
                                 title="LLM Response" 
                                 data={log.rawLlmResponse || { message: "No response generated" }} 
                                 className="border-gray-100"
                                 initialExpanded={false}
                             />

                             {log.expectedResponse && (
                                 <JsonViewer 
                                     title="Expected Response (Reference)" 
                                     data={log.expectedResponse} 
                                     className="border-blue-100 bg-blue-50/20"
                                     initialExpanded={false}
                                 />
                             )}
                         </div>
                     )}
                </div>
            )}
        </div>
    );
}
