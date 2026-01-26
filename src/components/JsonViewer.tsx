import React, { useState } from 'react';
import { Copy, ChevronRight, ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

// Helper to determine if data is a non-null object/array
const isObject = (val: any) => val && typeof val === 'object';

interface JsonViewerProps {
    data: any;
    title?: string;
    initialExpanded?: boolean;
    className?: string;
}

export function JsonViewer({ data, title, initialExpanded = false, className }: JsonViewerProps) {
    // Determine initial parsing
    // If string, try to parse. If object, use as is.
    
    let parsedData = data;
    let isJsonString = false;

    if (typeof data === 'string') {
        try {
            parsedData = JSON.parse(data);
            isJsonString = true;
        } catch {
            parsedData = data; // Not JSON, just string
        }
    }

    const [viewMode, setViewMode] = useState<'table' | 'raw'>('table');
    const [expanded, setExpanded] = useState(initialExpanded);

    const handleCopy = (e: React.MouseEvent) => {
        e.stopPropagation();
        const content = typeof data === 'string' ? data : JSON.stringify(data, null, 2);
        navigator.clipboard.writeText(content);
        // Toast or alert could go here
    };

    // If it's a simple primitive (and not a successfully parsed JSON string), just show it
    if (!isObject(parsedData) && !isJsonString) {
         return (
             <div className={cn("text-xs font-mono text-gray-700 whitespace-pre-wrap break-all bg-gray-50 p-2 rounded border border-gray-200", className)}>
                {String(data)}
             </div>
         );
    }

    return (
        <div className={cn("border border-gray-200 rounded bg-white overflow-hidden text-xs", className)}>
            {/* Header / Toolbar */}
            <div 
                className="flex items-center justify-between px-3 py-2 bg-gray-50 border-b border-gray-200 cursor-pointer hover:bg-gray-100 transition select-none"
                onClick={() => setExpanded(!expanded)}
            >
                <div className="flex items-center gap-2 font-bold text-gray-700">
                     {expanded ? <ChevronDown className="w-3.5 h-3.5 text-gray-400" /> : <ChevronRight className="w-3.5 h-3.5 text-gray-400" />}
                     {title || "Data Viewer"}
                </div>
                <div className="flex items-center gap-2">
                    <div className="flex bg-gray-200 rounded p-0.5" onClick={(e) => e.stopPropagation()}>
                        <button 
                            onClick={() => setViewMode('table')}
                            className={cn("px-2 py-0.5 rounded text-[10px] font-medium transition", viewMode === 'table' ? "bg-white shadow-sm text-indigo-600" : "text-gray-500 hover:text-gray-700")}
                        >
                            Table
                        </button>
                        <button 
                            onClick={() => setViewMode('raw')}
                            className={cn("px-2 py-0.5 rounded text-[10px] font-medium transition", viewMode === 'raw' ? "bg-white shadow-sm text-indigo-600" : "text-gray-500 hover:text-gray-700")}
                        >
                            Raw
                        </button>
                    </div>
                    <button 
                        onClick={handleCopy}
                        className="p-1 hover:bg-gray-200 rounded text-gray-500 hover:text-gray-700 transition"
                        title="Copy Raw Data"
                    >
                        <Copy className="w-3.5 h-3.5" />
                    </button>
                </div>
            </div>

            {/* Content */}
            {expanded && (
                <div className="p-0 overflow-x-auto">
                    {viewMode === 'raw' ? (
                        <pre className="p-3 text-[10px] font-mono text-gray-600 whitespace-pre-wrap break-all">
                            {typeof data === 'string' ? data : JSON.stringify(data, null, 2)}
                        </pre>
                    ) : (
                        <JsonTable data={parsedData} />
                    )}
                </div>
            )}
        </div>
    );
}

// Recursive Table Component
function JsonTable({ data }: { data: any }) {
    if (!isObject(data)) {
        return <span className="text-gray-800 break-all">{String(data)}</span>;
    }

    if (Array.isArray(data)) {
        if (data.length === 0) return <span className="text-gray-400 italic">[]</span>;
        
        // Check if array of primitives
        if (data.every(item => !isObject(item))) {
             return (
                 <div className="flex flex-wrap gap-1">
                     {data.map((item, i) => (
                         <span key={i} className="px-1.5 py-0.5 bg-gray-100 rounded border border-gray-200 text-[10px] font-mono">
                             {String(item)}
                         </span>
                     ))}
                 </div>
             );
        }

        // Array of objects (or mixed) -> List of tables
        return (
            <div className="space-y-2 p-2">
                {data.map((item, i) => (
                    <div key={i} className="border border-gray-100 rounded overflow-hidden">
                        <div className="bg-gray-50 px-2 py-1 text-[10px] text-gray-400 font-mono border-b border-gray-100">
                            Item {i}
                        </div>
                        <JsonTable data={item} />
                    </div>
                ))}
            </div>
        );
    }

    // Object
    const keys = Object.keys(data);
    if (keys.length === 0) return <span className="text-gray-400 italic">{'{}'}</span>;

    return (
        <table className="w-full text-left border-collapse text-[11px]">
            <tbody className="divide-y divide-gray-100">
                {keys.map((key) => {
                    const val = data[key];
                    const isComplex = isObject(val);
                    
                    return (
                        <tr key={key} className="hover:bg-gray-50/50">
                            <td className="py-2 px-3 align-top font-medium text-gray-500 w-1/4 bg-gray-50/30 border-r border-gray-50 whitespace-nowrap">
                                {key}
                            </td>
                            <td className="py-2 px-3 align-top text-gray-800">
                                {isComplex ? (
                                    <div className="border border-gray-100 rounded">
                                        <JsonTable data={val} />
                                    </div>
                                ) : (
                                    <span className="break-all whitespace-pre-wrap">{String(val)}</span>
                                )}
                            </td>
                        </tr>
                    );
                })}
            </tbody>
        </table>
    );
}
