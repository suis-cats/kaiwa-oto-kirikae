import React, { useEffect, useRef, useState } from 'react';
import { Play, Pause, Square, RotateCcw, Volume2, Rewind, FastForward } from "lucide-react";
import { SpeakerSelect } from "./SpeakerSelect";

interface AudioPlayerProps {
    src: string | null;
    title?: string;
    description?: string;
    autoPlay?: boolean;
    onClose?: () => void;
    sinkId?: string;
    onSinkChange?: (id: string) => void;
}

export function AudioPlayer({ src, title, description, autoPlay = true, onClose, sinkId, onSinkChange }: AudioPlayerProps) {
    const audioRef = useRef<HTMLAudioElement>(null);
    const [isPlaying, setIsPlaying] = useState(false);
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(0);
    const [volume, setVolume] = useState(0.8);
    const [hasAutoplayed, setHasAutoplayed] = useState(false);

    // Effect for SinkId changes while playing
    useEffect(() => {
        if (sinkId && audioRef.current && (audioRef.current as any).setSinkId) {
             console.log("AudioPlayer: sinkId changed, updating:", sinkId);
             (audioRef.current as any).setSinkId(sinkId)
                 .catch((err: any) => console.error("Failed to update sink ID:", err));
        }
    }, [sinkId]);

    // Effect for Src changes
    useEffect(() => {
        console.log("AudioPlayer: src changed or mount", src);
        setHasAutoplayed(false); 
        
        if (src && audioRef.current) {
            if (audioRef.current.src !== new URL(src, window.location.href).href) {
                 audioRef.current.src = src;
                 audioRef.current.load(); 
            }
        }
    }, [src]);

    const handleCanPlay = async () => {
        console.log("AudioPlayer: canplay event fired");
        if (autoPlay && !hasAutoplayed && audioRef.current) {
            console.log("AudioPlayer: initializing playback sequence...");
            
            try {
                // 1. Force Sink ID (Crucial for first play)
                if (sinkId && (audioRef.current as any).setSinkId) {
                    console.log("AudioPlayer: forcing sinkId before play:", sinkId);
                    try {
                        await (audioRef.current as any).setSinkId(sinkId);
                    } catch (err) {
                        console.warn("AudioPlayer: Failed to set sinkId, falling back to default device.", err);
                    }
                }

                // 2. Ensure volume/mute state
                audioRef.current.volume = volume;
                audioRef.current.muted = false;

                // 3. Play
                console.log("AudioPlayer: attempting play()");
                await audioRef.current.play();
                
                console.log("AudioPlayer: playback started successfully");
                setIsPlaying(true);
                setHasAutoplayed(true);

            } catch (error: any) {
                console.error("Auto-play prevented/failed:", error);
                if (error.name !== 'AbortError') {
                    setIsPlaying(false);
                }
            }
        }
    };

    const togglePlay = () => {
        if (!audioRef.current) return;
        if (isPlaying) {
            audioRef.current.pause();
        } else {
            audioRef.current.play().catch(e => console.error("Play failed:", e));
        }
        setIsPlaying(!isPlaying);
    };

    const handleStop = () => {
        if (!audioRef.current) return;
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
        setIsPlaying(false);
        setHasAutoplayed(true); 
    };

    const handleReplay = () => {
        if (!audioRef.current) return;
        audioRef.current.currentTime = 0;
        audioRef.current.play().catch(console.error);
        setIsPlaying(true);
    };

    const skipForward = () => {
        if (!audioRef.current) return;
        audioRef.current.currentTime = Math.min(audioRef.current.duration, audioRef.current.currentTime + 10);
    };

    const skipBackward = () => {
        if (!audioRef.current) return;
        audioRef.current.currentTime = Math.max(0, audioRef.current.currentTime - 10);
    };


    const handleTimeUpdate = () => {
        if (audioRef.current) {
            setCurrentTime(audioRef.current.currentTime);
        }
    };

    const handleLoadedMetadata = () => {
        if (audioRef.current) {
            setDuration(audioRef.current.duration);
        }
    };

    const handleEnded = () => {
        setIsPlaying(false);
    };

    const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const val = parseFloat(e.target.value);
        setVolume(val);
        if (audioRef.current) audioRef.current.volume = val;
    };

    const formatTime = (time: number) => {
        if (isNaN(time)) return "0:00";
        const minutes = Math.floor(time / 60);
        const seconds = Math.floor(time % 60);
        return `${minutes}:${seconds.toString().padStart(2, '0')}`;
    };

    if (!src) return null;

    return (
        <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-indigo-100 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)] p-3 z-50">
            <div className="max-w-4xl mx-auto flex items-center justify-between gap-4">
                
                {/* Info */}
                <div className="flex flex-col min-w-0 w-1/4">
                    <span className="text-sm font-bold text-gray-800 truncate">{title || "Audio Playback"}</span>
                    {description && <span className="text-xs text-gray-500 truncate">{description}</span>}
                </div>

                {/* Controls */}
                <div className="flex flex-col items-center gap-1 flex-1">
                    <div className="flex items-center gap-4">
                        <button 
                            onClick={handleStop}
                            className="p-2 text-gray-500 hover:text-red-500 hover:bg-red-50 rounded-full transition"
                            title="Stop"
                        >
                            <Square className="w-5 h-5 fill-current" />
                        </button>
                        
                        <div className="flex items-center gap-2">
                            <button onClick={skipBackward} className="p-1.5 text-gray-400 hover:text-indigo-600 transition" title="-10s">
                                <Rewind className="w-5 h-5" />
                            </button>

                            <button 
                                onClick={togglePlay}
                                className="p-3 bg-indigo-600 text-white rounded-full hover:bg-indigo-700 shadow-lg hover:shadow-xl transition transform active:scale-95"
                                title={isPlaying ? "Pause" : "Play"}
                            >
                                {isPlaying ? <Pause className="w-6 h-6 fill-current" /> : <Play className="w-6 h-6 ml-1 fill-current" />}
                            </button>

                            <button onClick={skipForward} className="p-1.5 text-gray-400 hover:text-indigo-600 transition" title="+10s">
                                <FastForward className="w-5 h-5" />
                            </button>
                        </div>

                        <button 
                            onClick={handleReplay}
                            className="p-2 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-full transition"
                            title="Replay from Start"
                        >
                            <RotateCcw className="w-5 h-5" />
                        </button>
                    </div>

                    {/* Progress Bar */}
                    <div className="w-full flex items-center gap-3 text-[10px] text-gray-400 font-mono">
                        <span>{formatTime(currentTime)}</span>
                        <input 
                            type="range" 
                            min="0" 
                            max={duration || 100} 
                            value={currentTime} 
                            onChange={(e) => {
                                const val = parseFloat(e.target.value);
                                if (audioRef.current) audioRef.current.currentTime = val;
                                setCurrentTime(val);
                            }}
                            className="flex-1 h-1 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                        />
                        <span>{formatTime(duration)}</span>
                    </div>
                </div>

                {/* Volume & Close */}
                <div className="flex items-center gap-4 w-1/4 justify-end">
                    <SpeakerSelect 
                        currentDeviceId={sinkId}
                        onDeviceChange={onSinkChange}
                    />
                    <div className="flex items-center gap-2 group">
                        <Volume2 className="w-4 h-4 text-gray-400 group-hover:text-gray-600" />
                        <input 
                            type="range" 
                            min="0" 
                            max="1" 
                            step="0.01" 
                            value={volume}
                            onChange={handleVolumeChange}
                            className="w-20 h-1 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-gray-500"
                        />
                    </div>
                </div>

                <audio 
                    ref={audioRef}
                    onTimeUpdate={handleTimeUpdate}
                    onLoadedMetadata={handleLoadedMetadata}
                    onEnded={handleEnded}
                    onError={() => setIsPlaying(false)}
                    onCanPlay={handleCanPlay}
                />
            </div>
        </div>
    );
}
