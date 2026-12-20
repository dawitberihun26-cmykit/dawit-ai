import { useEffect, useRef } from "react";
import { Hand, Loader2, Mic, PhoneOff } from "lucide-react";
import type { Translations } from "../i18n";
import type { LiveTranscriptTurn, LiveVoicePhase } from "../hooks/useLiveVoice";
import { AssistantEmblem } from "./AssistantEmblem";
import { DawitOrb } from "./DawitOrb";
import { VolumeIcon } from "./VolumeControl";

interface VoiceConversationOverlayProps {
  open: boolean;
  phase: LiveVoicePhase;
  audioLevel: number;
  volume: number;
  muted: boolean;
  turns: LiveTranscriptTurn[];
  t: Translations;
  onChangeVolume: (vol: number) => void;
  onToggleMute: () => void;
  onInterrupt: () => void;
  onEnd: () => void;
}

export function VoiceConversationOverlay({
  open,
  phase,
  audioLevel,
  volume,
  muted,
  turns,
  t,
  onChangeVolume,
  onToggleMute,
  onInterrupt,
  onEnd,
}: VoiceConversationOverlayProps) {
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    transcriptEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [open, turns]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onEnd();
      } else if (
        e.code === "Space" &&
        !(e.target instanceof HTMLInputElement)
      ) {
        e.preventDefault();
        if (phase === "speaking") {
          onInterrupt();
        }
      } else if (
        (e.key === "m" || e.key === "M") &&
        !(e.target instanceof HTMLInputElement)
      ) {
        e.preventDefault();
        onToggleMute();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onEnd, onInterrupt, onToggleMute, open, phase]);

  if (!open) return null;

  const pct = muted ? 0 : Math.round(volume * 100);
  const canInterrupt = phase === "speaking";

  const orbState =
    phase === "connecting"
      ? "thinking"
      : phase === "idle"
        ? "listening"
        : muted && phase === "speaking"
          ? "idle"
          : phase;

  const statusText =
    phase === "connecting"
      ? t.voiceConnecting
      : phase === "speaking"
        ? muted
          ? t.voiceMutedLabel
          : t.voiceSpeaking
        : t.voiceListening;

  const subHint =
    phase === "speaking"
      ? t.tapToInterrupt
      : phase === "connecting"
        ? t.voiceReadyHint
        : t.voiceLiveHint;

  const barMultipliers = [0.42, 0.72, 0.95, 1, 0.85, 1, 0.74, 0.92, 0.45];

  const handleOrbTap = () => {
    if (canInterrupt) {
      onInterrupt();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col justify-between nebula-canvas text-slate-100"
      role="dialog"
      aria-modal="true"
      aria-label={t.voiceMode}
    >
      {/* Glass Top Bar */}
      <div className="h-16 shrink-0 px-4 sm:px-6 flex items-center justify-between border-b border-blue-200/[0.1] bg-[#040712]/60 backdrop-blur-xl">
        <div className="flex items-center gap-2.5 min-w-0">
          <AssistantEmblem size="sm" />
          <span className="font-display font-bold text-[15px] bg-gradient-to-r from-white via-blue-100 to-violet-200 bg-clip-text text-transparent truncate">
            {t.appName}
          </span>
          <span aria-hidden="true" className="text-blue-200/30">
            ·
          </span>
          <span className="text-xs text-blue-200/75 truncate">
            {t.voiceMode}
          </span>
        </div>

        <button
          type="button"
          onClick={onEnd}
          className="min-h-[40px] px-4 rounded-xl bg-rose-500/14 hover:bg-rose-500/24 border border-rose-400/35 text-rose-100 text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
        >
          <PhoneOff className="w-3.5 h-3.5" />
          <span>{t.endVoice}</span>
        </button>
      </div>

      {/* Center Stage with 3D AI Orb & Live Transcript */}
      <div className="flex-1 flex flex-col items-center justify-center px-4 sm:px-6 py-4 gap-4 overflow-y-auto min-h-0">
        <button
          type="button"
          onClick={handleOrbTap}
          aria-label={canInterrupt ? t.interrupt : statusText}
          className="relative flex items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 transition-transform active:scale-[0.98] shrink-0"
        >
          {(phase === "listening" || (phase === "speaking" && !muted)) && (
            <span
              aria-hidden="true"
              className="absolute inset-4 rounded-full border border-blue-400/40 animate-voice-ping pointer-events-none"
            />
          )}
          <DawitOrb
            size="stage"
            state={orbState}
            audioLevel={audioLevel}
          />
        </button>

        {/* Reactive Audio Spectrum Visualizer */}
        <div
          className="h-8 flex items-center justify-center gap-1.5 shrink-0"
          aria-hidden="true"
        >
          {phase === "connecting" ? (
            <Loader2 className="w-5 h-5 animate-spin text-violet-300" />
          ) : (
            barMultipliers.map((mult, idx) => {
              const scaleY =
                phase === "listening"
                  ? Math.max(0.22, audioLevel * mult * 1.25)
                  : phase === "speaking" && !muted
                    ? Math.max(0.35, 0.35 + audioLevel * mult * 0.85)
                    : 0.18;
              return (
                <span
                  key={idx}
                  style={{
                    transform: `scaleY(${scaleY})`,
                    animationDelay: `${idx * 0.08}s`,
                  }}
                  className={`w-1.5 h-7 rounded-full transition-transform duration-75 origin-center ${
                    phase === "speaking" && !muted
                      ? "bg-gradient-to-t from-blue-500 to-violet-400 animate-wave-bar"
                      : phase === "listening"
                        ? "bg-gradient-to-t from-blue-500 via-cyan-400 to-violet-400"
                        : "bg-blue-300/25"
                  }`}
                />
              );
            })
          )}
        </div>

        {/* Live Status */}
        <div className="text-center space-y-1 max-w-md shrink-0">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight bg-gradient-to-r from-white via-blue-100 to-violet-200 bg-clip-text text-transparent">
            {statusText}
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
            {subHint}
          </p>
        </div>

        {/* Live Word-for-Word Scrolling Transcript */}
        {turns.length > 0 && (
          <div className="w-full max-w-xl max-h-[28vh] overflow-y-auto glass-card rounded-2xl px-4 py-3 space-y-2.5">
            {turns.map((turn) => (
              <div
                key={turn.id}
                className={`flex flex-col ${
                  turn.role === "user" ? "items-end" : "items-start"
                }`}
              >
                <span className="text-[10px] font-medium text-slate-400 px-1 mb-0.5">
                  {turn.role === "user" ? t.youLabel : t.appName}
                </span>
                <p
                  className={`max-w-[88%] rounded-2xl px-3.5 py-2 text-xs sm:text-sm leading-relaxed ${
                    turn.role === "user"
                      ? "bg-gradient-to-br from-blue-600/35 to-violet-600/30 border border-blue-400/25 text-blue-50"
                      : "bg-white/[0.04] border border-blue-200/[0.1] text-slate-100"
                  }`}
                >
                  {turn.text}
                </p>
              </div>
            ))}
            <div ref={transcriptEndRef} />
          </div>
        )}
      </div>

      {/* Bottom Glass Control Bar */}
      <div className="shrink-0 border-t border-blue-200/[0.11] bg-[#070D1F]/88 backdrop-blur-xl px-4 sm:px-6 pt-4 pb-safe">
        <div className="max-w-xl mx-auto space-y-3">
          {/* Volume & Mute Row */}
          <div className="flex items-center gap-3 px-1">
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? t.unmuteVoice : t.muteVoice}
              className={`min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center border transition-colors shrink-0 ${
                muted
                  ? "bg-rose-500/18 border-rose-400/35 text-rose-200"
                  : "glass-card text-blue-100 hover:border-blue-400/40"
              }`}
            >
              <VolumeIcon volume={volume} muted={muted} className="w-5 h-5" />
            </button>

            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={pct}
              aria-label={t.voiceVolume}
              onChange={(e) => {
                const next = Number(e.target.value) / 100;
                onChangeVolume(next);
                if (muted && next > 0) onToggleMute();
              }}
              className="flex-1 h-2 rounded-full accent-violet-500 bg-blue-200/[0.14] cursor-pointer"
            />

            <span className="w-10 text-right font-mono text-xs text-blue-200/80 tabular-nums shrink-0">
              {pct}%
            </span>
          </div>

          {/* Primary Action Buttons */}
          <div className="grid grid-cols-2 gap-3">
            {canInterrupt ? (
              <button
                type="button"
                onClick={onInterrupt}
                className="btn-dawit-glow min-h-[52px] px-4 rounded-2xl text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
              >
                <Hand className="w-4 h-4 shrink-0" />
                <span>{t.interrupt}</span>
              </button>
            ) : (
              <div className="glass-card min-h-[52px] px-4 rounded-2xl text-sm font-semibold text-blue-100 inline-flex items-center justify-center gap-2">
                {phase === "connecting" ? (
                  <Loader2 className="w-4 h-4 shrink-0 animate-spin text-violet-300" />
                ) : (
                  <Mic className="w-4 h-4 shrink-0 text-blue-300" />
                )}
                <span>{statusText}</span>
              </div>
            )}

            <button
              type="button"
              onClick={onEnd}
              className="min-h-[52px] px-4 rounded-2xl bg-rose-500/15 hover:bg-rose-500/24 border border-rose-400/35 text-rose-100 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              <PhoneOff className="w-4 h-4 shrink-0" />
              <span>{t.endVoice}</span>
            </button>
          </div>

          <p className="hidden sm:block text-center text-[11px] text-slate-400/80">
            Space · {t.interrupt} &nbsp;/&nbsp; M ·{" "}
            {muted ? t.unmuteVoice : t.muteVoice} &nbsp;/&nbsp; Esc · {t.endVoice}
          </p>
        </div>
      </div>
    </div>
  );
}
