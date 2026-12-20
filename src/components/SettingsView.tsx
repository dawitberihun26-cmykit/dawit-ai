import { useRef, useState } from "react";
import {
  ArrowLeft,
  Check,
  Code2,
  Download,
  Loader2,
  Square,
  Trash2,
  Upload,
  Volume2,
} from "lucide-react";
import type { Translations } from "../i18n";
import type {
  AssistantMode,
  AssistantModel,
  AssistantSettings,
  ResponseLanguage,
  ThinkingLevel,
  UILanguage,
  VoiceName,
} from "../types";
import { VolumeIcon } from "./VolumeControl";

interface SettingsViewProps {
  settings: AssistantSettings;
  onUpdateSettings: (patch: Partial<AssistantSettings>) => void;
  t: Translations;
  conversationCount: number;
  messageCount: number;
  onBack: () => void;
  onExportBackup: () => void;
  onImportBackup: (rawText: string) => boolean;
  onClearAllChats: () => void;
  isPreviewingVoice: boolean;
  isLoadingVoicePreview: boolean;
  onPreviewVoice: (voice: VoiceName) => void;
}

const VOICES: Array<{ id: VoiceName; tone: string; gender: "male" | "female" }> = [
  { id: "Puck", tone: "Friendly & natural", gender: "male" },
  { id: "Charon", tone: "Calm & deep", gender: "male" },
  { id: "Fenrir", tone: "Steady & crisp", gender: "male" },
  { id: "Kore", tone: "Warm & clear", gender: "female" },
  { id: "Zephyr", tone: "Light & bright", gender: "female" },
];

