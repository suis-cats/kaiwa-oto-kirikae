"use client";

import { useEffect, useState } from "react";
import { Mic } from "lucide-react";

interface MicrophoneSelectProps {
    onDeviceChange?: () => void;
}

export function MicrophoneSelect({ onDeviceChange }: MicrophoneSelectProps) {
    const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
    const [selectedDeviceId, setSelectedDeviceId] = useState<string>("");

    useEffect(() => {
        const getDevices = async () => {
            try {
                // Request permission first to get labels
                await navigator.mediaDevices.getUserMedia({ audio: true });
                
                const devs = await navigator.mediaDevices.enumerateDevices();
                const audioInputs = devs.filter(d => d.kind === "audioinput");
                setDevices(audioInputs);

                const savedId = localStorage.getItem("preferred-mic-id");
                if (savedId && audioInputs.some(d => d.deviceId === savedId)) {
                    setSelectedDeviceId(savedId);
                    // Re-apply the preference just in case
                    switchMicrophone(savedId, false); 
                } else if (audioInputs.length > 0) {
                     // Default to first usually 'default'
                     setSelectedDeviceId(audioInputs[0].deviceId);
                }
            } catch (error) {
                console.error("Error enumerating devices:", error);
            }
        };

        getDevices();
        
        navigator.mediaDevices.addEventListener('devicechange', getDevices);
        return () => navigator.mediaDevices.removeEventListener('devicechange', getDevices);
    }, []);

    const switchMicrophone = async (deviceId: string, notify = true) => {
        try {
            // "Prime" the browser to use this device
            const stream = await navigator.mediaDevices.getUserMedia({ 
                audio: { deviceId: { exact: deviceId } } 
            });
            
            // We don't verify efficiently here for SpeechReq, but getting the stream usually switches the tab's focus
            // Close the stream immediately as we don't need the raw audio here, just the permission context switch
            stream.getTracks().forEach(track => track.stop());
            
            localStorage.setItem("preferred-mic-id", deviceId);
            setSelectedDeviceId(deviceId);

            if (notify && onDeviceChange) {
                onDeviceChange();
            }
        } catch (e) {
            console.error("Failed to switch microphone", e);
            alert("Failed to switch microphone. Please check permissions.");
        }
    };

    if (devices.length === 0) return null;

    return (
        <div className="flex items-center gap-2 border border-gray-300 rounded px-2 py-1 bg-white text-sm">
            <Mic className="w-4 h-4 text-gray-500" />
            <select 
                value={selectedDeviceId}
                onChange={(e) => switchMicrophone(e.target.value)}
                className="bg-transparent border-none outline-none text-gray-700 max-w-[150px] truncate"
            >
                {devices.map(device => (
                    <option key={device.deviceId} value={device.deviceId}>
                        {device.label || `Microphone ${device.deviceId.slice(0,5)}...`}
                    </option>
                ))}
            </select>
        </div>
    );
}
