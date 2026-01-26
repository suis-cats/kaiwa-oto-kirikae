"use client";

import { useEffect, useRef } from "react";
import { Sparkles } from "lucide-react";

export interface AnalysisEntry {
  id: string;
  timestamp: string;
  content: string;
}

interface AnalysisLogProps {
  entries: AnalysisEntry[];
  isLoading: boolean;
}

export function AnalysisLog({ entries, isLoading }: AnalysisLogProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [entries]);

  return (
    <div className="flex flex-col h-full bg-white border border-gray-300 rounded-md shadow-sm overflow-hidden">
      <div className="p-4 border-b border-gray-200 bg-gray-50 flex items-center justify-between">
        <h2 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
            AI Analysis
        </h2>
        {isLoading && <span className="text-xs text-blue-600 animate-pulse font-medium">Analyzing...</span>}
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
         {entries.length === 0 && (
          <div className="h-full flex items-center justify-center text-gray-400 italic">
            No analysis results yet.
          </div>
        )}
        
        {entries.map((entry) => (
          <div 
            key={entry.id} 
            className="p-3 bg-blue-50 border border-blue-100 rounded-md"
          >
            <div className="text-xs font-mono text-blue-500 mb-1 border-b border-blue-100 pb-1">
                {entry.timestamp}
            </div>
            <p className="text-sm text-gray-800 px-1 whitespace-pre-wrap">
                {entry.content}
            </p>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}