const THINKING_LEVELS: ThinkingLevel[] = ["minimal", "low", "medium", "high"];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "D";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function SettingsView({
  settings,
  onUpdateSettings,
  t,
  conversationCount,
  messageCount,
  onBack,
  onExportBackup,
  onImportBackup,
  onClearAllChats,
  isPreviewingVoice,
  isLoadingVoicePreview,
  onPreviewVoice,
}: SettingsViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [backupNotice, setBackupNotice] = useState<{
    kind: "ok" | "error";
    text: string;
  } | null>(null);

  const handleImportFile = async (file: File) => {
    try {
      const raw = await file.text();
      const ok = onImportBackup(raw);
      setBackupNotice({
        kind: ok ? "ok" : "error",
        text: ok ? t.importSuccess : t.importFailed,
      });
    } catch {
      setBackupNotice({ kind: "error", text: t.importFailed });
    }
    window.setTimeout(() => setBackupNotice(null), 3500);
  };

  const displayName = settings.userName?.trim() || "Dawit";

  return (
    <div className="flex-1 overflow-y-auto nebula-canvas">
      <div className="max-w-[800px] mx-auto px-4 sm:px-8 py-6 sm:py-10 pb-16 space-y-6">
        {/* Heading */}
        <div className="space-y-2 pb-2">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-sm text-blue-200/75 hover:text-white mb-1 transition-colors min-h-[36px]"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t.backToChat}</span>
          </button>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight bg-gradient-to-r from-white via-blue-100 to-violet-200 bg-clip-text text-transparent">
            {t.settingsTitle}
          </h1>
          <p className="text-sm text-slate-400">{t.settingsSubtitle}</p>
        </div>

        {/* User Profile Glass Card */}
        <section className="glass-card rounded-3xl p-5 sm:p-6 space-y-5">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-500 via-indigo-500 to-violet-600 flex items-center justify-center text-lg font-display font-bold text-white shrink-0 shadow-[0_0_24px_rgba(99,102,241,0.38)]">
              {getInitials(displayName)}
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base font-semibold text-white">
                {t.profileSection}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {t.profileSubtitle}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="profile-name"
                className="text-xs font-medium text-blue-100/85 block"
              >
                {t.displayName}
              </label>
              <input
                id="profile-name"
                type="text"
                maxLength={60}
                value={settings.userName}
                onChange={(e) =>
                  onUpdateSettings({ userName: e.target.value })
                }
                placeholder={t.displayNamePlaceholder}
                className="w-full h-11 rounded-xl bg-[#040712]/70 border border-blue-200/[0.12] px-3.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-400/60 transition-colors"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="profile-bio"
                className="text-xs font-medium text-blue-100/85 block"
              >
                {t.profileBio}
              </label>
              <input
                id="profile-bio"
                type="text"
                maxLength={80}
                value={settings.userBio}
                onChange={(e) =>
                  onUpdateSettings({ userBio: e.target.value })
                }
                placeholder={t.profileBioPlaceholder}
                className="w-full h-11 rounded-xl bg-[#040712]/70 border border-blue-200/[0.12] px-3.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-400/60 transition-colors"
              />
            </div>
          </div>
        </section>

        {/* Language Section */}
        <section className="glass-card rounded-3xl p-5 sm:p-6 space-y-5">
          <h2 className="font-display text-base font-semibold text-white">
            {t.languageSection}
          </h2>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-blue-200/[0.08]">
            <div>
              <div className="text-sm font-medium text-slate-100">
                {t.interfaceLanguage}
              </div>
              <div className="text-xs text-slate-400 mt-0.5">
                {t.interfaceLanguageDesc}
              </div>
            </div>
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#040712]/75 border border-blue-200/[0.1] shrink-0 self-start sm:self-auto">
              {(
                [
                  { value: "en", label: t.english },
                  { value: "am", label: t.amharic },
                ] as Array<{ value: UILanguage; label: string }>
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onUpdateSettings({ uiLanguage: opt.value })}
                  className={`min-h-[36px] px-3.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    settings.uiLanguage === opt.value
                      ? "btn-dawit-glow text-white"
                      : "text-slate-300 hover:text-white"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-sm font-medium text-slate-100">
                {t.responseLanguage}
              </div>
              <div className="text-xs text-slate-400 mt-0.5">
                {t.responseLanguageDesc}
              </div>
            </div>
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#040712]/75 border border-blue-200/[0.1] shrink-0 self-start sm:self-auto flex-wrap">
              {(
                [
                  { value: "auto", label: t.autoMatch },
                  { value: "en", label: "English" },
                  { value: "am", label: "አማርኛ" },
                ] as Array<{ value: ResponseLanguage; label: string }>
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() =>
                    onUpdateSettings({ responseLanguage: opt.value })
                  }
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    settings.responseLanguage === opt.value
                      ? "btn-dawit-glow text-white"
                      : "text-slate-300 hover:text-white"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Intelligence & Search */}
        <section className="glass-card rounded-3xl p-5 sm:p-6 space-y-5">
          <h2 className="font-display text-base font-semibold text-white">
            {t.intelligenceSection}
          </h2>

          <div className="space-y-2.5 pb-4 border-b border-blue-200/[0.08]">
            <div>
              <div className="text-sm font-medium text-slate-100">
                {t.modeLabel}
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {(
                [
                  {
                    id: "assistant",
                    title: t.modeAssistant,
                    desc: t.modeAssistantDesc,
                  },
                  {
                    id: "engineer",
                    title: t.modeEngineer,
                    desc: t.modeEngineerDesc,
                  },
                ] as Array<{ id: AssistantMode; title: string; desc: string }>
              ).map((item) => {
                const active = settings.mode === item.id;
                const isEng = item.id === "engineer";
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onUpdateSettings({ mode: item.id })}
                    className={`text-left p-4 rounded-2xl border transition-colors ${
                      active
                        ? isEng
                          ? "bg-gradient-to-br from-cyan-600/20 to-violet-600/20 border-cyan-400/50 shadow-[0_0_24px_rgba(34,211,238,0.14)]"
                          : "bg-gradient-to-br from-blue-600/20 to-violet-600/18 border-blue-400/50 shadow-[0_0_24px_rgba(59,130,246,0.14)]"
                        : "bg-[#040712]/55 border-blue-200/[0.1] hover:border-blue-300/30"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-100">
                        {isEng && (
                          <Code2 className="w-4 h-4 text-cyan-300 shrink-0" />
                        )}
                        {item.title}
                      </span>
                      {active && (
                        <Check
                          className={`w-4 h-4 shrink-0 ${
                            isEng ? "text-cyan-300" : "text-blue-300"
                          }`}
                        />
                      )}
                    </div>
                    <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                      {item.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2.5">
            <div>
              <div className="text-sm font-medium text-slate-100">
                {t.assistantModel}
              </div>
              <div className="text-xs text-slate-400 mt-0.5">
                {t.assistantModelDesc}
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {(
                [
                  {
                    id: "gemini-helium",
                    title: t.modelBalanced,
                    desc: t.modelBalancedDesc,
                  },
                  {
                    id: "gemini-3.5-flash-lite",
                    title: t.modelFast,
                    desc: t.modelFastDesc,
                  },
                ] as Array<{ id: AssistantModel; title: string; desc: string }>
              ).map((m) => {
                const active = settings.model === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onUpdateSettings({ model: m.id })}
                    className={`text-left p-4 rounded-2xl border transition-colors ${
                      active
                        ? "bg-gradient-to-br from-blue-600/20 to-violet-600/18 border-blue-400/50 shadow-[0_0_24px_rgba(59,130,246,0.14)]"
                        : "bg-[#040712]/55 border-blue-200/[0.1] hover:border-blue-300/30"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-100">
                        {m.title}
                      </span>
                      {active && (
                        <Check className="w-4 h-4 text-blue-300 shrink-0" />
                      )}
                    </div>
                    <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                      {m.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-4 border-y border-blue-200/[0.08]">
            <div>
              <div className="text-sm font-medium text-slate-100">
                {t.reasoningDepth}
              </div>
              <div className="text-xs text-slate-400 mt-0.5">
                {t.reasoningDepthDesc}
              </div>
            </div>
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#040712]/75 border border-blue-200/[0.1] self-start sm:self-auto">
              {THINKING_LEVELS.map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => onUpdateSettings({ thinkingLevel: lvl })}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-medium capitalize transition-colors whitespace-nowrap ${
                    settings.thinkingLevel === lvl
                      ? "bg-gradient-to-r from-blue-600/40 to-violet-600/35 text-white border border-blue-400/30"
                      : "text-slate-400 hover:text-slate-200 border border-transparent"
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-medium text-slate-100">
                {t.defaultWebSearch}
              </div>
              <div className="text-xs text-slate-400 mt-0.5">
                {t.defaultWebSearchDesc}
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.webSearchDefault}
              onClick={() =>
                onUpdateSettings({
                  webSearchDefault: !settings.webSearchDefault,
                })
              }
              className={`relative w-12 h-7 rounded-full transition-colors shrink-0 ${
                settings.webSearchDefault
                  ? "bg-gradient-to-r from-blue-600 to-violet-600"
                  : "bg-white/[0.12]"
              }`}
            >
              <span
                className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white transition-transform ${
                  settings.webSearchDefault ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
          </div>
        </section>

        {/* Voice & Speech */}
        <section className="glass-card rounded-3xl p-5 sm:p-6 space-y-5">
          <h2 className="font-display text-base font-semibold text-white">
            {t.voiceSection}
          </h2>

          <div className="space-y-3 pb-4 border-b border-blue-200/[0.08]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="text-sm font-medium text-slate-100">
                  {t.voiceSelection}
                </div>
                <div className="text-xs text-slate-400 mt-0.5">
                  {t.voiceSelectionDesc}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onPreviewVoice(settings.voice)}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-xl bg-[#040712]/70 hover:bg-[#101F3F] border border-blue-300/25 text-xs font-medium text-blue-100 self-start sm:self-auto transition-colors whitespace-nowrap"
              >
                {isLoadingVoicePreview ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-violet-300" />
                ) : isPreviewingVoice ? (
                  <Square className="w-3 h-3 fill-current text-blue-300" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5 text-blue-300" />
                )}
                <span>
                  {isPreviewingVoice ? t.stopSpeaking : t.testVoice}
                </span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {VOICES.map((v) => {
                const active = settings.voice === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => onUpdateSettings({ voice: v.id })}
                    className={`p-3 rounded-2xl border text-left transition-colors ${
                      active
                        ? "bg-gradient-to-br from-blue-600/22 to-violet-600/22 border-blue-400/50 text-white"
                        : "bg-[#040712]/55 border-blue-200/[0.1] text-slate-300 hover:border-blue-300/30"
                    }`}
                  >
                    <div className="text-sm font-medium">{v.id}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {v.gender === "male" ? t.maleVoice : t.femaleVoice} ·{" "}
                      {v.tone}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-blue-200/[0.08]">
            <div>
              <div className="text-sm font-medium text-slate-100">
                {t.voiceVolume}
              </div>
              <div className="text-xs text-slate-400 mt-0.5">
                {settings.voiceMuted
                  ? t.voiceMutedLabel
                  : `${Math.round(settings.voiceVolume * 100)}%`}
              </div>
            </div>
            <div className="flex items-center gap-3 w-full sm:w-64">
              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({ voiceMuted: !settings.voiceMuted })
                }
                aria-label={
                  settings.voiceMuted ? t.unmuteVoice : t.muteVoice
                }
                className={`min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center border transition-colors shrink-0 ${
                  settings.voiceMuted
                    ? "bg-rose-500/15 border-rose-400/35 text-rose-200"
                    : "bg-[#040712]/70 border-blue-200/[0.12] text-blue-100 hover:bg-[#101F3F]"
                }`}
              >
                <VolumeIcon
                  volume={settings.voiceVolume}
                  muted={settings.voiceMuted}
                  className="w-4 h-4"
                />
              </button>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={
                  settings.voiceMuted
                    ? 0
                    : Math.round(settings.voiceVolume * 100)
                }
                aria-label={t.voiceVolume}
                onChange={(e) => {
                  const next = Number(e.target.value) / 100;
                  onUpdateSettings({
                    voiceVolume: next,
                    voiceMuted: next === 0 ? true : false,
                  });
                }}
                className="flex-1 h-1.5 rounded-full accent-violet-500 bg-blue-200/[0.14] cursor-pointer"
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-medium text-slate-100">
                {t.autoReadResponses}
              </div>
              <div className="text-xs text-slate-400 mt-0.5">
                {t.autoReadResponsesDesc}
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.autoSpeak}
              onClick={() =>
                onUpdateSettings({ autoSpeak: !settings.autoSpeak })
              }
              className={`relative w-12 h-7 rounded-full transition-colors shrink-0 ${
                settings.autoSpeak
                  ? "bg-gradient-to-r from-blue-600 to-violet-600"
                  : "bg-white/[0.12]"
              }`}
            >
              <span
                className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white transition-transform ${
                  settings.autoSpeak ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
          </div>
        </section>

        {/* Personalization */}
        <section className="glass-card rounded-3xl p-5 sm:p-6 space-y-3">
          <h2 className="font-display text-base font-semibold text-white">
            {t.personalizationSection}
          </h2>
          <div>
            <label
              htmlFor="custom-instructions"
              className="text-sm font-medium text-slate-100 block"
            >
              {t.customInstructions}
            </label>
            <p className="text-xs text-slate-400 mt-0.5 mb-2.5">
              {t.customInstructionsDesc}
            </p>
            <textarea
              id="custom-instructions"
              rows={3}
              maxLength={2000}
              value={settings.customInstructions}
              onChange={(e) =>
                onUpdateSettings({ customInstructions: e.target.value })
              }
              placeholder={t.customInstructionsPlaceholder}
              className="w-full rounded-2xl bg-[#040712]/70 border border-blue-200/[0.12] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-400/55 transition-colors resize-y"
            />
          </div>
        </section>

        {/* History & Backup */}
        <section className="glass-card rounded-3xl p-5 sm:p-6 space-y-4">
          <div>
            <h2 className="font-display text-base font-semibold text-white">
              {t.storageSection}
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              {t.storageDesc} ·{" "}
              <span className="tabular-nums text-blue-100">
                {conversationCount} {t.conversationsCount}
              </span>{" "}
              ·{" "}
              <span className="tabular-nums text-blue-100">
                {messageCount} {t.messagesCount}
              </span>
            </p>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleImportFile(f);
              e.target.value = "";
            }}
          />

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onExportBackup}
              className="inline-flex items-center gap-2 min-h-[42px] px-4 rounded-xl bg-[#040712]/70 hover:bg-[#101F3F] border border-blue-200/[0.14] text-sm font-medium text-slate-100 transition-colors"
            >
              <Download className="w-4 h-4 text-blue-400" />
              <span>{t.exportChats}</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 min-h-[42px] px-4 rounded-xl bg-[#040712]/70 hover:bg-[#101F3F] border border-blue-200/[0.14] text-sm font-medium text-slate-100 transition-colors"
            >
              <Upload className="w-4 h-4 text-violet-300" />
              <span>{t.importChats}</span>
            </button>

            {!confirmClear ? (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex items-center gap-2 min-h-[42px] px-4 rounded-xl bg-rose-500/[0.1] hover:bg-rose-500/[0.18] border border-rose-400/30 text-sm font-medium text-rose-200 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                <span>{t.clearHistory}</span>
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-2 p-3 rounded-2xl bg-rose-500/[0.1] border border-rose-400/35 w-full">
                <span className="text-xs text-rose-100 flex-1 min-w-[200px]">
                  {t.clearHistoryConfirm}
                </span>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="min-h-[36px] px-3 rounded-lg text-xs font-medium text-slate-200 hover:bg-white/[0.08]"
                >
                  {t.cancel}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClearAllChats();
                    setConfirmClear(false);
                  }}
                  className="min-h-[36px] px-3 rounded-lg text-xs font-medium bg-rose-600 hover:bg-rose-500 text-white"
                >
                  {t.confirmDelete}
                </button>
              </div>
            )}
          </div>

          {backupNotice && (
            <p
              className={`text-xs ${
                backupNotice.kind === "ok" ? "text-blue-300" : "text-rose-300"
              }`}
            >
              {backupNotice.text}
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
