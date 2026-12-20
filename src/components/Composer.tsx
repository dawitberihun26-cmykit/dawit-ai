import { useEffect, useRef, type DragEvent, type KeyboardEvent } from "react";
import {
  ArrowUp,
  AudioLines,
  Code2,
  FileCode2,
  FileText,
  Globe,
  ImagePlus,
  Loader2,
  Mic,
  Paperclip,
  Square,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import type { Translations } from "../i18n";
import type { PendingAttachment } from "../types";
import type { RecorderStatus } from "../hooks/useVoiceRecorder";
import { formatFileSize } from "../utils/files";

interface ComposerProps {
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
  onStopGenerating: () => void;
  isGenerating: boolean;
  attachments: PendingAttachment[];
  onFilesSelected: (files: FileList | File[]) => void;
  onRemoveAttachment: (id: string) => void;
  webSearch: boolean;
  onToggleWebSearch: () => void;
  engineerMode: boolean;
  onToggleEngineerMode: () => void;
  voiceMuted: boolean;
  onToggleMute: () => void;
  voiceStatus: RecorderStatus;
  voiceDurationSec: number;
  onStartVoice: () => void;
  onStopVoice: () => void;
  onCancelVoice: () => void;
  onStartVoiceChat: () => void;
  t: Translations;
  isDragging: boolean;
  onDragStateChange: (dragging: boolean) => void;
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function Composer({
  value,
  onChange,
  onSend,
  onStopGenerating,
  isGenerating,
  attachments,
  onFilesSelected,
  onRemoveAttachment,
  webSearch,
  onToggleWebSearch,
  engineerMode,
  onToggleEngineerMode,
  voiceMuted,
  onToggleMute,
  voiceStatus,
  voiceDurationSec,
  onStartVoice,
  onStopVoice,
  onCancelVoice,
  onStartVoiceChat,
  t,
  isDragging,
  onDragStateChange,
}: ComposerProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 170)}px`;
  }, [value]);

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      if (!isGenerating && (value.trim() || attachments.length > 0)) {
        onSend();
      }
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    onDragStateChange(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onFilesSelected(e.dataTransfer.files);
    }
  };

  const canSend =
    !isGenerating &&
    voiceStatus === "idle" &&
    (value.trim().length > 0 || attachments.length > 0);

  return (
    <div
      className="w-full max-w-[840px] mx-auto px-3 sm:px-6 pt-2 pb-safe"
      onDragOver={(e) => {
        e.preventDefault();
        if (!isDragging) onDragStateChange(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          onDragStateChange(false);
        }
      }}
      onDrop={handleDrop}
    >
      <div
        className={`relative rounded-3xl glass-panel transition-all ${
          isDragging
            ? "border-violet-400 shadow-[0_0_40px_rgba(139,92,246,0.3)]"
            : "focus-within:border-blue-400/50 focus-within:shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_12px_40px_rgba(37,99,235,0.22)]"
        }`}
      >
        {/* Drag overlay */}
        {isDragging && (
          <div className="absolute inset-0 z-20 rounded-3xl flex items-center justify-center bg-[#040712]/88 backdrop-blur-sm pointer-events-none">
            <p className="text-sm font-medium text-blue-200">{t.dropFilesHint}</p>
          </div>
        )}

        {/* Attached Files Preview Strip */}
        {attachments.length > 0 && (
          <div className="flex flex-wrap gap-2 px-3.5 pt-3.5 pb-1">
            {attachments.map((att) => (
              <div
                key={att.id}
                className="relative flex items-center gap-2.5 pl-2 pr-8 py-1.5 rounded-2xl bg-[#112042]/85 border border-blue-300/[0.16] max-w-[230px]"
              >
                {att.kind === "image" && att.previewUrl ? (
                  <img
                    src={att.previewUrl}
                    alt={att.name}
                    referrerPolicy="no-referrer"
                    className="w-9 h-9 rounded-xl object-cover shrink-0 border border-white/10"
                  />
                ) : att.kind === "pdf" ? (
                  <div className="w-9 h-9 rounded-xl bg-violet-500/18 border border-violet-400/30 flex items-center justify-center shrink-0">
                    <FileText className="w-4 h-4 text-violet-300" />
                  </div>
                ) : (
                  <div className="w-9 h-9 rounded-xl bg-blue-500/15 border border-blue-400/25 flex items-center justify-center shrink-0">
                    <FileCode2 className="w-4 h-4 text-blue-300" />
                  </div>
                )}

                <div className="min-w-0">
                  <div className="text-xs font-medium text-slate-100 truncate">
                    {att.name}
                  </div>
                  <div className="text-[10.5px] text-slate-400 tabular-nums">
                    {formatFileSize(att.size)}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onRemoveAttachment(att.id)}
                  aria-label={`Remove ${att.name}`}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Voice Dictation Active Bar */}
        {voiceStatus !== "idle" ? (
          <div className="px-4 py-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {voiceStatus === "recording" ? (
                <div className="flex items-center gap-1 h-5 shrink-0" aria-hidden="true">
                  {[0, 0.14, 0.28, 0.12, 0.24].map((delay, i) => (
                    <span
                      key={i}
                      style={{ animationDelay: `${delay}s` }}
                      className="w-1 h-full rounded-full bg-gradient-to-t from-blue-500 to-violet-400 animate-wave-bar"
                    />
                  ))}
                </div>
              ) : (
                <Loader2 className="w-4 h-4 text-violet-400 animate-spin shrink-0" />
              )}
              <div className="min-w-0">
                <p className="text-sm text-slate-100 truncate">
                  {voiceStatus === "recording"
                    ? t.composerListening
                    : t.composerTranscribing}
                </p>
                {voiceStatus === "recording" && (
                  <p className="text-xs text-blue-300/80 font-mono tabular-nums">
                    {formatDuration(voiceDurationSec)}
                  </p>
                )}
              </div>
            </div>

            {voiceStatus === "recording" && (
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={onCancelVoice}
                  className="min-h-[38px] px-3 rounded-xl text-xs font-medium text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors"
                >
                  {t.cancel}
                </button>
                <button
                  type="button"
                  onClick={onStopVoice}
                  className="btn-dawit-glow min-h-[38px] px-3.5 rounded-xl text-xs font-medium text-white inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Square className="w-3 h-3 fill-current" />
                  <span>{t.stopRecording}</span>
                </button>
              </div>
            )}
          </div>
        ) : (
          <textarea
            ref={textareaRef}
            rows={1}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              engineerMode ? t.engineerPlaceholder : t.composerPlaceholder
            }
            className="w-full resize-none bg-transparent px-4 sm:px-5 pt-4 pb-2 text-[15.5px] leading-relaxed text-slate-100 placeholder:text-slate-400/75 focus:outline-none max-h-[170px]"
          />
        )}

        {/* Functional Bottom Toolbar */}
        <div className="flex items-center justify-between gap-2 px-2.5 sm:px-3 pb-3 pt-1">
          <div className="flex items-center gap-0.5 sm:gap-1 min-w-0">
            <input
              ref={imageInputRef}
              type="file"
              multiple
              accept="image/png,image/jpeg,image/webp,image/gif"
              className="hidden"
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  onFilesSelected(e.target.files);
                }
                e.target.value = "";
              }}
            />
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="application/pdf,.txt,.md,.csv,.tsv,.json,.js,.jsx,.ts,.tsx,.py,.java,.kt,.go,.rs,.c,.cpp,.cs,.php,.rb,.sql,.html,.css,.xml,.yaml,.yml,.sh,.log"
              className="hidden"
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  onFilesSelected(e.target.files);
                }
                e.target.value = "";
              }}
            />

            {/* Dedicated Image Upload Button */}
            <button
              type="button"
              onClick={() => imageInputRef.current?.click()}
              aria-label={t.uploadImage}
              title={t.uploadImage}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-blue-300/85 hover:text-white hover:bg-white/[0.08] transition-colors shrink-0"
            >
              <ImagePlus className="w-[18px] h-[18px]" />
            </button>

            {/* File / PDF Upload Button */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label={t.uploadFilePdf}
              title={t.uploadFilePdf}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-300/85 hover:text-white hover:bg-white/[0.08] transition-colors shrink-0"
            >
              <Paperclip className="w-[18px] h-[18px]" />
            </button>

            {/* Web Search Toggle */}
            <button
              type="button"
              onClick={onToggleWebSearch}
              aria-pressed={webSearch}
              title={webSearch ? t.webSearchOn : t.webSearch}
              className={`min-h-[38px] px-2.5 sm:px-3 rounded-xl inline-flex items-center gap-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 border ${
                webSearch
                  ? "bg-blue-500/20 border-blue-400/45 text-blue-200 shadow-[0_0_16px_rgba(59,130,246,0.2)]"
                  : "bg-transparent border-transparent text-slate-400 hover:text-slate-100 hover:bg-white/[0.07]"
              }`}
            >
              <Globe className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">
                {webSearch ? t.webSearchOn : t.webSearch}
              </span>
            </button>

            {/* Engineer Pro Mode Toggle */}
            <button
              type="button"
              onClick={onToggleEngineerMode}
              aria-pressed={engineerMode}
              title={t.modeEngineer}
              className={`min-h-[38px] px-2.5 sm:px-3 rounded-xl inline-flex items-center gap-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 border ${
                engineerMode
                  ? "bg-gradient-to-r from-cyan-500/20 to-violet-500/22 border-cyan-400/45 text-cyan-100 shadow-[0_0_16px_rgba(34,211,238,0.18)]"
                  : "bg-transparent border-transparent text-slate-400 hover:text-slate-100 hover:bg-white/[0.07]"
              }`}
            >
              <Code2 className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">{t.modeEngineerShort}</span>
            </button>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {/* Speaker Mute / Unmute Button */}
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={voiceMuted ? t.unmuteVoice : t.muteVoice}
              title={voiceMuted ? t.unmuteVoice : t.muteVoice}
              className={`min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl transition-colors shrink-0 ${
                voiceMuted
                  ? "text-rose-300 bg-rose-500/14 hover:bg-rose-500/22"
                  : "text-slate-300 hover:text-white hover:bg-white/[0.08]"
              }`}
            >
              {voiceMuted ? (
                <VolumeX className="w-[18px] h-[18px]" />
              ) : (
                <Volume2 className="w-[18px] h-[18px]" />
              )}
            </button>

            {voiceStatus === "idle" && !isGenerating && (
              <>
                {/* Microphone Dictation Button */}
                <button
                  type="button"
                  onClick={onStartVoice}
                  aria-label={t.voiceInput}
                  title={t.voiceInput}
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-300 hover:text-white hover:bg-white/[0.08] transition-colors shrink-0"
                >
                  <Mic className="w-[18px] h-[18px]" />
                </button>

                {/* Continuous Voice Conversation Button */}
                <button
                  type="button"
                  onClick={onStartVoiceChat}
                  aria-label={t.voiceMode}
                  title={t.voiceMode}
                  className="min-w-[40px] min-h-[40px] px-2.5 flex items-center justify-center gap-1.5 rounded-xl bg-violet-500/16 hover:bg-violet-500/28 border border-violet-400/35 text-violet-100 text-xs font-medium transition-colors whitespace-nowrap shrink-0"
                >
                  <AudioLines className="w-4 h-4 text-violet-300 shrink-0" />
                  <span className="hidden md:inline">{t.voiceMode}</span>
                </button>
              </>
            )}

            {/* Send / Stop Primary Button */}
            {isGenerating ? (
              <button
                type="button"
                onClick={onStopGenerating}
                aria-label={t.stopGenerating}
                title={t.stopGenerating}
                className="min-w-[42px] min-h-[42px] flex items-center justify-center rounded-2xl bg-slate-100 hover:bg-white text-[#040712] transition-colors shrink-0 shadow-lg"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onSend}
                disabled={!canSend}
                aria-label={t.sendMessage}
                title={t.sendMessage}
                className={`min-w-[42px] min-h-[42px] flex items-center justify-center rounded-2xl transition-all shrink-0 ${
                  canSend
                    ? "btn-dawit-glow text-white"
                    : "bg-white/[0.06] text-slate-500 cursor-not-allowed"
                }`}
              >
                <ArrowUp className="w-[18px] h-[18px]" />
              </button>
            )}
          </div>
        </div>
      </div>

      <p className="mt-2.5 text-center text-[11px] text-slate-500/90 leading-snug px-2">
        {t.disclaimer}
      </p>
    </div>
  );
}
