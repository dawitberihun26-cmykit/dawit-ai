import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AudioLines,
  Bug,
  CalendarClock,
  Code2,
  Globe,
  Hand,
  Languages,
  Layers,
  Lightbulb,
  Loader2,
  Menu,
  MessageSquarePlus,
  PanelLeft,
  Settings,
  ShieldCheck,
  Volume2,
  X,
} from "lucide-react";
import { ChatMessageItem } from "./components/ChatMessageItem";
import { Composer } from "./components/Composer";
import { DawitOrb } from "./components/DawitOrb";
import { SettingsView } from "./components/SettingsView";
import { Sidebar } from "./components/Sidebar";
import { VoiceConversationOverlay } from "./components/VoiceConversationOverlay";
import { VolumePopover } from "./components/VolumeControl";
import { useAudioPlayer } from "./hooks/useAudioPlayer";
import { useLiveVoice } from "./hooks/useLiveVoice";
import { useVoiceRecorder } from "./hooks/useVoiceRecorder";
import { translations } from "./i18n";
import type {
  ActiveView,
  AssistantSettings,
  ChatMessage,
  Conversation,
  MessageAttachment,
  PendingAttachment,
  SourceCitation,
  VoiceName,
} from "./types";
import { processUploadedFile } from "./utils/files";
import {
  deriveConversationTitle,
  exportConversationsJson,
  loadConversations,
  loadSettings,
  parseImportedBackup,
  saveConversations,
  saveSettings,
} from "./utils/storage";

const PROMPT_ICONS = [Lightbulb, Languages, Globe, CalendarClock];
const ENGINEER_ICONS = [Layers, Bug, ShieldCheck, Code2];

