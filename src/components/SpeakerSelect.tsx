"use client";

import { useEffect, useState } from "react";
import { Speaker } from "lucide-react";

interface SpeakerSelectProps {
    onDeviceChange?: (deviceId: string) => void;
    currentDeviceId?: string;
}

export function SpeakerSelect({ onDeviceChange, currentDeviceId }: SpeakerSelectProps) {
    const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);

    useEffect(() => {
        const getDevices = async () => {
            try {
                // Request permission first to get labels (if needed, usually done by mic request already)
                // await navigator.mediaDevices.getUserMedia({ audio: true }); 
                
                const devs = await navigator.mediaDevices.enumerateDevices();
                const audioOutputs = devs.filter(d => d.kind === "audiooutput");
                setDevices(audioOutputs);
            } catch (error) {
                console.error("Error enumerating devices:", error);
            }
        };

        getDevices();
        navigator.mediaDevices.addEventListener('devicechange', getDevices);
        return () => navigator.mediaDevices.removeEventListener('devicechange', getDevices);
    }, []);

    const handleChange = (deviceId: string) => {
        if (onDeviceChange) onDeviceChange(deviceId);
    };

    if (devices.length === 0) return null;

    return (
        <div className="flex items-center gap-2 border border-gray-300 rounded px-2 py-1 bg-white text-sm">
            <Speaker className="w-4 h-4 text-gray-500" />
            <select 
                value={currentDeviceId || ""}
                onChange={(e) => handleChange(e.target.value)}
                className="bg-transparent border-none outline-none text-gray-700 max-w-[150px] truncate"
            >
                 <option value="">Default Speaker</option>
                {devices.map(device => (
                    <option key={device.deviceId} value={device.deviceId}>
                        {device.label || `Speaker ${device.deviceId.slice(0,5)}...`}
                    </option>
                ))}
            </select>
        </div>
    );
}
