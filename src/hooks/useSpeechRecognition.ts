"use client";

import { useEffect, useState, useRef, useCallback } from "react";

interface UseSpeechRecognitionProps {
  onResult?: (transcript: string) => void;
  onInterimResult?: (transcript: string) => void;
}

export function useSpeechRecognition({
  onResult,
  onInterimResult,
}: UseSpeechRecognitionProps = {}) {
  const [isListening, setIsListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const isExplicitlyStopped = useRef(false);

  // Initialize recognition instance once
  useEffect(() => {
    if (typeof window === "undefined" || recognitionRef.current) return;

    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setError("Browser does not support Speech Recognition.");
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = "ja-JP";

    // Event Handlers
    recognition.onstart = () => {
      setIsListening(true);
      setError(null);
      isExplicitlyStopped.current = false;
    };

    recognition.onend = () => {
      // If not explicitly stopped, try to restart (keep alive)
      // BUT if we encountered a fatal error or user stopped it, don't restart.
      if (!isExplicitlyStopped.current) {
         try {
           recognition.start();
         } catch {
           // Ignore errors if it fails to restart immediately
           setIsListening(false);
         }
      } else {
         setIsListening(false);
      }
    };

    recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
      if (event.error === "no-speech" || event.error === "aborted") {
          // Just silence/aborted, ignore without logging
          return;
      }
      
      console.error("Speech recognition error", event.error);
      
      if (event.error === "not-allowed") {
         setError("Microphone access denied.");
         isExplicitlyStopped.current = true; // Stop trying
         setIsListening(false);
      } else {
         // Other errors
      }
    };

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      let interimTranscript = "";
      let finalTranscript = "";

      for (let i = event.resultIndex; i < event.results.length; ++i) {
        if (event.results[i].isFinal) {
          finalTranscript += event.results[i][0].transcript;
        } else {
          interimTranscript += event.results[i][0].transcript;
        }
      }

      if (finalTranscript && onResult) {
        onResult(finalTranscript);
      }
      if (onInterimResult) {
        onInterimResult(interimTranscript);
      }
    };

    recognitionRef.current = recognition;

    // Cleanup on unmount
    return () => {
      if (recognitionRef.current) {
        isExplicitlyStopped.current = true;
        recognitionRef.current.abort(); // Force stop
        recognitionRef.current = null;
      }
    };
  }, []); // Run once on mount

  // We need to update callbacks if they change, but we can't easily rebind events on the instance.
  // Instead, use refs for callbacks if they change often, OR safely assume they are stable.
  // For this fix, to keep it simple, we assume parent passes stable callbacks (using useCallback).
  // If not, we might miss updates to the callback functions inside the closure.
  // A better pattern is to use refs for callbacks inside the hook:
  const callbacksRef = useRef({ onResult, onInterimResult });
  useEffect(() => {
    callbacksRef.current = { onResult, onInterimResult };
  }, [onResult, onInterimResult]);

  // Patch the onresult handler to use the latest refs
  useEffect(() => {
      if (!recognitionRef.current) return;
      recognitionRef.current.onresult = (event: SpeechRecognitionEvent) => {
          let interimTranscript = "";
          let finalTranscript = "";
    
          for (let i = event.resultIndex; i < event.results.length; ++i) {
            if (event.results[i].isFinal) {
              finalTranscript += event.results[i][0].transcript;
            } else {
              interimTranscript += event.results[i][0].transcript;
            }
          }
    
          if (finalTranscript && callbacksRef.current.onResult) {
            callbacksRef.current.onResult(finalTranscript);
          }
          if (callbacksRef.current.onInterimResult) {
            callbacksRef.current.onInterimResult(interimTranscript);
          }
      };
  }, []);


  const startListening = useCallback(() => {
    if (!recognitionRef.current) return;
    isExplicitlyStopped.current = false;
    try {
        recognitionRef.current.start();
    } catch (e) {
        // Often throws if already started, safe to ignore
    }
  }, []);

  const stopListening = useCallback(() => {
    if (!recognitionRef.current) return;
    isExplicitlyStopped.current = true;
    recognitionRef.current.stop();
  }, []);

  const resetRecognition = useCallback(() => {
    if (!recognitionRef.current) return;
    isExplicitlyStopped.current = true;
    recognitionRef.current.abort(); // Abort is harsher than stop, good for reset
    
    // Optional: Restart immediately? Or let user start? 
    // User requested reset probably implies "clear and stop" or "clear and restart".
    // For safety, let's just stop.
    setIsListening(false);
  }, []);

  return { isListening, error, startListening, stopListening, resetRecognition };
}

// Add type definition for window (Keep existing types)
declare global {
  interface Window {
    SpeechRecognition: any;
    webkitSpeechRecognition: any;
  }

  interface SpeechRecognition extends EventTarget {
    continuous: boolean;
    interimResults: boolean;
    lang: string;
    start(): void;
    stop(): void;
    abort(): void;
    onstart: ((this: SpeechRecognition, ev: Event) => any) | null;
    onend: ((this: SpeechRecognition, ev: Event) => any) | null;
    onerror: ((this: SpeechRecognition, ev: SpeechRecognitionErrorEvent) => any) | null;
    onresult: ((this: SpeechRecognition, ev: SpeechRecognitionEvent) => any) | null;
  }

  interface SpeechRecognitionErrorEvent extends Event {
    error: string;
    message: string;
  }

  interface SpeechRecognitionEvent extends Event {
    resultIndex: number;
    results: SpeechRecognitionResultList;
  }

  interface SpeechRecognitionResultList {
    readonly length: number;
    item(index: number): SpeechRecognitionResult;
    [index: number]: SpeechRecognitionResult;
  }

  interface SpeechRecognitionResult {
    readonly isFinal: boolean;
    readonly length: number;
    item(index: number): SpeechRecognitionAlternative;
    [index: number]: SpeechRecognitionAlternative;
  }

  interface SpeechRecognitionAlternative {
    readonly transcript: string;
    readonly confidence: number;
  }
}