export default function App() {
  const [conversations, setConversations] = useState<Conversation[]>(() =>
    loadConversations(),
  );
  const [settings, setSettings] = useState<AssistantSettings>(() =>
    loadSettings(),
  );
  const [activeConversationId, setActiveConversationId] = useState<
    string | null
  >(null);
  const [activeView, setActiveView] = useState<ActiveView>("chat");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);

  const [input, setInput] = useState("");
  const [pendingAttachments, setPendingAttachments] = useState<
    PendingAttachment[]
  >([]);
  const [webSearch, setWebSearch] = useState<boolean>(
    () => loadSettings().webSearchDefault,
  );
  const [isDragging, setIsDragging] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const [isGenerating, setIsGenerating] = useState(false);
  const [streamingMsgId, setStreamingMsgId] = useState<string | null>(null);
  const [streamingStatus, setStreamingStatus] = useState<
    "idle" | "thinking" | "searching"
  >("idle");
  const abortRef = useRef<AbortController | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const stickToBottomRef = useRef(true);
  const activeConvIdRef = useRef<string | null>(null);

  const t = translations[settings.uiLanguage];

  // Persist conversations & settings to localStorage
  useEffect(() => {
    saveConversations(conversations);
  }, [conversations]);

  useEffect(() => {
    saveSettings(settings);
    document.documentElement.lang = settings.uiLanguage;
  }, [settings]);

  const showNotice = useCallback((msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((curr) => (curr === msg ? null : curr));
    }, 4500);
  }, []);

  const audioPlayer = useAudioPlayer({
    volume: settings.voiceVolume,
    muted: settings.voiceMuted,
  });

  useEffect(() => {
    if (audioPlayer.error) {
      showNotice(audioPlayer.error);
      audioPlayer.clearError();
    }
  }, [audioPlayer, showNotice]);

  const stopGenerating = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsGenerating(false);
    setStreamingMsgId(null);
    setStreamingStatus("idle");
  }, []);

  const handleInterruptAssistant = useCallback(() => {
    stopGenerating();
    audioPlayer.stop();
  }, [audioPlayer, stopGenerating]);

  useEffect(() => {
    activeConvIdRef.current = activeConversationId;
  }, [activeConversationId]);

  const handleLiveTurnCommitted = useCallback(
    (role: "user" | "assistant", text: string) => {
      const cleaned = text.trim();
      if (!cleaned) return;
      const newMsg: ChatMessage = {
        id: crypto.randomUUID(),
        role,
        content: cleaned,
        createdAt: Date.now(),
      };
      const existingId = activeConvIdRef.current;
      if (existingId) {
        setConversations((prev) =>
          prev
            .map((c) =>
              c.id === existingId
                ? {
                    ...c,
                    updatedAt: Date.now(),
                    messages: [...c.messages, newMsg],
                  }
                : c,
            )
            .sort((a, b) => b.updatedAt - a.updatedAt),
        );
      } else {
        const newId = crypto.randomUUID();
        activeConvIdRef.current = newId;
        setActiveConversationId(newId);
        const conv: Conversation = {
          id: newId,
          title: deriveConversationTitle(cleaned),
          createdAt: Date.now(),
          updatedAt: Date.now(),
          messages: [newMsg],
        };
        setConversations((prev) => [conv, ...prev]);
      }
    },
    [],
  );

  const liveVoice = useLiveVoice({
    language: settings.responseLanguage,
    uiLanguage: settings.uiLanguage,
    voice: settings.voice,
    mode: settings.mode,
    userName: settings.userName,
    customInstructions: settings.customInstructions,
    volume: settings.voiceVolume,
    muted: settings.voiceMuted,
    micDeniedMessage: t.micDenied,
    onTurnCommitted: handleLiveTurnCommitted,
    onError: showNotice,
  });

  const handleVoiceTranscribed = useCallback((text: string) => {
    setInput((prev) => (prev.trim() ? `${prev.trim()} ${text}` : text));
  }, []);

  const voiceRecorder = useVoiceRecorder(
    settings.responseLanguage,
    handleVoiceTranscribed,
    t.micDenied,
  );

  useEffect(() => {
    if (voiceRecorder.error) {
      showNotice(voiceRecorder.error);
      voiceRecorder.clearError();
    }
  }, [showNotice, voiceRecorder]);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeConversationId) ?? null,
    [conversations, activeConversationId],
  );

  const totalMessageCount = useMemo(
    () => conversations.reduce((sum, c) => sum + c.messages.length, 0),
    [conversations],
  );

  const scrollToBottom = useCallback((instant = false) => {
    const el = scrollContainerRef.current;
    if (!el) return;
    el.scrollTo({
      top: el.scrollHeight,
      behavior: instant ? "auto" : "smooth",
    });
  }, []);

  useEffect(() => {
    if (activeView === "chat" && stickToBottomRef.current) {
      scrollToBottom(isGenerating);
    }
  }, [activeConversation?.messages, activeView, isGenerating, scrollToBottom]);

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    stickToBottomRef.current = distanceFromBottom < 120;
  };

  const handleUpdateSettings = useCallback(
    (patch: Partial<AssistantSettings>) => {
      setSettings((prev) => ({ ...prev, ...patch }));
      if (typeof patch.webSearchDefault === "boolean") {
        setWebSearch(patch.webSearchDefault);
      }
    },
    [],
  );

  const handleToggleMute = useCallback(() => {
    setSettings((prev) => ({ ...prev, voiceMuted: !prev.voiceMuted }));
  }, []);

  const handleChangeVolume = useCallback((nextVolume: number) => {
    const clamped = Math.min(1, Math.max(0, nextVolume));
    setSettings((prev) => ({ ...prev, voiceVolume: clamped }));
  }, []);

  const handleStartVoiceChat = useCallback(() => {
    audioPlayer.unlockAudio();
    handleInterruptAssistant();
    setActiveView("chat");
    void liveVoice.startSession();
  }, [audioPlayer, handleInterruptAssistant, liveVoice]);

  const handleNewChat = useCallback(() => {
    if (liveVoice.active) liveVoice.endSession();
    handleInterruptAssistant();
    activeConvIdRef.current = null;
    setActiveConversationId(null);
    setActiveView("chat");
    setInput("");
    setPendingAttachments([]);
    setWebSearch(settings.webSearchDefault);
    stickToBottomRef.current = true;
  }, [handleInterruptAssistant, liveVoice, settings.webSearchDefault]);

  const handleSelectConversation = useCallback(
    (id: string) => {
      if (id !== activeConversationId) {
        if (liveVoice.active) liveVoice.endSession();
        handleInterruptAssistant();
      }
      activeConvIdRef.current = id;
      setActiveConversationId(id);
      setActiveView("chat");
      stickToBottomRef.current = true;
    },
    [activeConversationId, handleInterruptAssistant, liveVoice],
  );

  const handleDeleteConversation = useCallback(
    (id: string) => {
      setConversations((prev) => prev.filter((c) => c.id !== id));
      if (activeConversationId === id) {
        if (liveVoice.active) liveVoice.endSession();
        handleInterruptAssistant();
        activeConvIdRef.current = null;
        setActiveConversationId(null);
      }
    },
    [activeConversationId, handleInterruptAssistant, liveVoice],
  );

  const handleRenameConversation = useCallback((id: string, title: string) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, title } : c)),
    );
  }, []);

  const handleFilesSelected = useCallback(
    async (fileList: FileList | File[]) => {
      const files = Array.from(fileList).slice(0, 6);
      const added: PendingAttachment[] = [];

      for (const file of files) {
        try {
          const result = await processUploadedFile(file);
          if (result.error === "too_large") {
            showNotice(`${file.name}: ${t.fileTooLarge}`);
            continue;
          }
          if (result.error === "unsupported" || !result.attachment) {
            showNotice(t.unsupportedFile);
            continue;
          }
          added.push(result.attachment);
        } catch {
          showNotice(`${file.name}: ${t.unsupportedFile}`);
        }
      }

      if (added.length > 0) {
        setPendingAttachments((prev) => [...prev, ...added].slice(0, 6));
      }
    },
    [showNotice, t.fileTooLarge, t.unsupportedFile],
  );

  const streamAssistantReply = useCallback(
    async (
      convId: string,
      promptText: string,
      attachmentsToSend: PendingAttachment[],
      historyMessages: ChatMessage[],
      useWebSearch: boolean,
      fromVoice = false,
    ) => {
      audioPlayer.stop();

      const assistantMsgId = crypto.randomUUID();
      const assistantPlaceholder: ChatMessage = {
        id: assistantMsgId,
        role: "assistant",
        content: "",
        createdAt: Date.now(),
        model: settings.model,
      };

      setConversations((prev) =>
        prev.map((c) =>
          c.id === convId
            ? {
                ...c,
                updatedAt: Date.now(),
                messages: [...c.messages, assistantPlaceholder],
              }
            : c,
        ),
      );

      setIsGenerating(true);
      setStreamingMsgId(assistantMsgId);
      setStreamingStatus(useWebSearch ? "searching" : "thinking");
      stickToBottomRef.current = true;
      void fromVoice;

      const controller = new AbortController();
      abortRef.current = controller;

      let accumulatedText = "";
      let collectedSources: SourceCitation[] = [];
      let hadError = false;

      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            message: promptText,
            history: historyMessages
              .filter((m) => !m.error && m.content.trim())
              .slice(-24)
              .map((m) => ({ role: m.role, content: m.content })),
            attachments: attachmentsToSend.map((a) => ({
              id: a.id,
              name: a.name,
              kind: a.kind,
              mimeType: a.mimeType,
              size: a.size,
              data: a.data,
              textContent: a.textContent,
            })),
            language: settings.responseLanguage,
            model: settings.model,
            webSearch: useWebSearch,
            customInstructions: settings.customInstructions,
            thinkingLevel: settings.thinkingLevel,
            mode: settings.mode,
          }),
        });

        if (!res.ok || !res.body) {
          let errText = "Could not reach Dawit AI right now.";
          try {
            const errJson = await res.json();
            if (errJson?.error) errText = errJson.error;
          } catch {
            // Keep default message
          }
          throw new Error(errText);
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        const updateAssistantMessage = (patch: Partial<ChatMessage>) => {
          setConversations((prev) =>
            prev.map((c) => {
              if (c.id !== convId) return c;
              return {
                ...c,
                updatedAt: Date.now(),
                messages: c.messages.map((m) =>
                  m.id === assistantMsgId ? { ...m, ...patch } : m,
                ),
              };
            }),
          );
        };

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split("\n\n");
          buffer = frames.pop() ?? "";

          for (const frame of frames) {
            if (!frame.trim()) continue;
            let eventType = "message";
            let dataStr = "";
            for (const line of frame.split("\n")) {
              if (line.startsWith("event:")) {
                eventType = line.slice(6).trim();
              } else if (line.startsWith("data:")) {
                dataStr += line.slice(5).trim();
              }
            }
            if (!dataStr) continue;

            try {
              const payload = JSON.parse(dataStr);
              if (eventType === "status") {
                if (payload.state === "searching") {
                  setStreamingStatus("searching");
                } else if (payload.state === "thinking") {
                  setStreamingStatus("thinking");
                }
              } else if (
                eventType === "delta" &&
                typeof payload.text === "string"
              ) {
                accumulatedText += payload.text;
                updateAssistantMessage({ content: accumulatedText });
              } else if (
                eventType === "sources" &&
                Array.isArray(payload.sources)
              ) {
                collectedSources = payload.sources;
                updateAssistantMessage({ sources: collectedSources });
              } else if (eventType === "error") {
                hadError = true;
                updateAssistantMessage({
                  content:
                    typeof payload.message === "string"
                      ? payload.message
                      : "Something went wrong.",
                  error: true,
                });
              }
            } catch {
              // Ignore malformed SSE chunk
            }
          }
        }

        if (!accumulatedText && !hadError) {
          updateAssistantMessage({
            content: "No response text was returned. Please try again.",
            error: true,
          });
          hadError = true;
        }

        const shouldSpeak =
          Boolean(accumulatedText) &&
          !hadError &&
          (fromVoice || settings.autoSpeak);

        if (shouldSpeak) {
          void audioPlayer.play(
            assistantMsgId,
            accumulatedText,
            settings.responseLanguage,
            settings.voice,
          );
        }
      } catch (err) {
        if (controller.signal.aborted) {
          if (!accumulatedText) {
            setConversations((prev) =>
              prev.map((c) =>
                c.id === convId
                  ? {
                      ...c,
                      messages: c.messages.filter(
                        (m) => m.id !== assistantMsgId,
                      ),
                    }
                  : c,
              ),
            );
          }
        } else {
          const msg =
            err instanceof Error
              ? err.message
              : "Failed to connect to Dawit AI.";
          setConversations((prev) =>
            prev.map((c) =>
              c.id === convId
                ? {
                    ...c,
                    messages: c.messages.map((m) =>
                      m.id === assistantMsgId
                        ? { ...m, content: msg, error: true }
                        : m,
                    ),
                  }
                : c,
            ),
          );
        }
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
        }
        setIsGenerating(false);
        setStreamingMsgId(null);
        setStreamingStatus("idle");
      }
    },
    [
      audioPlayer,
      settings.autoSpeak,
      settings.customInstructions,
      settings.mode,
      settings.model,
      settings.responseLanguage,
      settings.thinkingLevel,
      settings.voice,
    ],
  );

  const sendMessage = useCallback(
    async (
      overrideText?: string,
      overrideWebSearch?: boolean,
      fromVoice = false,
    ) => {
      if (isGenerating && !fromVoice) return;
      const text = (overrideText ?? input).trim();
      const attachmentsToSend = overrideText ? [] : pendingAttachments;
      if (!text && attachmentsToSend.length === 0) return;

      if (!fromVoice) {
        audioPlayer.unlockAudio();
      }

      const useSearch =
        typeof overrideWebSearch === "boolean" ? overrideWebSearch : webSearch;

      const displayAttachments: MessageAttachment[] = attachmentsToSend.map(
        (a) => ({
          id: a.id,
          name: a.name,
          kind: a.kind,
          mimeType: a.mimeType,
          size: a.size,
          previewUrl: a.previewUrl,
        }),
      );

      const userMessage: ChatMessage = {
        id: crypto.randomUUID(),
        role: "user",
        content: text,
        createdAt: Date.now(),
        attachments:
          displayAttachments.length > 0 ? displayAttachments : undefined,
        webSearchUsed: useSearch,
      };

      let targetConvId = activeConversationId;
      let priorMessages: ChatMessage[] = [];

      if (!targetConvId || !conversations.some((c) => c.id === targetConvId)) {
        targetConvId = crypto.randomUUID();
        const newConv: Conversation = {
          id: targetConvId,
          title: deriveConversationTitle(text, attachmentsToSend[0]?.name),
          createdAt: Date.now(),
          updatedAt: Date.now(),
          messages: [userMessage],
        };
        setConversations((prev) => [newConv, ...prev]);
        setActiveConversationId(targetConvId);
      } else {
        const existing = conversations.find((c) => c.id === targetConvId);
        priorMessages = existing ? existing.messages : [];
        setConversations((prev) =>
          prev
            .map((c) =>
              c.id === targetConvId
                ? {
                    ...c,
                    updatedAt: Date.now(),
                    messages: [...c.messages, userMessage],
                  }
                : c,
            )
            .sort((a, b) => b.updatedAt - a.updatedAt),
        );
      }

      setActiveView("chat");
      if (!overrideText) {
        setInput("");
        setPendingAttachments([]);
      }

      await streamAssistantReply(
        targetConvId,
        text,
        attachmentsToSend,
        priorMessages,
        useSearch,
        fromVoice,
      );
    },
    [
      activeConversationId,
      audioPlayer,
      conversations,
      input,
      isGenerating,
      pendingAttachments,
      streamAssistantReply,
      webSearch,
    ],
  );

  const handleRegenerate = useCallback(async () => {
    if (!activeConversation || isGenerating) return;
    const msgs = activeConversation.messages;
    if (msgs.length < 2) return;

    const lastIdx = msgs.length - 1;
    if (msgs[lastIdx].role !== "assistant") return;
    const prevUser = msgs[lastIdx - 1];
    if (prevUser.role !== "user") return;

    audioPlayer.unlockAudio();
    const historyBeforeUser = msgs.slice(0, lastIdx - 1);
    setConversations((prev) =>
      prev.map((c) =>
        c.id === activeConversation.id
          ? { ...c, messages: c.messages.slice(0, lastIdx) }
          : c,
      ),
    );

    await streamAssistantReply(
      activeConversation.id,
      prevUser.content,
      [],
      historyBeforeUser,
      Boolean(prevUser.webSearchUsed || webSearch),
      false,
    );
  }, [
    activeConversation,
    audioPlayer,
    isGenerating,
    streamAssistantReply,
    webSearch,
  ]);

  const handleSpeakMessage = useCallback(
    (msg: ChatMessage) => {
      audioPlayer.unlockAudio();
      void audioPlayer.play(
        msg.id,
        msg.content,
        settings.responseLanguage,
        settings.voice,
        {
          forcePlay:
            audioPlayer.playingId !== msg.id &&
            audioPlayer.loadingId !== msg.id,
        },
      );
    },
    [audioPlayer, settings.responseLanguage, settings.voice],
  );

  const handlePreviewVoice = useCallback(
    (voice: VoiceName) => {
      audioPlayer.unlockAudio();
      if (
        audioPlayer.playingId === "__voice_preview__" ||
        audioPlayer.loadingId === "__voice_preview__"
      ) {
        audioPlayer.stop();
        return;
      }
      void audioPlayer.play(
        "__voice_preview__",
        t.testVoicePhrase,
        settings.uiLanguage === "am" ? "am" : "en",
        voice,
        { forcePlay: true },
      );
    },
    [audioPlayer, settings.uiLanguage, t.testVoicePhrase],
  );

  const handleImportBackup = useCallback((rawText: string): boolean => {
    const parsed = parseImportedBackup(rawText);
    if (!parsed) return false;
    setConversations((prev) => {
      const byId = new Map<string, Conversation>();
      for (const c of prev) byId.set(c.id, c);
      for (const c of parsed.conversations) byId.set(c.id, c);
      return Array.from(byId.values()).sort(
        (a, b) => b.updatedAt - a.updatedAt,
      );
    });
    if (parsed.settings) {
      setSettings((prev) => ({ ...prev, ...parsed.settings }));
    }
    return true;
  }, []);

  const handleClearAllChats = useCallback(() => {
    if (liveVoice.active) liveVoice.endSession();
    handleInterruptAssistant();
    setConversations([]);
    activeConvIdRef.current = null;
    setActiveConversationId(null);
  }, [handleInterruptAssistant, liveVoice]);

  const isSpeakingInChat =
    !liveVoice.active &&
    (audioPlayer.playingId !== null || audioPlayer.loadingId !== null) &&
    audioPlayer.playingId !== "__voice_preview__" &&
    audioPlayer.loadingId !== "__voice_preview__";

  const headerTitle =
    activeView === "settings"
      ? t.settingsTitle
      : activeConversation?.title || t.appName;

  const lastAssistantId = useMemo(() => {
    const msgs = activeConversation?.messages ?? [];
    for (let i = msgs.length - 1; i >= 0; i -= 1) {
      if (msgs[i].role === "assistant") return msgs[i].id;
    }
    return null;
  }, [activeConversation?.messages]);

  return (
    <div className="h-[100dvh] w-full flex overflow-hidden nebula-canvas text-slate-100">
      <Sidebar
        conversations={conversations}
        activeConversationId={activeConversationId}
        activeView={activeView}
        uiLanguage={settings.uiLanguage}
        userName={settings.userName}
        userBio={settings.userBio}
        t={t}
        mobileOpen={mobileMenuOpen}
        desktopOpen={desktopSidebarOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onNewChat={handleNewChat}
        onSelectConversation={handleSelectConversation}
        onDeleteConversation={handleDeleteConversation}
        onRenameConversation={handleRenameConversation}
        onOpenSettings={() => setActiveView("settings")}
        onChangeLanguage={(lang) =>
          handleUpdateSettings({ uiLanguage: lang })
        }
      />

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col h-full relative">
        {/* Sleek Glass Top Bar */}
        <header className="h-14 lg:h-16 shrink-0 px-3 sm:px-5 flex items-center justify-between gap-3 border-b border-blue-200/[0.1] bg-[#040712]/65 backdrop-blur-xl z-20">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="lg:hidden min-w-[42px] min-h-[42px] flex items-center justify-center rounded-xl text-slate-200 hover:text-white hover:bg-white/[0.07] transition-colors shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => setDesktopSidebarOpen((v) => !v)}
              aria-label="Toggle sidebar"
              className="hidden lg:flex min-w-[38px] min-h-[38px] items-center justify-center rounded-xl text-slate-300 hover:text-white hover:bg-white/[0.07] transition-colors shrink-0"
            >
              <PanelLeft className="w-[18px] h-[18px]" />
            </button>

            <h1 className="font-display font-semibold text-[15px] text-slate-100 truncate">
              {headerTitle}
            </h1>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <VolumePopover
              volume={settings.voiceVolume}
              muted={settings.voiceMuted}
              onChangeVolume={handleChangeVolume}
              onToggleMute={handleToggleMute}
              t={t}
            />

            <button
              type="button"
              onClick={handleNewChat}
              aria-label={t.newChat}
              title={t.newChat}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-300 hover:text-white hover:bg-white/[0.07] transition-colors"
            >
              <MessageSquarePlus className="w-[18px] h-[18px]" />
            </button>

            <button
              type="button"
              onClick={() =>
                setActiveView((v) => (v === "settings" ? "chat" : "settings"))
              }
              aria-label={t.settings}
              title={t.settings}
              className={`min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl transition-colors ${
                activeView === "settings"
                  ? "text-white bg-gradient-to-r from-blue-600/30 to-violet-600/30 border border-blue-400/35"
                  : "text-slate-300 hover:text-white hover:bg-white/[0.07]"
              }`}
            >
              <Settings className="w-[18px] h-[18px]" />
            </button>
          </div>
        </header>

        {/* Inline Notice Banner */}
        {notice && (
          <div className="absolute top-16 left-1/2 -translate-x-1/2 z-40 max-w-[92vw] sm:max-w-md px-4 py-2.5 rounded-2xl glass-panel flex items-center gap-3 text-xs text-slate-100">
            <span className="leading-snug">{notice}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label="Dismiss"
              className="text-slate-400 hover:text-white shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Active View */}
        {activeView === "settings" ? (
          <SettingsView
            settings={settings}
            onUpdateSettings={handleUpdateSettings}
            t={t}
            conversationCount={conversations.length}
            messageCount={totalMessageCount}
            onBack={() => setActiveView("chat")}
            onExportBackup={() => exportConversationsJson(conversations, settings)}
            onImportBackup={handleImportBackup}
            onClearAllChats={handleClearAllChats}
            isPreviewingVoice={audioPlayer.playingId === "__voice_preview__"}
            isLoadingVoicePreview={
              audioPlayer.loadingId === "__voice_preview__"
            }
            onPreviewVoice={handlePreviewVoice}
          />
        ) : (
          <main className="flex-1 min-h-0 flex flex-col">
            {!activeConversation || activeConversation.messages.length === 0 ? (
              /* Premium Welcome Stage with Animated 3D AI Orb */
              <div className="flex-1 overflow-y-auto flex flex-col justify-center px-4 sm:px-6 py-6 sm:py-8">
                <div className="max-w-[780px] w-full mx-auto text-center space-y-5 sm:space-y-6">
                  {/* Center Animated 3D AI Orb */}
                  <div className="flex justify-center">
                    <button
                      type="button"
                      onClick={handleStartVoiceChat}
                      aria-label={t.talkWithDawit}
                      className="rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 transition-transform hover:scale-[1.03] active:scale-[0.98]"
                    >
                      <DawitOrb
                        size="hero"
                        state={
                          audioPlayer.playingId
                            ? "speaking"
                            : isGenerating
                              ? "thinking"
                              : "idle"
                        }
                      />
                    </button>
                  </div>

                  {/* Greeting Copy */}
                  <div className="space-y-2.5">
                    {settings.mode === "engineer" && (
                      <div className="flex justify-center">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-medium bg-cyan-500/12 border border-cyan-400/35 text-cyan-200">
                          <Code2 className="w-3.5 h-3.5" />
                          <span>{t.modeEngineer}</span>
                        </span>
                      </div>
                    )}
                    <h2 className="font-display text-3xl sm:text-5xl font-semibold tracking-tight text-balance bg-gradient-to-r from-white via-blue-100 to-violet-200 bg-clip-text text-transparent leading-tight">
                      {t.welcomeTitle}
                    </h2>
                    <p className="text-sm sm:text-[15.5px] text-slate-300/85 max-w-[54ch] mx-auto leading-relaxed">
                      {settings.mode === "engineer"
                        ? t.engineerWelcomeSubtitle
                        : t.welcomeSubtitle}
                    </p>
                  </div>

                  {/* Large Animated Voice Assistant Button */}
                  <div className="flex justify-center pt-1">
                    <button
                      type="button"
                      onClick={handleStartVoiceChat}
                      className="relative group btn-dawit-glow min-h-[56px] px-7 py-3.5 rounded-full text-white font-display font-semibold text-[15px] inline-flex items-center gap-3"
                    >
                      <span
                        aria-hidden="true"
                        className="absolute inset-0 rounded-full border border-blue-300/50 animate-voice-ping pointer-events-none"
                      />
                      <span className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center shrink-0">
                        <AudioLines className="w-4 h-4 text-white" />
                      </span>
                      <span>{t.talkWithDawit}</span>
                      <span className="flex items-center gap-0.5 h-4 shrink-0" aria-hidden="true">
                        {[0, 0.16, 0.32].map((delay, i) => (
                          <span
                            key={i}
                            style={{ animationDelay: `${delay}s` }}
                            className="w-0.5 h-full rounded-full bg-white/85 animate-wave-bar"
                          />
                        ))}
                      </span>
                    </button>
                  </div>

                  {/* 2x2 Glassmorphism Prompt Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left pt-2">
                    {(settings.mode === "engineer"
                      ? t.engineerPrompts
                      : t.prompts
                    ).map((item, idx) => {
                      const iconSet =
                        settings.mode === "engineer"
                          ? ENGINEER_ICONS
                          : PROMPT_ICONS;
                      const Icon = iconSet[idx % iconSet.length];
                      const isPurple = idx % 2 === 1;
                      const isEng = settings.mode === "engineer";
                      return (
                        <button
                          key={item.title}
                          type="button"
                          onClick={() => {
                            if (item.webSearch) setWebSearch(true);
                            void sendMessage(item.prompt, item.webSearch);
                          }}
                          className="glass-card-interactive group p-4 rounded-2xl flex items-start gap-3.5 min-h-[82px]"
                        >
                          <div
                            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                              isEng && !isPurple
                                ? "bg-cyan-500/15 border-cyan-400/30 text-cyan-300"
                                : isPurple
                                  ? "bg-violet-500/15 border-violet-400/30 text-violet-300"
                                  : "bg-blue-500/15 border-blue-400/30 text-blue-300"
                            }`}
                          >
                            <Icon className="w-[18px] h-[18px]" />
                          </div>
                          <div className="min-w-0 space-y-1">
                            <div className="text-sm font-semibold text-slate-100 group-hover:text-white leading-snug">
                              {item.title}
                            </div>
                            <div className="text-xs text-slate-400 leading-relaxed">
                              {item.subtitle}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : (
              /* Scrollable Message Thread */
              <div
                ref={scrollContainerRef}
                onScroll={handleScroll}
                className="flex-1 overflow-y-auto px-3 sm:px-6 py-6"
              >
                <div className="max-w-[820px] mx-auto space-y-6 pb-6">
                  {activeConversation.messages.map((msg) => (
                    <ChatMessageItem
                      key={msg.id}
                      message={msg}
                      t={t}
                      isStreaming={isGenerating && streamingMsgId === msg.id}
                      streamingStatus={
                        streamingMsgId === msg.id ? streamingStatus : "idle"
                      }
                      isLastAssistant={msg.id === lastAssistantId}
                      isSpeaking={audioPlayer.playingId === msg.id}
                      isLoadingSpeech={audioPlayer.loadingId === msg.id}
                      onSpeak={handleSpeakMessage}
                      onRegenerate={
                        msg.id === lastAssistantId
                          ? handleRegenerate
                          : undefined
                      }
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Instant Interrupt Bar while speaking in text chat */}
            {isSpeakingInChat && (
              <div className="shrink-0 max-w-[840px] w-full mx-auto px-3 sm:px-6 pb-1">
                <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-blue-600/20 to-violet-600/20 border border-blue-400/35 backdrop-blur-lg">
                  <div className="flex items-center gap-2 text-xs font-medium text-blue-100 min-w-0">
                    {audioPlayer.loadingId ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-violet-300 shrink-0" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5 text-blue-300 shrink-0" />
                    )}
                    <span className="truncate">
                      {audioPlayer.loadingId
                        ? t.thinking
                        : settings.voiceMuted
                          ? t.voiceMutedLabel
                          : t.voiceSpeaking}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => audioPlayer.stop()}
                    className="btn-dawit-glow min-h-[34px] px-3.5 rounded-xl text-white text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Hand className="w-3.5 h-3.5" />
                    <span>{t.interrupt}</span>
                  </button>
                </div>
              </div>
            )}

            {/* Docked Glass Composer */}
            <div className="shrink-0 bg-gradient-to-t from-[#040712] via-[#040712]/90 to-transparent pt-2">
              <Composer
                value={input}
                onChange={setInput}
                onSend={() => void sendMessage()}
                onStopGenerating={handleInterruptAssistant}
                isGenerating={isGenerating}
                attachments={pendingAttachments}
                onFilesSelected={handleFilesSelected}
                onRemoveAttachment={(id) =>
                  setPendingAttachments((prev) =>
                    prev.filter((a) => a.id !== id),
                  )
                }
                webSearch={webSearch}
                onToggleWebSearch={() => setWebSearch((v) => !v)}
                engineerMode={settings.mode === "engineer"}
                onToggleEngineerMode={() =>
                  handleUpdateSettings({
                    mode:
                      settings.mode === "engineer" ? "assistant" : "engineer",
                  })
                }
                voiceMuted={settings.voiceMuted}
                onToggleMute={handleToggleMute}
                voiceStatus={voiceRecorder.status}
                voiceDurationSec={voiceRecorder.durationSec}
                onStartVoice={() => {
                  audioPlayer.stop();
                  void voiceRecorder.start();
                }}
                onStopVoice={voiceRecorder.stop}
                onCancelVoice={voiceRecorder.cancel}
                onStartVoiceChat={handleStartVoiceChat}
                t={t}
                isDragging={isDragging}
                onDragStateChange={setIsDragging}
              />
            </div>
          </main>
        )}
      </div>

      {/* Full-Screen Real-Time Live Voice Conversation Screen with 3D AI Orb */}
      <VoiceConversationOverlay
        open={liveVoice.active}
        phase={liveVoice.phase}
        audioLevel={liveVoice.audioLevel}
        volume={settings.voiceVolume}
        muted={settings.voiceMuted}
        turns={liveVoice.turns}
        t={t}
        onChangeVolume={handleChangeVolume}
        onToggleMute={handleToggleMute}
        onInterrupt={liveVoice.interrupt}
        onEnd={liveVoice.endSession}
      />
    </div>
  );
}
