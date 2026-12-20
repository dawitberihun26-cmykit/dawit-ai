import {
  DEFAULT_SETTINGS,
  type AssistantSettings,
  type Conversation,
} from "../types";

const CONVERSATIONS_KEY = "my_ai_assistant_conversations_v1";
const SETTINGS_KEY = "my_ai_assistant_settings_v1";

export function loadConversations(): Conversation[] {
  try {
    const raw = localStorage.getItem(CONVERSATIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (c): c is Conversation =>
          c &&
          typeof c.id === "string" &&
          typeof c.title === "string" &&
          Array.isArray(c.messages),
      )
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  } catch {
    return [];
  }
}

export function saveConversations(conversations: Conversation[]): void {
  try {
    // Strip large inline previewUrl data URLs before persisting to localStorage
    const sanitized = conversations.slice(0, 120).map((conv) => ({
      ...conv,
      messages: conv.messages.map((m) => ({
        ...m,
        attachments: m.attachments?.map((a) => ({
          id: a.id,
          name: a.name,
          kind: a.kind,
          mimeType: a.mimeType,
          size: a.size,
        })),
      })),
    }));
    localStorage.setItem(CONVERSATIONS_KEY, JSON.stringify(sanitized));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadSettings(): AssistantSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return { ...DEFAULT_SETTINGS };

    const merged: AssistantSettings = {
      ...DEFAULT_SETTINGS,
      ...parsed,
    };

    // Upgrade previous defaults once to friendly male voice + auto-speak on
    if (!parsed.voiceDefaultsV2) {
      merged.voice = "Puck";
      merged.autoSpeak = true;
      merged.voiceVolume =
        typeof parsed.voiceVolume === "number" ? parsed.voiceVolume : 0.9;
      merged.voiceMuted =
        typeof parsed.voiceMuted === "boolean" ? parsed.voiceMuted : false;
      merged.voiceDefaultsV2 = true;
    }

    const vol = Number(merged.voiceVolume);
    merged.voiceVolume = Number.isFinite(vol)
      ? Math.min(1, Math.max(0, vol))
      : 0.9;
    merged.voiceMuted = Boolean(merged.voiceMuted);
    merged.userName =
      typeof merged.userName === "string" ? merged.userName : "Dawit";
    merged.userBio = typeof merged.userBio === "string" ? merged.userBio : "";
    merged.mode = merged.mode === "engineer" ? "engineer" : "assistant";

    return merged;
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: AssistantSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function deriveConversationTitle(
  prompt: string,
  firstAttachmentName?: string,
): string {
  const clean = prompt.replace(/\s+/g, " ").trim();
  if (clean) {
    return clean.length > 48 ? `${clean.slice(0, 48).trim()}...` : clean;
  }
  if (firstAttachmentName) {
    return firstAttachmentName.length > 40
      ? `${firstAttachmentName.slice(0, 40)}...`
      : firstAttachmentName;
  }
  return "New chat";
}

export interface ConversationGroup {
  key: "today" | "yesterday" | "previous7Days" | "older";
  items: Conversation[];
}

export function groupConversationsByDate(
  conversations: Conversation[],
): ConversationGroup[] {
  const now = new Date();
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  ).getTime();
  const startOfYesterday = startOfToday - 24 * 60 * 60 * 1000;
  const startOf7DaysAgo = startOfToday - 7 * 24 * 60 * 60 * 1000;

  const groups: Record<ConversationGroup["key"], Conversation[]> = {
    today: [],
    yesterday: [],
    previous7Days: [],
    older: [],
  };

  for (const conv of conversations) {
    const ts = conv.updatedAt || conv.createdAt || 0;
    if (ts >= startOfToday) {
      groups.today.push(conv);
    } else if (ts >= startOfYesterday) {
      groups.yesterday.push(conv);
    } else if (ts >= startOf7DaysAgo) {
      groups.previous7Days.push(conv);
    } else {
      groups.older.push(conv);
    }
  }

  return (["today", "yesterday", "previous7Days", "older"] as const)
    .filter((key) => groups[key].length > 0)
    .map((key) => ({ key, items: groups[key] }));
}

export function exportConversationsJson(
  conversations: Conversation[],
  settings: AssistantSettings,
): void {
  const payload = {
    app: "DAWIT AI",
    exportedAt: new Date().toISOString(),
    settings,
    conversations,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `dawit-ai-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function parseImportedBackup(rawText: string): {
  conversations: Conversation[];
  settings?: Partial<AssistantSettings>;
} | null {
  try {
    const parsed = JSON.parse(rawText);
    const list = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed?.conversations)
        ? parsed.conversations
        : null;
    if (!list) return null;

    const valid: Conversation[] = list
      .filter(
        (c: unknown): c is Conversation =>
          Boolean(c) &&
          typeof (c as Conversation).id === "string" &&
          typeof (c as Conversation).title === "string" &&
          Array.isArray((c as Conversation).messages),
      )
      .map((c: Conversation) => ({
        id: c.id,
        title: c.title.slice(0, 120),
        createdAt: Number(c.createdAt) || Date.now(),
        updatedAt: Number(c.updatedAt) || Date.now(),
        messages: c.messages.filter(
          (m) =>
            m &&
            (m.role === "user" || m.role === "assistant") &&
            typeof m.content === "string",
        ),
      }));

    return {
      conversations: valid,
      settings:
        parsed && typeof parsed.settings === "object" ? parsed.settings : undefined,
    };
  } catch {
    return null;
  }
}
