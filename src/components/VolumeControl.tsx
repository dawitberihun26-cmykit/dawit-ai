import { useEffect, useRef, useState } from "react";
import { Volume1, Volume2, VolumeX } from "lucide-react";
import type { Translations } from "../i18n";

interface VolumePopoverProps {
  volume: number;
  muted: boolean;
  onChangeVolume: (vol: number) => void;
  onToggleMute: () => void;
  t: Translations;
}

export function VolumeIcon({
  volume,
  muted,
  className = "w-[18px] h-[18px]",
}: {
  volume: number;
  muted: boolean;
  className?: string;
}) {
  if (muted || volume <= 0.01) return <VolumeX className={className} />;
  if (volume < 0.5) return <Volume1 className={className} />;
  return <Volume2 className={className} />;
}

export function VolumePopover({
  volume,
  muted,
  onChangeVolume,
  onToggleMute,
  t,
}: VolumePopoverProps) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("touchstart", handleOutside);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
    };
  }, [open]);

  const pct = muted ? 0 : Math.round(volume * 100);

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={t.voiceVolume}
        title={muted ? t.voiceMutedLabel : `${t.voiceVolume} ${pct}%`}
        className={`min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl transition-colors ${
          muted
            ? "text-rose-300 bg-rose-500/14 hover:bg-rose-500/22"
            : "text-slate-300 hover:text-white hover:bg-white/[0.07]"
        }`}
      >
        <VolumeIcon volume={volume} muted={muted} />
      </button>

      {open && (
        <div className="absolute right-0 top-12 z-50 w-64 p-4 rounded-2xl glass-panel space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-blue-100">
              {t.voiceVolume}
            </span>
            <span className="text-xs font-mono tabular-nums text-blue-200/80">
              {pct}%
            </span>
          </div>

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
              if (muted && next > 0) {
                onToggleMute();
              }
            }}
            className="w-full h-1.5 rounded-full accent-violet-500 bg-blue-200/[0.14] cursor-pointer"
          />

          <button
            type="button"
            onClick={onToggleMute}
            className={`w-full min-h-[38px] px-3 rounded-xl text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors ${
              muted
                ? "btn-dawit-glow text-white"
                : "bg-white/[0.07] hover:bg-white/[0.12] text-slate-100 border border-blue-200/[0.12]"
            }`}
          >
            <VolumeIcon volume={volume} muted={muted} className="w-4 h-4" />
            <span>{muted ? t.unmuteVoice : t.muteVoice}</span>
          </button>
        </div>
      )}
    </div>
  );
}
