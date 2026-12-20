import { useCallback, useEffect, useRef, useState } from "react";
import type { ResponseLanguage, VoiceName } from "../types";

export interface UseAudioPlayerOptions {
  volume: number;
  muted: boolean;
}

export interface PlayAudioOptions {
  onEnded?: () => void;
  forcePlay?: boolean;
}

// Tiny silent WAV used to unlock audio playback on Android Chrome user gestures
const SILENT_WAV_DATA_URL =
  "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";

export function useAudioPlayer({ volume, muted }: UseAudioPlayerOptions) {
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const cacheRef = useRef<Map<string, string>>(new Map());
  const activeRequestRef = useRef<number>(0);
  const fetchAbortRef = useRef<AbortController | null>(null);
  const volumeRef = useRef(volume);
  const mutedRef = useRef(muted);
  const onEndedCallbackRef = useRef<(() => void) | null>(null);

  const ensureAudioElement = useCallback(() => {
    if (!audioRef.current) {
      audioRef.current = new Audio();
      audioRef.current.preload = "auto";
    }
    audioRef.current.volume = mutedRef.current
      ? 0
      : Math.min(1, Math.max(0, volumeRef.current));
    audioRef.current.muted = mutedRef.current;
    return audioRef.current;
  }, []);

  // Keep active playback volume/mute synchronized in real time
  useEffect(() => {
    volumeRef.current = volume;
    mutedRef.current = muted;
    if (audioRef.current) {
      audioRef.current.volume = muted ? 0 : Math.min(1, Math.max(0, volume));
      audioRef.current.muted = muted;
    }
  }, [volume, muted]);

  // Call inside a user click handler so Android Chrome & mobile browsers allow
  // subsequent automatic TTS replies after async fetch calls.
  const unlockAudio = useCallback(() => {
    try {
      const audio = ensureAudioElement();
      if (!audio.src) {
        audio.src = SILENT_WAV_DATA_URL;
      }
      const prevMuted = audio.muted;
      audio.muted = true;
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.then === "function") {
        playPromise
          .then(() => {
            audio.pause();
            audio.currentTime = 0;
            audio.muted = prevMuted;
          })
          .catch(() => {
            audio.muted = prevMuted;
          });
      } else {
        audio.muted = prevMuted;
      }
    } catch {
      // Ignore autoplay unlock errors safely
    }
  }, [ensureAudioElement]);

  const stop = useCallback(() => {
    activeRequestRef.current += 1;
    onEndedCallbackRef.current = null;
    fetchAbortRef.current?.abort();
    fetchAbortRef.current = null;
    if (audioRef.current) {
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setPlayingId(null);
    setLoadingId(null);
  }, []);

  useEffect(() => {
    const cache = cacheRef.current;
    return () => {
      fetchAbortRef.current?.abort();
      if (audioRef.current) {
        audioRef.current.pause();
      }
      cache.forEach((url) => URL.revokeObjectURL(url));
      cache.clear();
    };
  }, []);

  const play = useCallback(
    async (
      id: string,
      text: string,
      language: ResponseLanguage,
      voice: VoiceName,
      options?: PlayAudioOptions,
    ) => {
      setError(null);

      // Respect mute on automatic replies (unless explicitly previewing / forcePlay)
      if (mutedRef.current && !options?.forcePlay) {
        options?.onEnded?.();
        return;
      }

      // Toggle off if user manually taps the same active message button
      if (!options?.forcePlay && !options?.onEnded && (playingId === id || loadingId === id)) {
        stop();
        return;
      }

      stop();
      const requestId = activeRequestRef.current;
      onEndedCallbackRef.current = options?.onEnded ?? null;

      const cacheKey = `${id}:${voice}:${text.length}:${text.slice(0, 48)}:${text.slice(-32)}`;

      try {
        let objectUrl = cacheRef.current.get(cacheKey);
        if (!objectUrl) {
          setLoadingId(id);
          const controller = new AbortController();
          fetchAbortRef.current = controller;

          const res = await fetch("/api/tts", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: controller.signal,
            body: JSON.stringify({ text, language, voice }),
          });
          const data = await res.json();
          if (requestId !== activeRequestRef.current) return;

          if (!res.ok || !data.audioBase64) {
            throw new Error(data.error || "Could not generate speech audio.");
          }

          const binary = atob(data.audioBase64);
          const bytes = new Uint8Array(binary.length);
          for (let i = 0; i < binary.length; i += 1) {
            bytes[i] = binary.charCodeAt(i);
          }
          const blob = new Blob([bytes], { type: data.mimeType || "audio/wav" });
          objectUrl = URL.createObjectURL(blob);
          if (cacheRef.current.size >= 24) {
            const oldestKey = cacheRef.current.keys().next().value;
            if (oldestKey) {
              const oldestUrl = cacheRef.current.get(oldestKey);
              if (oldestUrl) URL.revokeObjectURL(oldestUrl);
              cacheRef.current.delete(oldestKey);
            }
          }
          cacheRef.current.set(cacheKey, objectUrl);
        }

        if (requestId !== activeRequestRef.current) return;

        const audio = ensureAudioElement();
        audio.src = objectUrl;
        audio.currentTime = 0;

        audio.onended = () => {
          if (requestId === activeRequestRef.current) {
            const cb = onEndedCallbackRef.current;
            onEndedCallbackRef.current = null;
            setPlayingId(null);
            cb?.();
          }
        };
        audio.onerror = () => {
          if (requestId === activeRequestRef.current) {
            const cb = onEndedCallbackRef.current;
            onEndedCallbackRef.current = null;
            setPlayingId(null);
            setError("Audio playback failed on this device.");
            cb?.();
          }
        };

        setLoadingId(null);
        setPlayingId(id);
        await audio.play();
      } catch (err) {
        if (requestId === activeRequestRef.current) {
          const isAbort =
            err instanceof DOMException && err.name === "AbortError";
          const cb = onEndedCallbackRef.current;
          onEndedCallbackRef.current = null;
          setLoadingId(null);
          setPlayingId(null);
          if (!isAbort) {
            setError(
              err instanceof Error ? err.message : "Could not play audio.",
            );
            cb?.();
          }
        }
      }
    },
    [ensureAudioElement, loadingId, playingId, stop],
  );

  const clearError = useCallback(() => setError(null), []);

  return {
    playingId,
    loadingId,
    error,
    play,
    stop,
    unlockAudio,
    clearError,
  };
}
