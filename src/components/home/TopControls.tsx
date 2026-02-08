import React from 'react';
import { PromptManager, PromptData } from "../PromptManager";
import { ProcessLog,  } from "../ProcessTable";

interface TopControlsProps {
    isAnalyzing: boolean;
    hasContext: boolean;
    onRecommend: () => void;
    
    // Prompt Manager Args
    onPromptSelect: (data: PromptData | null) => void;

    // Theme Input
    theme: string;
    setTheme: (theme: string) => void;
}

export function TopControls({
    isAnalyzing,
    hasContext,
    onRecommend,
    onPromptSelect,
    theme,
    setTheme
}: TopControlsProps) {
    return (
        <div className="bg-white p-4 rounded shadow-sm border border-gray-200 space-y-4">
            {/* Header / Title if needed, or just controls */}
            
            {/* 1. Prompt Strategy (Removed) */}

            {/* 2. Theme Input */}
            <div className="flex flex-col gap-1">
                <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                    Search Theme <span className="text-red-500 ml-1">*Required</span>
                </label>
                <input 
                    type="text" 
                    value={theme}
                    onChange={(e) => setTheme(e.target.value)}
                    placeholder="e.g. Sadness, Morning, Energetic..."
                    className={`w-full px-3 py-2 text-sm border rounded focus:ring-1 focus:ring-indigo-500 placeholder-gray-400 ${
                        !theme.trim() ? "border-red-300 focus:border-red-500 bg-red-50/30" : "border-gray-300 focus:border-indigo-500"
                    }`}
                />
            </div>

            {/* 3. Helper Text / Check */}
            <div className="text-xs text-gray-400 text-center flex flex-col gap-1">
                {hasContext ? <span className="text-green-600">Context Ready</span> : <span>Waiting for transcription...</span>}
                {!theme.trim() && <span className="text-red-400">Please enter a theme to proceed.</span>}
            </div>

            {/* 4. Action Button */}
            <button
                onClick={onRecommend}
                disabled={isAnalyzing || !hasContext || !theme.trim()}
                className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded shadow-sm flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed transition"
            >
                {isAnalyzing ? (
                    <>
                         <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                        Analyzing...
                    </>
                ) : (
                    <>
                        {/* Audio Wave Icon */}
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                           <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19.428 15.428a2 2 0 00-1.022-.547l-2.384-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
                        </svg>
                        Recommend & Play Audio
                    </>
                )}
            </button>
        </div>
    );
}
