import React from 'react';
import { ProcessTable, ProcessLog } from "../ProcessTable";

interface HistoryPanelProps {
    audioLogs: ProcessLog[];
    handleReplay: (log: ProcessLog) => void;
}

export function HistoryPanel({ audioLogs, handleReplay }: HistoryPanelProps) {
    return (
        <div className="flex flex-col bg-gray-50 rounded-lg border border-gray-200">
            <div className="p-3 bg-gray-100 border-b border-gray-200 font-semibold text-gray-700 flex justify-between items-center">
                <span>Audio Recommendation History</span>
                <span className="text-xs bg-gray-200 px-2 py-0.5 rounded text-gray-600">
                    {audioLogs.length}
                </span>
            </div>
            
            <div className="p-3 space-y-3">
                {audioLogs.length === 0 ? (
                    <div className="text-center text-gray-400 mt-10 text-sm">
                        No recommendations yet.
                    </div>
                ) : (
                    audioLogs.map((log, i) => (
                        <ProcessTable 
                            key={log.id} 
                            log={log} 
                            isLatest={i === 0}
                            defaultExpanded={i === 0}
                            onReplay={handleReplay}
                        />
                    ))
                )}
            </div>
        </div>
    );
}
