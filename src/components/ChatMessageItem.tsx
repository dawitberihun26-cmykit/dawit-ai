import { useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  FileCode2,
  FileText,
  Globe,
  Loader2,
  RotateCcw,
  Square,
  Volume2,
} from "lucide-react";
import type { Translations } from "../i18n";
import type { ChatMessage } from "../types";
import { formatFileSize } from "../utils/files";
import { AssistantEmblem } from "./AssistantEmblem";
import { MarkdownRenderer } from "./MarkdownRenderer";

interface ChatMessageItemProps {
  message: ChatMessage;
  t: Translations;
  isStreaming: boolean;
  streamingStatus: "idle" | "thinking" | "searching";
  isLastAssistant: boolean;
  isSpeaking: boolean;
  isLoadingSpeech: boolean;
  onSpeak: (message: ChatMessage) => void;
  onRegenerate?: () => void;
}

function formatTime(ts: number): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(ts));
  } catch {
    return "";
  }
}

function getHostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function ChatMessageItem({
  message,
  t,
  isStreaming,
  streamingStatus,
  isLastAssistant,
  isSpeaking,
  isLoadingSpeech,
  onSpeak,
  onRegenerate,
}: ChatMessageItemProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  if (message.role === "user") {
    return (
      <div className="flex justify-end">
        <div className="max-w-[88%] sm:max-w-[78%] space-y-2">
          {message.attachments && message.attachments.length > 0 && (
            <div className="flex flex-wrap justify-end gap-2">
              {message.attachments.map((att) =>
                att.kind === "image" && att.previewUrl ? (
                  <div
                    key={att.id}
                    className="rounded-2xl overflow-hidden border border-blue-400/25 bg-[#0B1630] max-w-[230px] shadow-lg"
                  >
                    <img
                      src={att.previewUrl}
                      alt={att.name}
                      referrerPolicy="no-referrer"
                      className="max-h-52 w-auto object-cover block"
                    />
                  </div>
                ) : (
                  <div
                    key={att.id}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-2xl glass-card text-slate-100 max-w-[240px]"
                  >
                    {att.kind === "pdf" ? (
                      <FileText className="w-4 h-4 text-violet-300 shrink-0" />
                    ) : (
                      <FileCode2 className="w-4 h-4 text-blue-300 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-medium truncate">
                        {att.name}
                      </div>
                      <div className="text-[11px] text-slate-400 tabular-nums">
                        {att.kind.toUpperCase()} · {formatFileSize(att.size)}
                      </div>
                    </div>
                  </div>
                ),
              )}
            </div>
          )}

          {message.content.trim() && (
            <div className="rounded-3xl rounded-tr-md px-5 py-3.5 bg-gradient-to-br from-[#1B336B]/90 via-[#1C2A63]/90 to-[#2B1F5E]/85 border border-blue-400/30 shadow-[0_8px_28px_rgba(37,99,235,0.18),inset_0_1px_0_rgba(255,255,255,0.12)] text-slate-50 text-[15.5px] leading-[1.65] whitespace-pre-wrap break-words">
              {message.content}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 text-[11px] text-slate-500 px-1.5 tabular-nums">
            {message.webSearchUsed && (
              <>
                <span className="inline-flex items-center gap-1 text-blue-300/90">
                  <Globe className="w-3 h-3" />
                  {t.webSearch}
                </span>
                <span aria-hidden="true">·</span>
              </>
            )}
            <span>{formatTime(message.createdAt)}</span>
          </div>
        </div>
      </div>
    );
  }

  // Dawit AI Assistant Message Bubble
  const showPending = isStreaming && !message.content;

  return (
    <div className="flex items-start gap-3 sm:gap-3.5 group">
      <div className="pt-1 shrink-0">
        <AssistantEmblem size="sm" />
      </div>

      <div className="flex-1 min-w-0 glass-card rounded-3xl rounded-tl-md px-4 sm:px-5 py-4 space-y-2.5">
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <span className="font-display font-semibold text-blue-100">
            {t.appName}
          </span>
          {message.model && (
            <>
              <span aria-hidden="true">·</span>
              <span>
                {message.model === "gemini-3.5-flash-lite"
                  ? "Flash Lite"
                  : "Helium"}
              </span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{formatTime(message.createdAt)}</span>
        </div>

        {showPending ? (
          <div className="flex items-center gap-2.5 py-2 text-sm text-blue-200/80">
            <Loader2 className="w-4 h-4 animate-spin text-violet-400 shrink-0" />
            <span>
              {streamingStatus === "searching" ? t.searchingWeb : t.thinking}
            </span>
          </div>
        ) : message.error ? (
          <div className="rounded-2xl px-4 py-3 border border-rose-500/30 bg-rose-500/[0.08] text-rose-200 text-sm leading-relaxed">
            <span className="font-medium text-rose-300">{t.errorPrefix}: </span>
            {message.content}
          </div>
        ) : (
          <>
            <MarkdownRenderer
              content={message.content}
              copyLabel={t.copy}
              copiedLabel={t.copied}
            />
            {isStreaming && (
              <span
                className="inline-block w-1.5 h-4 bg-gradient-to-b from-blue-400 to-violet-400 align-middle rounded-xs animate-pulse ml-0.5"
                aria-hidden="true"
              />
            )}
          </>
        )}

        {/* Grounded Web Sources */}
        {message.sources && message.sources.length > 0 && !isStreaming && (
          <div className="pt-3 border-t border-blue-200/[0.1]">
            <div className="flex items-center gap-1.5 text-xs font-medium text-blue-200/80 mb-2">
              <Globe className="w-3.5 h-3.5 text-blue-400" />
              <span>
                {t.sources} ({message.sources.length})
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {message.sources.map((src) => (
                <a
                  key={src.url}
                  href={src.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#070E1F]/80 hover:bg-[#101F3F]/90 border border-blue-200/[0.11] text-xs transition-colors min-w-0"
                >
                  <div className="min-w-0">
                    <div className="text-slate-100 truncate">
                      {src.title || getHostname(src.url)}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">
                      {getHostname(src.url)}
                    </div>
                  </div>
                  <ExternalLink className="w-3.5 h-3.5 text-blue-300/70 shrink-0" />
                </a>
              ))}
            </div>
          </div>
        )}

        {/* Action Bar */}
        {!isStreaming && message.content && (
          <div className="flex items-center flex-wrap gap-1 pt-1">
            {!message.error && (
              <>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 min-h-[34px] px-2.5 rounded-xl text-xs text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors whitespace-nowrap"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-blue-400" />
                      <span>{t.copied}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>{t.copy}</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => onSpeak(message)}
                  className={`inline-flex items-center gap-1.5 min-h-[34px] px-2.5 rounded-xl text-xs transition-colors whitespace-nowrap ${
                    isSpeaking || isLoadingSpeech
                      ? "text-blue-200 bg-gradient-to-r from-blue-600/25 to-violet-600/25 border border-blue-400/35"
                      : "text-slate-400 hover:text-white hover:bg-white/[0.06] border border-transparent"
                  }`}
                >
                  {isLoadingSpeech ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>{t.thinking}</span>
                    </>
                  ) : isSpeaking ? (
                    <>
                      <Square className="w-3 h-3 fill-current" />
                      <span>{t.stopSpeaking}</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>{t.readAloud}</span>
                    </>
                  )}
                </button>
              </>
            )}

            {isLastAssistant && onRegenerate && (
              <button
                type="button"
                onClick={onRegenerate}
                className="inline-flex items-center gap-1.5 min-h-[34px] px-2.5 rounded-xl text-xs text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{message.error ? t.retry : t.regenerate}</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
