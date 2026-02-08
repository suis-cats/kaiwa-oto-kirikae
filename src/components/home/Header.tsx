import { Mic, MicOff, RotateCcw, Clock, Settings, FlaskConical } from "lucide-react";
import { cn } from "@/lib/utils";
import { useRouter } from "next/navigation";
import { SpeakerSelect } from "@/components/SpeakerSelect";
import { MicrophoneSelect } from "@/components/MicrophoneSelect";

interface HeaderProps {
    title?: string;
    isListening: boolean;
    error: string | null;
    startListening: () => void;
    stopListening: () => void;
    handleReset: () => void;
    handleEndSession: () => void;
    
    // New Props
    selectedSpeakerId?: string;
    onSpeakerChange?: (id: string) => void;
}

export function Header(props: HeaderProps) {
    const { title, isListening, error, startListening, stopListening, handleReset, handleEndSession, selectedSpeakerId, onSpeakerChange } = props;
    const router = useRouter();

    return (
        <header className="flex justify-between items-center bg-white border border-gray-300 p-4 rounded-md shadow-sm shrink-0">
             <div>
                <h1 className="text-xl font-bold text-gray-800">
                   {title || "Conversation Analysis Research"}
                </h1>
                <p className="text-xs text-gray-500">
                   System Status: <span className={isListening ? "text-green-600 font-bold" : "text-gray-400"}>
                     {isListening ? "ACTIVE" : "STANDBY"}
                   </span>
                   {error && <span className="ml-2 text-red-500 font-medium">Error: {error}</span>}
                </p>
             </div>
    
             <div className="flex gap-4 items-center">
                 <SpeakerSelect 
                    currentDeviceId={props.selectedSpeakerId}
                    onDeviceChange={props.onSpeakerChange}
                 />

                 <MicrophoneSelect onDeviceChange={() => {
                     // If listening, restart it to pick up new mic
                     if (isListening) {
                         handleReset(); // Reset is safest way to fully re-init
                         // Ideally we just restart, but handleReset clears logs too which might be annoying.
                         // Let's just stop and let user start, OR utilize stopListening/startListening if exposed.
                         // For now, handleReset is passed, let's just trigger a stop/start cycle if possible, 
                         // or just let the user know they might need to restart.
                         // Taking the "onDeviceChange" prop literally:
                         // Simple approach: Alert user or just log.
                         // Better: stop and start. But Header only has props.
                         // Let's assume handleReset is too destructive.
                         // Let's pass a dedicated handleMicChange if we want perfect behavior,
                         // but for now, just calling stopListening() if active might be better?
                         // Actually, standard behavior: Select mic -> Browser switches.
                         // Explicitly restart might correspond to "Stop Rec" -> "Start Rec".
                         // Let's just do nothing visually destructive (like reset logs) but maybe stop listening.
                         stopListening();
                     }
                 }} />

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
