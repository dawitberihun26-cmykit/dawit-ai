export type UILanguage = "en" | "am";
export type ResponseLanguage = "auto" | "en" | "am";
export type AssistantModel = "gemini-helium" | "gemini-3.5-flash-lite";
export type VoiceName = "Kore" | "Zephyr" | "Puck" | "Charon" | "Fenrir";
export type ThinkingLevel = "minimal" | "low" | "medium" | "high";
export type AssistantMode = "assistant" | "engineer";

export interface SourceCitation {
  url: string;
  title?: string;
}

export interface MessageAttachment {
  id: string;
  name: string;
  kind: "image" | "pdf" | "text";
  mimeType: string;
  size: number;
  previewUrl?: string;
}

export interface PendingAttachment extends MessageAttachment {
  data?: string;
  textContent?: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: number;
  attachments?: MessageAttachment[];
  sources?: SourceCitation[];
  error?: boolean;
  webSearchUsed?: boolean;
  model?: AssistantModel;
}

export interface Conversation {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: ChatMessage[];
}

export interface AssistantSettings {
  uiLanguage: UILanguage;
  responseLanguage: ResponseLanguage;
  model: AssistantModel;
  thinkingLevel: ThinkingLevel;
  mode: AssistantMode;
  webSearchDefault: boolean;
  voice: VoiceName;
  autoSpeak: boolean;
  voiceVolume: number;
  voiceMuted: boolean;
  voiceDefaultsV2?: boolean;
  customInstructions: string;
  userName: string;
  userBio: string;
}

export type ActiveView = "chat" | "settings";

export const DEFAULT_SETTINGS: AssistantSettings = {
  uiLanguage: "en",
  responseLanguage: "auto",
  model: "gemini-helium",
  thinkingLevel: "medium",
  mode: "assistant",
  webSearchDefault: false,
  voice: "Puck",
  autoSpeak: true,
  voiceVolume: 0.9,
  voiceMuted: false,
  voiceDefaultsV2: true,
  customInstructions: "",
  userName: "Dawit",
  userBio: "",
};

export const ASSISTANT_EMBLEM_SRC =
  "/src/assets/images/assistant_emblem_1797781035007.jpg";
