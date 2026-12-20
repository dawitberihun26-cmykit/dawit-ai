import { useCallback, useEffect, useRef, useState } from "react";
import type { ResponseLanguage } from "../types";

export type RecorderStatus = "idle" | "recording" | "transcribing";

function pickSupportedAudioMime(): string {
  if (typeof MediaRecorder === "undefined") return "";
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/mp4",
    "audio/ogg;codecs=opus",
    "audio/ogg",
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) return mime;
  }
  return "";
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result || "");
      const idx = result.indexOf(",");
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(new Error("Could not encode audio recording."));
    reader.readAsDataURL(blob);
  });
}

export function useVoiceRecorder(
  language: ResponseLanguage,
  onTranscribed: (text: string) => void,
  micDeniedMessage: string,
) {
  const [status, setStatus] = useState<RecorderStatus>("idle");
  const [durationSec, setDurationSec] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const canceledRef = useRef(false);

  const cleanupStream = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    mediaRecorderRef.current = null;
    setDurationSec(0);
  }, []);

  useEffect(() => {
    return () => {
      canceledRef.current = true;
      if (mediaRecorderRef.current?.state === "recording") {
        mediaRecorderRef.current.stop();
      }
      cleanupStream();
    };
  }, [cleanupStream]);

  const start = useCallback(async () => {
    setError(null);
    canceledRef.current = false;

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("Voice recording is not supported in this browser.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = stream;

      const mimeType = pickSupportedAudioMime();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        const wasCanceled = canceledRef.current;
        const activeMime = recorder.mimeType || mimeType || "audio/webm";
        const recordedChunks = [...chunksRef.current];
        chunksRef.current = [];
        cleanupStream();

        if (wasCanceled || recordedChunks.length === 0) {
          setStatus("idle");
          return;
        }

        const blob = new Blob(recordedChunks, { type: activeMime });
        if (blob.size < 400) {
          setStatus("idle");
          return;
        }
        setStatus("transcribing");
        try {
          const audioBase64 = await blobToBase64(blob);

          const res = await fetch("/api/transcribe", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              audioBase64,
              mimeType: activeMime,
              language,
            }),
          });
          const data = await res.json();
          if (!res.ok) {
            throw new Error(data.error || "Transcription failed.");
          }
          if (typeof data.text === "string" && data.text.trim()) {
            onTranscribed(data.text.trim());
          }
        } catch (err) {
          setError(
            err instanceof Error ? err.message : "Could not transcribe audio.",
          );
        } finally {
          setStatus("idle");
        }
      };

      recorder.start(250);
      setStatus("recording");
      setDurationSec(0);
      timerRef.current = window.setInterval(() => {
        setDurationSec((s) => s + 1);
      }, 1000);
    } catch {
      cleanupStream();
      setStatus("idle");
      setError(micDeniedMessage);
    }
  }, [cleanupStream, language, micDeniedMessage, onTranscribed]);

  const stop = useCallback(() => {
    if (mediaRecorderRef.current?.state === "recording") {
      mediaRecorderRef.current.stop();
    }
  }, []);

  const cancel = useCallback(() => {
    canceledRef.current = true;
    if (mediaRecorderRef.current?.state === "recording") {
      mediaRecorderRef.current.stop();
    } else {
      cleanupStream();
      setStatus("idle");
    }
  }, [cleanupStream]);

  const clearError = useCallback(() => setError(null), []);

  return {
    status,
    durationSec,
    error,
    start,
    stop,
    cancel,
    clearError,
  };
}
