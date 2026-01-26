import { Mic, MicOff, RotateCcw, Clock, Settings, FlaskConical } from "lucide-react";
import { cn } from "@/lib/utils";
import { useRouter } from "next/navigation";

interface HeaderProps {
    isListening: boolean;
    error: string | null;
    startListening: () => void;
    stopListening: () => void;
    handleReset: () => void;
    handleEndSession: () => void;
}

export function Header({ isListening, error, startListening, stopListening, handleReset, handleEndSession }: HeaderProps) {
    const router = useRouter();

    return (
        <header className="flex justify-between items-center bg-white border border-gray-300 p-4 rounded-md shadow-sm shrink-0">
             <div>
                <h1 className="text-xl font-bold text-gray-800">
                   Conversation Analysis Research
                </h1>
                <p className="text-xs text-gray-500">
                   System Status: <span className={isListening ? "text-green-600 font-bold" : "text-gray-400"}>
                     {isListening ? "ACTIVE" : "STANDBY"}
                   </span>
                   {error && <span className="ml-2 text-red-500 font-medium">Error: {error}</span>}
                </p>
             </div>
    
             <div className="flex gap-4">
                 <button onClick={() => router.push("/history")} className="flex items-center gap-2 px-4 py-2 rounded border border-gray-300 bg-white hover:bg-gray-50 text-gray-700 transition" title="View History">
                    <Clock className="w-4 h-4" /> History
                 </button>
                 <button onClick={handleReset} className="flex items-center gap-2 px-4 py-2 rounded border border-gray-300 bg-gray-50 hover:bg-gray-100 text-gray-700 transition" title="Reset Session">
                    <RotateCcw className="w-4 h-4" /> Reset
                 </button>
                 <button onClick={isListening ? stopListening : startListening} className={cn("flex items-center gap-2 px-6 py-2 rounded font-medium shadow-sm transition min-w-[140px] justify-center", isListening ? "bg-red-600 hover:bg-red-700 text-white border border-red-700" : "bg-blue-600 hover:bg-blue-700 text-white border border-blue-700")}>
                    {isListening ? <><MicOff className="w-4 h-4" /> Stop Rec</> : <><Mic className="w-4 h-4" /> Start Rec</>}
                  </button>
                  <button onClick={handleEndSession} className="flex items-center gap-2 px-4 py-2 rounded border border-gray-300 bg-gray-800 hover:bg-gray-900 text-white transition ml-2" title="Go to History">
                    End Session
                 </button>
                 <button onClick={() => router.push("/options")} className="p-2 text-gray-400 hover:text-gray-600 transition" title="Settings">
                     <Settings className="w-5 h-5" />
                 </button>
                 <button onClick={() => router.push("/test")} className="p-2 text-gray-400 hover:text-purple-600 transition" title="Test/Debug Page">
                     <FlaskConical className="w-5 h-5" />
                 </button>
             </div>
          </header>
    );
}
