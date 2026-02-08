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
  // Auto-scroll removed to allow full page scrolling without hijacking
  // const bottomRef = useRef<HTMLDivElement>(null);

  // useEffect(() => {
  //   bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  // }, [logs, interimText]);

  return (
    <div className="flex flex-col w-full bg-white">
      <div className="p-4 space-y-2">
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
        {/* <div ref={bottomRef} /> */}
      </div>
    </div>
  );
}
