"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

export interface LogEntry {
  id: string;
  timestamp: string;
  text: string;
}

interface TranscriptionViewProps {
  logs: LogEntry[];
  interimText: string;
  isListening: boolean;
}

export function TranscriptionView({ logs, interimText, isListening }: TranscriptionViewProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs, interimText]);

  return (
    <div className="flex flex-col h-full bg-white border border-gray-300 rounded-md shadow-sm overflow-hidden">
      <div className="p-4 border-b border-gray-200 bg-gray-50 flex justify-between items-center">
        <h2 className="text-lg font-semibold text-gray-800">
          Transcription Log
        </h2>
        {isListening && (
            <div className="flex items-center gap-2 px-2 py-1 rounded bg-red-100 border border-red-200">
                <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></div>
                <span className="text-xs font-medium text-red-700">Rec</span>
            </div>
        )}
      </div>
      
      <div className="flex-1 overflow-y-auto p-4 space-y-2">
        {logs.length === 0 && !interimText && (
          <div className="h-full flex items-center justify-center text-gray-400 italic">
            Waiting for speech input...
          </div>
        )}
        
        {logs.map((log) => (
          <div key={log.id} className="flex flex-col border-b border-gray-100 last:border-0 pb-2">
            <span className="text-xs font-mono text-gray-500 mb-1">
              {log.timestamp}
            </span>
            <p className="text-gray-800 leading-relaxed">
              {log.text}
            </p>
          </div>
        ))}
        
        {interimText && (
          <div className="flex flex-col p-2 bg-gray-50 rounded border border-dashed border-gray-300">
            <span className="text-xs font-mono text-gray-400 mb-1">
              [Recognizing...]
            </span>
            <p className="text-gray-600 leading-relaxed italic">
              {interimText}
            </p>
          </div>
        )}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}
