import { useCallback, useEffect, useRef, useState } from "react";
import type { ResponseLanguage } from "../types";

export type VoiceSessionPhase =
  | "idle"
  | "listening"
  | "transcribing"
  | "thinking"
  | "speaking";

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
    reader.onerror = () => reject(new Error("Could not encode audio."));
    reader.readAsDataURL(blob);
  });
}

interface UseContinuousVoiceOptions {
  language: ResponseLanguage;
  micDeniedMessage: string;
  onTranscriptReady: (text: string) => void;
  onInterruptAssistant: () => void;
  onError: (msg: string) => void;
}

const SPEECH_THRESHOLD = 0.035;
const SPEECH_MIN_HOLD_MS = 180;
const SILENCE_SUBMIT_MS = 1350;
const MAX_UTTERANCE_MS = 45_000;

export function useContinuousVoice({
  language,
  micDeniedMessage,
  onTranscriptReady,
  onInterruptAssistant,
  onError,
}: UseContinuousVoiceOptions) {
  const [active, setActive] = useState(false);
  const [phase, setPhase] = useState<VoiceSessionPhase>("idle");
  const [audioLevel, setAudioLevel] = useState(0);
  const [hasSpeech, setHasSpeech] = useState(false);

  const activeRef = useRef(false);
  const phaseRef = useRef<VoiceSessionPhase>("idle");
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const rafRef = useRef<number | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const speechStartedRef = useRef(false);
  const speechAboveSinceRef = useRef<number | null>(null);
  const lastSpeechAtRef = useRef<number | null>(null);
  const turnStartedAtRef = useRef<number>(0);
  const manualSubmitRef = useRef(false);
  const cancelTurnRef = useRef(false);
  const transcribeAbortRef = useRef<AbortController | null>(null);
  const languageRef = useRef(language);
  const onTranscriptReadyRef = useRef(onTranscriptReady);
  const onErrorRef = useRef(onError);
  const micDeniedRef = useRef(micDeniedMessage);

  useEffect(() => {
    languageRef.current = language;
    onTranscriptReadyRef.current = onTranscriptReady;
    onErrorRef.current = onError;
    micDeniedRef.current = micDeniedMessage;
  }, [language, onTranscriptReady, onError, micDeniedMessage]);

  const setPhaseBoth = useCallback((next: VoiceSessionPhase) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  const stopMeterLoop = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setAudioLevel(0);
  }, []);

  const releaseMedia = useCallback(() => {
    stopMeterLoop();
    transcribeAbortRef.current?.abort();
    transcribeAbortRef.current = null;

    if (recorderRef.current) {
      const rec = recorderRef.current;
      recorderRef.current = null;
      rec.ondataavailable = null;
      rec.onstop = null;
      if (rec.state === "recording") {
        try {
          rec.stop();
        } catch {
          // Ignore stop errors
        }
      }
    }

    if (audioCtxRef.current) {
      const ctx = audioCtxRef.current;
      audioCtxRef.current = null;
      analyserRef.current = null;
      void ctx.close().catch(() => {});
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  }, [stopMeterLoop]);

  const startListeningTurnRef = useRef<() => void>(() => {});

  const startListeningTurn = useCallback(() => {
    if (!activeRef.current || !streamRef.current) return;

    stopMeterLoop();
    transcribeAbortRef.current?.abort();
    transcribeAbortRef.current = null;

    if (recorderRef.current && recorderRef.current.state === "recording") {
      cancelTurnRef.current = true;
      try {
        recorderRef.current.stop();
      } catch {
        // Ignore
      }
      recorderRef.current = null;
    }

    chunksRef.current = [];
    speechStartedRef.current = false;
    speechAboveSinceRef.current = null;
    lastSpeechAtRef.current = null;
    manualSubmitRef.current = false;
    cancelTurnRef.current = false;
    turnStartedAtRef.current = performance.now();
    setHasSpeech(false);
    setPhaseBoth("listening");

    const stream = streamRef.current;
    const preferredMime = pickSupportedAudioMime();
    let recorder: MediaRecorder;
    try {
      recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);
    } catch {
      onErrorRef.current("Voice recording is not supported in this browser.");
      activeRef.current = false;
      setActive(false);
      setPhaseBoth("idle");
      releaseMedia();
      return;
    }

    recorderRef.current = recorder;

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) {
        chunksRef.current.push(ev.data);
      }
    };

    recorder.onstop = async () => {
      stopMeterLoop();
      const wasCanceled = cancelTurnRef.current;
      const hadSpeech = speechStartedRef.current || manualSubmitRef.current;
      const activeMime = recorder.mimeType || preferredMime || "audio/webm";
      const chunks = [...chunksRef.current];
      chunksRef.current = [];

      if (recorderRef.current === recorder) {
        recorderRef.current = null;
      }

      if (!activeRef.current || wasCanceled) {
        return;
      }

      if (!hadSpeech || chunks.length === 0) {
        // Keep listening quietly without wasting an API call
        window.setTimeout(() => {
          if (activeRef.current && phaseRef.current === "listening") {
            startListeningTurnRef.current();
          }
        }, 180);
        return;
      }

      setPhaseBoth("transcribing");
      setHasSpeech(false);

      const controller = new AbortController();
      transcribeAbortRef.current = controller;

      try {
        const blob = new Blob(chunks, { type: activeMime });
        const audioBase64 = await blobToBase64(blob);
        if (!activeRef.current || controller.signal.aborted) return;

        const res = await fetch("/api/transcribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            audioBase64,
            mimeType: activeMime,
            language: languageRef.current,
          }),
        });
        const data = await res.json();
        if (!activeRef.current || controller.signal.aborted) return;

        if (!res.ok) {
          throw new Error(data.error || "Could not understand audio.");
        }

        const transcript =
          typeof data.text === "string" ? data.text.trim() : "";
        if (!transcript) {
          startListeningTurnRef.current();
          return;
        }

        setPhaseBoth("thinking");
        onTranscriptReadyRef.current(transcript);
      } catch (err) {
        if (!activeRef.current || controller.signal.aborted) return;
        const isAbort = err instanceof DOMException && err.name === "AbortError";
        if (!isAbort) {
          onErrorRef.current(
            err instanceof Error ? err.message : "Could not transcribe voice.",
          );
          startListeningTurnRef.current();
        }
      } finally {
        if (transcribeAbortRef.current === controller) {
          transcribeAbortRef.current = null;
        }
      }
    };

    try {
      recorder.start(250);
    } catch {
      onErrorRef.current("Could not start microphone recording.");
      return;
    }

    // Live RMS meter & silence end-of-turn detector
    const analyser = analyserRef.current;
    if (analyser) {
      const dataArray = new Uint8Array(analyser.fftSize);
      const tick = () => {
        if (!activeRef.current || phaseRef.current !== "listening") {
          setAudioLevel(0);
          return;
        }

        analyser.getByteTimeDomainData(dataArray);
        let sumSq = 0;
        for (let i = 0; i < dataArray.length; i += 1) {
          const centered = (dataArray[i] - 128) / 128;
          sumSq += centered * centered;
        }
        const rms = Math.sqrt(sumSq / dataArray.length);
        const normalized = Math.min(1, rms * 5.2);
        setAudioLevel(normalized);

        const now = performance.now();
        if (rms >= SPEECH_THRESHOLD) {
          if (speechAboveSinceRef.current === null) {
            speechAboveSinceRef.current = now;
          } else if (
            !speechStartedRef.current &&
            now - speechAboveSinceRef.current >= SPEECH_MIN_HOLD_MS
          ) {
            speechStartedRef.current = true;
            setHasSpeech(true);
          }
          lastSpeechAtRef.current = now;
        } else {
          speechAboveSinceRef.current = null;
        }

        const shouldAutoSubmit =
          (speechStartedRef.current &&
            lastSpeechAtRef.current !== null &&
            now - lastSpeechAtRef.current >= SILENCE_SUBMIT_MS) ||
          now - turnStartedAtRef.current >= MAX_UTTERANCE_MS;

        if (shouldAutoSubmit && recorderRef.current?.state === "recording") {
          if (speechStartedRef.current) {
            recorderRef.current.stop();
            return;
          }
          // Silently recycle long idle window so blobs stay small
          cancelTurnRef.current = true;
          recorderRef.current.stop();
          window.setTimeout(() => {
            if (activeRef.current && phaseRef.current === "listening") {
              startListeningTurnRef.current();
            }
          }, 80);
          return;
        }

        rafRef.current = window.requestAnimationFrame(tick);
      };

      rafRef.current = window.requestAnimationFrame(tick);
    }
  }, [releaseMedia, setPhaseBoth, stopMeterLoop]);

  useEffect(() => {
    startListeningTurnRef.current = startListeningTurn;
  }, [startListeningTurn]);

  const startSession = useCallback(async () => {
    if (activeRef.current) return;

    if (
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      onErrorRef.current(
        "Continuous voice chat is not supported in this browser.",
      );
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

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        if (ctx.state === "suspended") {
          await ctx.resume().catch(() => {});
        }
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 512;
        analyser.smoothingTimeConstant = 0.6;
        source.connect(analyser);
        audioCtxRef.current = ctx;
        analyserRef.current = analyser;
      }

      activeRef.current = true;
      setActive(true);
      startListeningTurn();
    } catch {
      releaseMedia();
      activeRef.current = false;
      setActive(false);
      setPhaseBoth("idle");
      onErrorRef.current(micDeniedRef.current);
    }
  }, [releaseMedia, setPhaseBoth, startListeningTurn]);

  const endSession = useCallback(() => {
    activeRef.current = false;
    cancelTurnRef.current = true;
    setActive(false);
    setHasSpeech(false);
    setPhaseBoth("idle");
    onInterruptAssistant();
    releaseMedia();
  }, [onInterruptAssistant, releaseMedia, setPhaseBoth]);

  const submitNow = useCallback(() => {
    if (
      phaseRef.current === "listening" &&
      recorderRef.current?.state === "recording"
    ) {
      manualSubmitRef.current = true;
      recorderRef.current.stop();
    }
  }, []);

  const interruptAndListen = useCallback(() => {
    if (!activeRef.current) return;
    transcribeAbortRef.current?.abort();
    transcribeAbortRef.current = null;
    onInterruptAssistant();
    startListeningTurn();
  }, [onInterruptAssistant, startListeningTurn]);

  const markSpeaking = useCallback(() => {
    if (!activeRef.current) return;
    stopMeterLoop();
    setPhaseBoth("speaking");
  }, [setPhaseBoth, stopMeterLoop]);

  const markThinking = useCallback(() => {
    if (!activeRef.current) return;
    stopMeterLoop();
    setPhaseBoth("thinking");
  }, [setPhaseBoth, stopMeterLoop]);

  const resumeListening = useCallback(() => {
    if (!activeRef.current) return;
    startListeningTurn();
  }, [startListeningTurn]);

  useEffect(() => {
    return () => {
      activeRef.current = false;
      cancelTurnRef.current = true;
      releaseMedia();
    };
  }, [releaseMedia]);

  return {
    active,
    phase,
    audioLevel,
    hasSpeech,
    startSession,
    endSession,
    submitNow,
    interruptAndListen,
    markSpeaking,
    markThinking,
    resumeListening,
  };
}
