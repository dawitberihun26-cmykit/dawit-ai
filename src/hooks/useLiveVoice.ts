import { useCallback, useEffect, useRef, useState } from "react";
import type {
  AssistantMode,
  ResponseLanguage,
  UILanguage,
  VoiceName,
} from "../types";

export type LiveVoicePhase = "idle" | "connecting" | "listening" | "speaking";

export interface LiveTranscriptTurn {
  id: string;
  role: "user" | "assistant";
  text: string;
}

interface UseLiveVoiceOptions {
  language: ResponseLanguage;
  uiLanguage: UILanguage;
  voice: VoiceName;
  mode: AssistantMode;
  userName: string;
  customInstructions: string;
  volume: number;
  muted: boolean;
  micDeniedMessage: string;
  onTurnCommitted?: (role: "user" | "assistant", text: string) => void;
  onError: (msg: string) => void;
}

const TARGET_INPUT_SAMPLE_RATE = 16000;
const OUTPUT_SAMPLE_RATE = 24000;

function downsampleToInt16Base64(
  input: Float32Array,
  inputSampleRate: number,
  targetRate: number,
): string {
  let samples: Float32Array;
  if (inputSampleRate === targetRate) {
    samples = input;
  } else {
    const ratio = inputSampleRate / targetRate;
    const newLen = Math.max(1, Math.round(input.length / ratio));
    samples = new Float32Array(newLen);
    for (let i = 0; i < newLen; i += 1) {
      const start = Math.floor(i * ratio);
      const end = Math.min(input.length, Math.floor((i + 1) * ratio));
      let sum = 0;
      let count = 0;
      for (let j = start; j < end; j += 1) {
        sum += input[j];
        count += 1;
      }
      samples[i] = count > 0 ? sum / count : input[start] ?? 0;
    }
  }

  const pcm = new Int16Array(samples.length);
  for (let i = 0; i < samples.length; i += 1) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    pcm[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
  }

  const bytes = new Uint8Array(pcm.buffer);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function decodeBase64PcmToFloat32(base64: string): Float32Array<ArrayBuffer> {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  const int16 = new Int16Array(bytes.buffer, bytes.byteOffset, Math.floor(len / 2));
  const float32: Float32Array<ArrayBuffer> = new Float32Array(int16.length);
  for (let i = 0; i < int16.length; i += 1) {
    float32[i] = int16[i] / 0x8000;
  }
  return float32;
}

export function useLiveVoice({
  language,
  uiLanguage,
  voice,
  mode,
  userName,
  customInstructions,
  volume,
  muted,
  micDeniedMessage,
  onTurnCommitted,
  onError,
}: UseLiveVoiceOptions) {
  const [active, setActive] = useState(false);
  const [phase, setPhase] = useState<LiveVoicePhase>("idle");
  const [audioLevel, setAudioLevel] = useState(0);
  const [turns, setTurns] = useState<LiveTranscriptTurn[]>([]);

  const activeRef = useRef(false);
  const wsRef = useRef<WebSocket | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const sourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const nextStartTimeRef = useRef(0);
  const micMutedRef = useRef(false);

  const volumeRef = useRef(volume);
  const mutedRef = useRef(muted);
  const onTurnCommittedRef = useRef(onTurnCommitted);
  const onErrorRef = useRef(onError);
  const micDeniedRef = useRef(micDeniedMessage);

  const currentUserTurnIdRef = useRef<string | null>(null);
  const currentUserTextRef = useRef("");
  const currentAssistantTurnIdRef = useRef<string | null>(null);
  const currentAssistantTextRef = useRef("");

  useEffect(() => {
    volumeRef.current = volume;
    mutedRef.current = muted;
    if (gainNodeRef.current) {
      gainNodeRef.current.gain.value = muted
        ? 0
        : Math.min(1, Math.max(0, volume));
    }
  }, [volume, muted]);

  useEffect(() => {
    onTurnCommittedRef.current = onTurnCommitted;
    onErrorRef.current = onError;
    micDeniedRef.current = micDeniedMessage;
  }, [onTurnCommitted, onError, micDeniedMessage]);

  const stopPlaybackQueue = useCallback(() => {
    activeSourcesRef.current.forEach((node) => {
      try {
        node.onended = null;
        node.stop();
      } catch {
        // Ignore already-stopped nodes
      }
    });
    activeSourcesRef.current.clear();
    nextStartTimeRef.current = 0;
  }, []);

  const commitUserTurn = useCallback(() => {
    const text = currentUserTextRef.current.trim();
    if (text) {
      onTurnCommittedRef.current?.("user", text);
    }
    currentUserTurnIdRef.current = null;
    currentUserTextRef.current = "";
  }, []);

  const commitAssistantTurn = useCallback(() => {
    const text = currentAssistantTextRef.current.trim();
    if (text) {
      onTurnCommittedRef.current?.("assistant", text);
    }
    currentAssistantTurnIdRef.current = null;
    currentAssistantTextRef.current = "";
  }, []);

  const cleanup = useCallback(() => {
    activeRef.current = false;
    stopPlaybackQueue();

    if (processorRef.current) {
      try {
        processorRef.current.onaudioprocess = null;
        processorRef.current.disconnect();
      } catch {
        // Ignore
      }
      processorRef.current = null;
    }

    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.disconnect();
      } catch {
        // Ignore
      }
      sourceNodeRef.current = null;
    }

    if (inputCtxRef.current) {
      const ctx = inputCtxRef.current;
      inputCtxRef.current = null;
      void ctx.close().catch(() => {});
    }

    if (outputCtxRef.current) {
      const ctx = outputCtxRef.current;
      outputCtxRef.current = null;
      gainNodeRef.current = null;
      void ctx.close().catch(() => {});
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }

    if (wsRef.current) {
      const ws = wsRef.current;
      wsRef.current = null;
      try {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: "end" }));
        }
        ws.close();
      } catch {
        // Ignore
      }
    }

    setAudioLevel(0);
    setPhase("idle");
    setActive(false);
  }, [stopPlaybackQueue]);

  const schedulePcmChunk = useCallback((base64Audio: string) => {
    const ctx = outputCtxRef.current;
    const gain = gainNodeRef.current;
    if (!ctx || !gain || !activeRef.current) return;

    if (ctx.state === "suspended") {
      void ctx.resume().catch(() => {});
    }

    const floats = decodeBase64PcmToFloat32(base64Audio);
    if (floats.length === 0) return;

    const buffer = ctx.createBuffer(1, floats.length, OUTPUT_SAMPLE_RATE);
    buffer.copyToChannel(floats, 0);

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(gain);

    const startAt = Math.max(ctx.currentTime + 0.02, nextStartTimeRef.current);
    nextStartTimeRef.current = startAt + buffer.duration;
    activeSourcesRef.current.add(source);
    setPhase("speaking");

    // Subtle animated audio level during AI speech
    let peak = 0;
    const step = Math.max(1, Math.floor(floats.length / 64));
    for (let i = 0; i < floats.length; i += step) {
      const abs = Math.abs(floats[i]);
      if (abs > peak) peak = abs;
    }
    setAudioLevel(Math.min(1, peak * 1.4));

    source.onended = () => {
      activeSourcesRef.current.delete(source);
      if (activeSourcesRef.current.size === 0 && activeRef.current) {
        setPhase("listening");
        setAudioLevel(0);
      }
    };

    source.start(startAt);
  }, []);

  const appendTranscript = useCallback(
    (role: "user" | "assistant", chunk: string) => {
      const trimmed = chunk;
      if (!trimmed) return;

      if (role === "user") {
        // If Dawit was speaking previously, finalize assistant turn text
        if (currentAssistantTurnIdRef.current) {
          commitAssistantTurn();
        }
        const id = currentUserTurnIdRef.current ?? crypto.randomUUID();
        currentUserTurnIdRef.current = id;
        const nextText = currentUserTextRef.current
          ? `${currentUserTextRef.current}${trimmed}`
          : trimmed;
        currentUserTextRef.current = nextText;
        setTurns((prev) => {
          const exists = prev.some((t) => t.id === id);
          if (exists) {
            return prev.map((t) => (t.id === id ? { ...t, text: nextText } : t));
          }
          return [...prev.slice(-30), { id, role: "user", text: nextText }];
        });
      } else {
        if (currentUserTurnIdRef.current) {
          commitUserTurn();
        }
        const id = currentAssistantTurnIdRef.current ?? crypto.randomUUID();
        currentAssistantTurnIdRef.current = id;
        const nextText = currentAssistantTextRef.current
          ? `${currentAssistantTextRef.current}${trimmed}`
          : trimmed;
        currentAssistantTextRef.current = nextText;
        setTurns((prev) => {
          const exists = prev.some((t) => t.id === id);
          if (exists) {
            return prev.map((t) => (t.id === id ? { ...t, text: nextText } : t));
          }
          return [...prev.slice(-30), { id, role: "assistant", text: nextText }];
        });
      }
    },
    [commitAssistantTurn, commitUserTurn],
  );

  const startSession = useCallback(async () => {
    if (activeRef.current) return;

    if (!navigator.mediaDevices?.getUserMedia) {
      onErrorRef.current("Live voice chat is not supported in this browser.");
      return;
    }

    setTurns([]);
    currentUserTurnIdRef.current = null;
    currentUserTextRef.current = "";
    currentAssistantTurnIdRef.current = null;
    currentAssistantTextRef.current = "";
    micMutedRef.current = false;

    setActive(true);
    setPhase("connecting");
    activeRef.current = true;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      if (!activeRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      streamRef.current = stream;

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) {
        throw new Error("Web Audio API is not supported in this browser.");
      }

      // Output context locked to 24kHz for Gemini Live PCM output
      const outputCtx = new AudioCtx({ sampleRate: OUTPUT_SAMPLE_RATE });
      const gainNode = outputCtx.createGain();
      gainNode.gain.value = mutedRef.current
        ? 0
        : Math.min(1, Math.max(0, volumeRef.current));
      gainNode.connect(outputCtx.destination);
      if (outputCtx.state === "suspended") {
        await outputCtx.resume().catch(() => {});
      }
      outputCtxRef.current = outputCtx;
      gainNodeRef.current = gainNode;

      // Input context for microphone capture (downsampled cleanly to 16kHz PCM)
      let inputCtx: AudioContext;
      try {
        inputCtx = new AudioCtx({ sampleRate: TARGET_INPUT_SAMPLE_RATE });
      } catch {
        inputCtx = new AudioCtx();
      }
      if (inputCtx.state === "suspended") {
        await inputCtx.resume().catch(() => {});
      }
      inputCtxRef.current = inputCtx;

      const wsProtocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const params = new URLSearchParams({
        language,
        uiLang: uiLanguage,
        voice,
        mode,
        userName: userName.slice(0, 50),
        custom: customInstructions.slice(0, 800),
      });
      const ws = new WebSocket(
        `${wsProtocol}//${window.location.host}/api/live-voice?${params.toString()}`,
      );
      wsRef.current = ws;

      ws.onmessage = (event) => {
        if (!activeRef.current) return;
        let msg: { type?: string; data?: string; text?: string; message?: string };
        try {
          msg = JSON.parse(event.data);
        } catch {
          return;
        }

        if (msg.type === "ready") {
          setPhase("listening");
        } else if (msg.type === "audio" && msg.data) {
          schedulePcmChunk(msg.data);
        } else if (msg.type === "inputTranscript" && msg.text) {
          appendTranscript("user", msg.text);
        } else if (msg.type === "outputTranscript" && msg.text) {
          appendTranscript("assistant", msg.text);
        } else if (msg.type === "interrupted") {
          stopPlaybackQueue();
          commitAssistantTurn();
          setPhase("listening");
        } else if (msg.type === "turnComplete") {
          commitUserTurn();
          commitAssistantTurn();
          if (activeSourcesRef.current.size === 0) {
            setPhase("listening");
          }
        } else if (msg.type === "error" && msg.message) {
          onErrorRef.current(msg.message);
          cleanup();
        } else if (msg.type === "closed") {
          commitUserTurn();
          commitAssistantTurn();
          cleanup();
        }
      };

      ws.onerror = () => {
        if (activeRef.current) {
          onErrorRef.current(
            "Could not connect to live voice conversation. Please try again.",
          );
          cleanup();
        }
      };

      ws.onclose = () => {
        if (activeRef.current) {
          commitUserTurn();
          commitAssistantTurn();
          cleanup();
        }
      };

      // Start streaming microphone PCM frames once WebSocket is open
      const source = inputCtx.createMediaStreamSource(stream);
      const processor = inputCtx.createScriptProcessor(4096, 1, 1);
      // Zero-gain sink keeps ScriptProcessor alive without echoing mic locally
      const silentGain = inputCtx.createGain();
      silentGain.gain.value = 0;

      source.connect(processor);
      processor.connect(silentGain);
      silentGain.connect(inputCtx.destination);
      sourceNodeRef.current = source;
      processorRef.current = processor;

      processor.onaudioprocess = (e) => {
        if (!activeRef.current || micMutedRef.current) return;
        const socket = wsRef.current;
        if (!socket || socket.readyState !== WebSocket.OPEN) return;

        const inputData = e.inputBuffer.getChannelData(0);

        // Drive live 3D orb level when listening
        if (activeSourcesRef.current.size === 0) {
          let sumSq = 0;
          for (let i = 0; i < inputData.length; i += 8) {
            sumSq += inputData[i] * inputData[i];
          }
          const rms = Math.sqrt(sumSq / Math.max(1, inputData.length / 8));
          setAudioLevel(Math.min(1, rms * 6.5));
        }

        const base64 = downsampleToInt16Base64(
          inputData,
          inputCtx.sampleRate,
          TARGET_INPUT_SAMPLE_RATE,
        );
        socket.send(JSON.stringify({ type: "audio", data: base64 }));
      };
    } catch (err) {
      cleanup();
      const isPermissionError =
        err instanceof DOMException &&
        (err.name === "NotAllowedError" || err.name === "PermissionDeniedError");
      onErrorRef.current(
        isPermissionError
          ? micDeniedRef.current
          : err instanceof Error
            ? err.message
            : "Could not start live voice session.",
      );
    }
  }, [
    appendTranscript,
    cleanup,
    commitAssistantTurn,
    commitUserTurn,
    customInstructions,
    language,
    mode,
    schedulePcmChunk,
    stopPlaybackQueue,
    uiLanguage,
    userName,
    voice,
  ]);

  const endSession = useCallback(() => {
    commitUserTurn();
    commitAssistantTurn();
    cleanup();
  }, [cleanup, commitAssistantTurn, commitUserTurn]);

  const interrupt = useCallback(() => {
    stopPlaybackQueue();
    commitAssistantTurn();
    setPhase("listening");
    setAudioLevel(0);
  }, [commitAssistantTurn, stopPlaybackQueue]);

  useEffect(() => {
    return () => {
      cleanup();
    };
  }, [cleanup]);

  return {
    active,
    phase,
    audioLevel,
    turns,
    startSession,
    endSession,
    interrupt,
  };
}
