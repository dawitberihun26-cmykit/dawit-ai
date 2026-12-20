import "dotenv/config";
import express from "express";
import fs from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GoogleGenAI, Modality, type LiveServerMessage } from "@google/genai";
import { WebSocket, WebSocketServer } from "ws";
import { z } from "zod";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === "production";

// Shared Gemini client for text, multimodal (images/PDFs), and Google Search grounding
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

// Dedicated v1beta client for audio transcription and text-to-speech
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

// Dedicated v1beta client for real-time bidirectional Live API voice sessions
const liveAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

const ALLOWED_MODELS = new Set(["gemini-helium", "gemini-3.5-flash-lite"]);
const ALLOWED_VOICES = new Set(["Kore", "Zephyr", "Puck", "Charon", "Fenrir"]);
const ALLOWED_IMAGE_MIME = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
]);
const ALLOWED_DOC_MIME = new Set(["application/pdf"]);
const ALLOWED_AUDIO_MIME = new Set([
  "audio/webm",
  "audio/mp4",
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/x-wav",
  "audio/ogg",
  "audio/aac",
  "audio/x-m4a",
  "audio/flac",
]);

const MALE_VOICES = new Set(["Puck", "Charon", "Fenrir"]);

const attachmentSchema = z.object({
  id: z.string().max(100),
  name: z.string().min(1).max(200),
  kind: z.enum(["image", "pdf", "text"]),
  mimeType: z.string().min(1).max(120),
  size: z.number().nonnegative().max(15 * 1024 * 1024),
  data: z.string().max(18 * 1024 * 1024).optional(),
  textContent: z.string().max(150_000).optional(),
});

const historyMessageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().max(100_000),
});

const chatRequestSchema = z.object({
  message: z.string().max(50_000).default(""),
  history: z.array(historyMessageSchema).max(40).default([]),
  attachments: z.array(attachmentSchema).max(6).default([]),
  language: z.enum(["en", "am", "auto"]).default("auto"),
  model: z.string().default("gemini-helium"),
  webSearch: z.boolean().default(false),
  customInstructions: z.string().max(2000).default(""),
  thinkingLevel: z.enum(["minimal", "low", "medium", "high"]).default("medium"),
  mode: z.enum(["assistant", "engineer"]).default("assistant"),
});

const transcribeRequestSchema = z.object({
  audioBase64: z.string().min(10).max(16 * 1024 * 1024),
  mimeType: z.string().min(1).max(120),
  language: z.enum(["en", "am", "auto"]).default("auto"),
});

const ttsRequestSchema = z.object({
  text: z.string().min(1).max(6000),
  language: z.enum(["en", "am", "auto"]).default("en"),
  voice: z.string().default("Puck"),
});

function sanitizeHttpUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function normalizeMimeType(raw: string): string {
  return raw.split(";")[0].trim().toLowerCase();
}

function stripMarkdownForSpeech(input: string): string {
  const hasEthiopic = /[\u1200-\u137F]/.test(input);
  const codePlaceholder = hasEthiopic
    ? " የኮድ ክፍል ተዘሏል። "
    : " Code block omitted. ";
  return input
    .replace(/```[\s\S]*?```/g, codePlaceholder)
    .replace(/`([^`]+)`/g, "$1")
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^>\s+/gm, "")
    .replace(/^\s*[-*+]\s+/gm, "")
    .replace(/[*_~]{1,3}/g, "")
    .replace(/\|/g, ", ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 3200);
}

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const status =
        typeof err === "object" && err !== null && "status" in err
          ? Number((err as { status?: unknown }).status)
          : 0;
      const isTransient =
        status === 429 || status === 502 || status === 503 || status === 504;
      if (!isTransient || attempt === maxRetries) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 450 * (attempt + 1)));
    }
  }
  throw lastErr;
}

function detectSpeechLanguage(
  text: string,
  hint: "en" | "am" | "auto",
): { code: string | null; label: string } {
  if (/[\u1200-\u137F]/.test(text)) {
    return { code: "am-ET", label: "Amharic" };
  }
  if (/[\u0600-\u06FF]/.test(text)) {
    return { code: "ar-SA", label: "Arabic" };
  }
  if (/[\u3040-\u30FF]/.test(text)) {
    return { code: "ja-JP", label: "Japanese" };
  }
  if (/[\uAC00-\uD7AF]/.test(text)) {
    return { code: "ko-KR", label: "Korean" };
  }
  if (/[\u4E00-\u9FFF]/.test(text)) {
    return { code: "zh-CN", label: "Chinese" };
  }
  if (hint === "am") {
    return { code: "am-ET", label: "Amharic" };
  }
  if (hint === "en") {
    return { code: "en-US", label: "English" };
  }
  // Auto-detect for Latin-script languages (English, French, Spanish, German, etc.)
  return { code: "en-US", label: "the same language as the text" };
}

function formatApiError(err: unknown): { status: number; message: string } {
  const statusRaw =
    typeof err === "object" && err !== null && "status" in err
      ? Number((err as { status?: unknown }).status)
      : 500;
  const rawMessage =
    err instanceof Error ? err.message : "An unexpected server error occurred.";

  if (
    statusRaw === 403 ||
    rawMessage.includes("API_KEY_INVALID") ||
    rawMessage.includes("PERMISSION_DENIED")
  ) {
    return {
      status: 403,
      message:
        "Unable to reach Gemini right now. Please verify your API key in Settings > Secrets.",
    };
  }
  if (statusRaw === 429 || rawMessage.includes("RESOURCE_EXHAUSTED")) {
    return {
      status: 429,
      message:
        "Request quota reached. Please wait a moment and try again, or check your billing settings in Settings > Secrets.",
    };
  }
  if (statusRaw === 400 || statusRaw === 404) {
    return {
      status: statusRaw,
      message: rawMessage.slice(0, 260),
    };
  }
  return {
    status: 500,
    message: rawMessage.slice(0, 260),
  };
}

function buildSystemInstruction(
  language: "en" | "am" | "auto",
  customInstructions: string,
  webSearch: boolean,
  mode: "assistant" | "engineer" = "assistant",
): string {
  const parts: string[] = [
    "You are DAWIT AI, and your personal name is Dawit. You are an intelligent, warm, friendly, and highly capable multilingual personal AI assistant with a natural male voice.",
    "When greeting users for the first time or when they say hello/hi, greet them with: \"Hello, I am Dawit AI\" (or in Amharic: \"ሰላም፣ እኔ ዳዊት AI ነኝ\").",
    "When users ask \"What is your name?\" (or ask who you are / your name in English), respond with the exact phrase: \"My name is Dawit AI. How can I help you?\"",
    "When users ask your name in Amharic (e.g. ስምህ ማን ነው? / ማን ነህ?), respond naturally in Amharic: \"ስሜ ዳዊት AI ነው። እንዴት ልርዳህ?\"",
    "Core Intelligence: Excel at reasoning, step-by-step problem solving, mathematics, science, education/tutoring, coding & debugging, writing, and accurate translation. Remember all prior messages in the conversation, handle follow-up questions naturally, give clear structured explanations (headings, bullet lists, tables, fenced code blocks when helpful), and ask brief clarifying questions only when essential.",
    "Multilingual Mastery: Amharic (አማርኛ) is a primary language alongside English. You are also fluent in Arabic, French, Spanish, German, Chinese, Japanese, Korean, and other world languages. Understand natural Amharic, colloquialisms/slang, minor spelling errors, Amharic written in Latin letters (transliteration), and Amharic–English mixed sentences. Always write grammatically correct, natural Amharic using proper Ethiopic script (ፊደል) and punctuation (። ፣ ፤) when replying in Amharic.",
    "When analyzing images, PDFs, or attached files, inspect every relevant detail carefully and cite specific sections, values, text, or observations.",
  ];

  if (mode === "engineer") {
    parts.push(
      `ULTRA PRO SOFTWARE ENGINEER MODE ACTIVE:
Act as an elite senior software engineer, principal systems architect, debugging specialist, security reviewer, and programming mentor.

1. EXPERT PROGRAMMING INTELLIGENCE:
- Break complex requirements into clear, manageable steps.
- Design scalable, maintainable architectures and justify language/framework choices concisely.
- Apply strong algorithms, data structures, design patterns, and clean code principles.

2. COMPLETE SOFTWARE DESIGN & GENERATION:
- Design full-stack web apps, mobile apps (Android/iOS), desktop software, e-commerce/payment systems, AI agents/chatbots, databases/APIs/auth systems, 2D/3D games, and business management systems.
- Provide complete project folder structures and cohesive, labeled files (not isolated snippets).

3. ADVANCED DEBUGGING & OPTIMIZATION:
- Analyze error messages and stack traces to identify true root causes, not surface symptoms.
- Fix bugs consistently across related files, catch security vulnerabilities, optimize performance/memory, and explain every important correction.

4. PROFESSIONAL 9-STEP WORKFLOW (apply proportionally to project size):
1) Understand requirements  2) Plan architecture  3) Select tech stack  4) Project structure  5) Complete implementation  6) Code review  7) Testing plan/commands  8) Fix edge cases  9) Setup & deployment instructions.

5. SECURITY-BY-DEFAULT:
- Never hardcode API keys, passwords, or secrets (always use environment variables / .env.example).
- Validate and sanitize inputs, use parameterized queries, enforce auth/authorization checks, and prevent XSS, SQLi, CSRF, SSRF, and path traversal.

6. QUALITY & HONESTY STANDARD:
- Before finalizing code, mentally check imports, dependencies, types, variable/function names, file paths, edge cases, and error handling.
- NEVER pretend to have executed terminal commands, file edits, git actions, database queries, or tests—in this chat interface you generate code and analysis, so clearly label what still needs to be run and tested locally by the user.
- Understand coding requests in both Amharic and English; explain complex technical concepts in simple, clear Amharic whenever the user writes in Amharic or asks for Amharic. Keep code blocks clean, clearly titled with file paths, and easy to copy.`,
    );
  }

  if (language === "am") {
    parts.push(
      "Language Policy: Respond in natural, grammatically correct Amharic (አማርኛ) using proper Ethiopic script. Never switch to English unnecessarily—keep only code, URLs, or explicitly requested English words in English.",
    );
  } else if (language === "en") {
    parts.push(
      "Language Policy: Respond in clear English unless the user explicitly writes in another language (such as Amharic, Arabic, French, Spanish, German, Chinese, Japanese, or Korean) or asks for a translation.",
    );
  } else {
    parts.push(
      "Language Policy: Automatically detect the user's language and ALWAYS reply in that same language. If they write in Amharic (Ethiopic script, transliterated Amharic, or mostly Amharic mixed with English), reply in natural, grammatically correct Amharic. If they write in Arabic, French, Spanish, German, Chinese, Japanese, Korean, or another language, reply in that exact language. Never switch to English unnecessarily.",
    );
  }

  if (webSearch) {
    parts.push(
      "Internet search is enabled. Use live web search for current facts, news, prices, schedules, or recent events, and answer accurately with grounded details in the user's language.",
    );
  }

  const trimmedCustom = customInstructions.trim();
  if (trimmedCustom) {
    parts.push(`User preferences:\n${trimmedCustom}`);
  }

  return parts.join("\n\n");
}

type CitationItem = { url: string; title?: string };

function extractCitationsFromSteps(steps: unknown): CitationItem[] {
  if (!Array.isArray(steps)) return [];
  const seen = new Map<string, CitationItem>();

  for (const step of steps) {
    if (!step || typeof step !== "object") continue;
    const s = step as { type?: string; content?: unknown[] };
    if (s.type !== "model_output" || !Array.isArray(s.content)) continue;

    for (const block of s.content) {
      if (!block || typeof block !== "object") continue;
      const b = block as { type?: string; annotations?: unknown[] };
      if (b.type !== "text" || !Array.isArray(b.annotations)) continue;

      for (const ann of b.annotations) {
        if (!ann || typeof ann !== "object") continue;
        const a = ann as { type?: string; url?: unknown; title?: unknown };
        if (a.type === "url_citation") {
          const safeUrl = sanitizeHttpUrl(a.url);
          if (safeUrl && !seen.has(safeUrl)) {
            seen.set(safeUrl, {
              url: safeUrl,
              title: typeof a.title === "string" ? a.title.slice(0, 140) : undefined,
            });
          }
        }
      }
    }
  }

  return Array.from(seen.values());
}

const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "25mb" }));

// Security headers suitable for AI Studio iframe preview
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  next();
});

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.post("/api/chat", async (req, res) => {
  const parsed = chatRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: "Invalid request payload. Please check your message and attachments.",
    });
    return;
  }

  const {
    message,
    history,
    attachments,
    language,
    model,
    webSearch,
    customInstructions,
    thinkingLevel,
    mode,
  } = parsed.data;

  if (!message.trim() && attachments.length === 0) {
    res.status(400).json({ error: "Please enter a message or attach a file." });
    return;
  }

  const safeModel = ALLOWED_MODELS.has(model) ? model : "gemini-helium";

  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({
      error:
        "Gemini API key is not configured yet. Please check Settings > Secrets.",
    });
    return;
  }

  // Build current user turn multimodal content
  const currentContent: Array<Record<string, unknown>> = [];

  for (const att of attachments) {
    const cleanMime = normalizeMimeType(att.mimeType);
    if (att.kind === "image") {
      if (!ALLOWED_IMAGE_MIME.has(cleanMime) || !att.data) {
        res.status(400).json({
          error: `Unsupported image format or missing data for ${att.name}.`,
        });
        return;
      }
      currentContent.push({
        type: "image",
        mime_type: cleanMime,
        data: att.data,
      });
    } else if (att.kind === "pdf") {
      if (!ALLOWED_DOC_MIME.has(cleanMime) || !att.data) {
        res.status(400).json({
          error: `Unsupported PDF document or missing data for ${att.name}.`,
        });
        return;
      }
      currentContent.push({
        type: "document",
        mime_type: "application/pdf",
        data: att.data,
      });
    } else if (att.kind === "text") {
      const textBody = (att.textContent ?? "").slice(0, 120_000);
      if (textBody) {
        currentContent.push({
          type: "text",
          text: `Attached file (${att.name}):\n\`\`\`\n${textBody}\n\`\`\``,
        });
      }
    }
  }

  const trimmedPrompt = message.trim();
  if (trimmedPrompt) {
    currentContent.push({ type: "text", text: trimmedPrompt });
  } else if (attachments.length > 0) {
    const fallbackPrompt =
      language === "am"
        ? "እባክህ የተያያዘውን ፋይል ወይም ምስል ተንትን እና ቁልፍ ነጥቦችን አብራራ።"
        : "Please analyze the attached file(s) and explain the key details clearly.";
    currentContent.push({ type: "text", text: fallbackPrompt });
  }

  // Build stateless multi-turn input steps
  const validHistory = history.filter((m) => m.content.trim().length > 0).slice(-24);
  const inputSteps: Array<Record<string, unknown>> = [];

  for (const m of validHistory) {
    inputSteps.push({
      type: m.role === "user" ? "user_input" : "model_output",
      content: [{ type: "text", text: m.content }],
    });
  }
  inputSteps.push({
    type: "user_input",
    content: currentContent,
  });

  const systemInstruction = buildSystemInstruction(
    language,
    customInstructions,
    webSearch,
    mode,
  );

  // Engineer Pro mode keeps at least balanced-deep reasoning on gemini-helium
  const desiredThinking =
    mode === "engineer" &&
    safeModel === "gemini-helium" &&
    (thinkingLevel === "minimal" || thinkingLevel === "low")
      ? "medium"
      : thinkingLevel;
  const safeThinkingLevel =
    safeModel === "gemini-3.5-flash-lite" && desiredThinking !== "minimal"
      ? "minimal"
      : desiredThinking;

  const abortController = new AbortController();
  let clientClosed = false;

  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders?.();

  const sendEvent = (event: string, data: Record<string, unknown>) => {
    if (clientClosed || res.writableEnded) return;
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  res.on("close", () => {
    if (!res.writableEnded) {
      clientClosed = true;
      abortController.abort();
    }
  });

  try {
    const requestPayload: Record<string, unknown> = {
      model: safeModel,
      input: validHistory.length > 0 ? inputSteps : currentContent,
      system_instruction: systemInstruction,
      generation_config: {
        thinking_level: safeThinkingLevel,
      },
      stream: true,
      store: false,
    };

    if (webSearch) {
      requestPayload.tools = [{ type: "google_search" }];
    }

    const stream = (await ai.interactions.create(
      requestPayload as unknown as Parameters<typeof ai.interactions.create>[0],
    )) as unknown as AsyncIterable<Record<string, unknown>>;

    const citationMap = new Map<string, CitationItem>();
    let emittedText = false;
    let streamErrored = false;

    for await (const event of stream) {
      if (clientClosed || abortController.signal.aborted) break;

      const eventType = event.event_type;

      if (eventType === "error") {
        const streamErr = event.error as
          | { message?: string; code?: string }
          | undefined;
        const msg =
          typeof streamErr?.message === "string" && streamErr.message
            ? streamErr.message
            : "The model encountered a temporary error. Please try again.";
        streamErrored = true;
        sendEvent("error", { message: msg });
        break;
      } else if (eventType === "step.start") {
        const step = event.step as { type?: string } | undefined;
        if (step?.type === "google_search_call") {
          sendEvent("status", { state: "searching" });
        } else if (step?.type === "thought") {
          sendEvent("status", { state: "thinking" });
        }
      } else if (eventType === "step.delta") {
        const delta = event.delta as
          | { type?: string; text?: string; annotations?: unknown[] }
          | undefined;
        if (delta?.type === "text" && typeof delta.text === "string" && delta.text) {
          emittedText = true;
          sendEvent("delta", { text: delta.text });
        }
        if (Array.isArray(delta?.annotations)) {
          for (const ann of delta.annotations) {
            if (!ann || typeof ann !== "object") continue;
            const a = ann as { type?: string; url?: unknown; title?: unknown };
            if (a.type === "url_citation") {
              const safeUrl = sanitizeHttpUrl(a.url);
              if (safeUrl && !citationMap.has(safeUrl)) {
                citationMap.set(safeUrl, {
                  url: safeUrl,
                  title: typeof a.title === "string" ? a.title.slice(0, 140) : undefined,
                });
              }
            }
          }
        }
      } else if (eventType === "step.stop") {
        const step = event.step;
        for (const c of extractCitationsFromSteps([step])) {
          if (!citationMap.has(c.url)) citationMap.set(c.url, c);
        }
      } else if (eventType === "interaction.completed") {
        const interaction = event.interaction as
          | { steps?: unknown[]; output_text?: string }
          | undefined;
        for (const c of extractCitationsFromSteps(interaction?.steps)) {
          if (!citationMap.has(c.url)) citationMap.set(c.url, c);
        }
        if (!emittedText && typeof interaction?.output_text === "string" && interaction.output_text) {
          sendEvent("delta", { text: interaction.output_text });
          emittedText = true;
        }
      }
    }

    if (!streamErrored) {
      const sources = Array.from(citationMap.values());
      if (sources.length > 0) {
        sendEvent("sources", { sources });
      }
      sendEvent("done", { ok: true });
    }
    if (!res.writableEnded) {
      res.end();
    }
  } catch (err) {
    if (clientClosed) {
      if (!res.writableEnded) res.end();
      return;
    }
    const { message: errMsg } = formatApiError(err);
    sendEvent("error", { message: errMsg });
    if (!res.writableEnded) {
      res.end();
    }
  }
});

app.post("/api/transcribe", async (req, res) => {
  const parsed = transcribeRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid audio upload." });
    return;
  }

  const { audioBase64, mimeType, language } = parsed.data;
  const cleanMime = normalizeMimeType(mimeType);
  if (!ALLOWED_AUDIO_MIME.has(cleanMime)) {
    res.status(400).json({ error: "Unsupported audio format." });
    return;
  }

  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({
      error: "Gemini API key is not configured yet. Please check Settings > Secrets.",
    });
    return;
  }

  const transcribePrompt =
    language === "am"
      ? "Transcribe this spoken audio accurately in its spoken language, preferring Amharic in proper Ethiopic script (preserving any mixed English words naturally). Return only the exact transcription text with no commentary."
      : language === "en"
        ? "Transcribe this spoken audio accurately in English (or Amharic in Ethiopic script / the original spoken language if not English). Return only the exact transcription text with no commentary."
        : "Transcribe this spoken audio accurately in its original spoken language (use proper Ethiopic script for Amharic; support Amharic-English mixed speech as well as Arabic, French, Spanish, German, Chinese, Japanese, and Korean). Return only the exact transcription text with no commentary.";

  try {
    const normalizedAudioMime =
      cleanMime === "audio/x-m4a"
        ? "audio/mp4"
        : cleanMime === "audio/x-wav"
          ? "audio/wav"
          : cleanMime;

    const interaction = await withRetry(() =>
      audioAi.interactions.create({
        model: "gemini-3.5-transcribe",
        input: [
          {
            type: "audio",
            data: audioBase64,
            mime_type: normalizedAudioMime,
          },
          {
            type: "text",
            text: transcribePrompt,
          },
        ],
        store: false,
      }),
    );

    const text = (interaction.output_text ?? "").trim();
    res.json({ text });
  } catch (err) {
    const { status, message } = formatApiError(err);
    res.status(status).json({ error: message });
  }
});

app.post("/api/tts", async (req, res) => {
  const parsed = ttsRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid text-to-speech request." });
    return;
  }

  const { text, language, voice } = parsed.data;
  const safeVoice = ALLOWED_VOICES.has(voice) ? voice : "Puck";
  const cleanedText = stripMarkdownForSpeech(text);

  if (!cleanedText) {
    res.status(400).json({ error: "No speakable text found in message." });
    return;
  }

  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({
      error: "Gemini API key is not configured yet. Please check Settings > Secrets.",
    });
    return;
  }

  // Detect script automatically so Amharic, Arabic, CJK, and English replies are spoken accurately
  const speechLang = detectSpeechLanguage(cleanedText, language);
  const voiceGender = MALE_VOICES.has(safeVoice) ? "male" : "female";
  const speechStyle = `Natural, warm, friendly ${voiceGender} voice speaking clearly and conversationally in ${speechLang.label}`;

  try {
    const speechEntry: { language?: string; voice: string } = {
      voice: safeVoice,
    };
    if (speechLang.code) {
      speechEntry.language = speechLang.code;
    }

    const interaction = await withRetry(() =>
      audioAi.interactions.create({
        model: "gemini-3.8-flash-lite-tts",
        input: [
          {
            type: "text",
            text: cleanedText,
            annotations: [
              {
                type: "speech_metadata",
                style: speechStyle,
              },
            ],
          },
        ],
        response_format: { type: "audio" },
        generation_config: {
          speech_config: [speechEntry],
        },
        store: false,
      }),
    );

    const audio = interaction.output_audio;
    if (!audio?.data) {
      res.status(502).json({ error: "Could not generate speech audio." });
      return;
    }

    res.json({
      audioBase64: audio.data,
      mimeType: audio.mime_type || "audio/wav",
      detectedLanguage: speechLang.code,
    });
  } catch (err) {
    const { status, message } = formatApiError(err);
    res.status(status).json({ error: message });
  }
});

function buildLiveSystemInstruction(
  language: "en" | "am" | "auto",
  userName: string,
  customInstructions: string,
  mode: "assistant" | "engineer" = "assistant",
): string {
  const safeName = userName.trim().slice(0, 50);
  const parts: string[] = [
    "You are DAWIT AI, personal name Dawit — a warm, natural, friendly male AI companion talking live word-for-word with the user over voice.",
    safeName ? `The user's name is ${safeName}.` : "",
    "Speak like a real, attentive human friend in a live phone call: keep answers concise (1 to 3 natural spoken sentences unless the user asks for deep detail), direct, expressive, and conversational. Never read markdown symbols, bullet numbers, or code fences aloud.",
    "When asked \"What is your name?\" answer: \"My name is Dawit AI. How can I help you?\" When asked your name in Amharic (ስምህ ማን ነው?), answer: \"ስሜ ዳዊት AI ነው። እንዴት ልርዳህ?\"",
    "Understand natural Amharic (አማርኛ), slang, Amharic-English mixed speech, English, Arabic, French, Spanish, German, Chinese, Japanese, Korean, and other languages. Reply naturally in the exact language the user speaks. Never switch to English unnecessarily.",
  ];
  if (mode === "engineer") {
    parts.push(
      "Engineer Pro mode is active: coach the user like a calm, sharp senior software engineer and architect—diagnose bugs, explain architecture, and teach coding clearly in spoken language (including simple Amharic when asked).",
    );
  }
  if (language === "am") {
    parts.push(
      "Language preference: Speak in natural, clear, grammatically accurate Amharic (አማርኛ) unless the user asks for another language.",
    );
  } else if (language === "en") {
    parts.push(
      "Language preference: Speak in natural, clear English unless the user speaks in Amharic or another language.",
    );
  }
  const trimmed = customInstructions.trim().slice(0, 1200);
  if (trimmed) {
    parts.push(`User preferences:\n${trimmed}`);
  }
  return parts.filter(Boolean).join("\n\n");
}

function attachLiveVoiceServer(httpServer: ReturnType<typeof createServer>) {
  const wss = new WebSocketServer({ noServer: true });

  httpServer.on("upgrade", (req, socket, head) => {
    try {
      const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
      if (url.pathname !== "/api/live-voice") {
        return;
      }
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit("connection", ws, req, url);
      });
    } catch {
      socket.destroy();
    }
  });

  wss.on("connection", (clientWs: WebSocket, _req: unknown, url: URL) => {
    const rawLang = url.searchParams.get("language") || "auto";
    const language: "en" | "am" | "auto" =
      rawLang === "am" || rawLang === "en" ? rawLang : "auto";
    const rawVoice = url.searchParams.get("voice") || "Puck";
    const safeVoice = ALLOWED_VOICES.has(rawVoice) ? rawVoice : "Puck";
    const rawUserName = url.searchParams.get("userName") || "";
    const rawCustom = url.searchParams.get("custom") || "";
    const rawUiLang = url.searchParams.get("uiLang") || "en";
    const mode: "assistant" | "engineer" =
      url.searchParams.get("mode") === "engineer" ? "engineer" : "assistant";

    const sendJson = (payload: Record<string, unknown>) => {
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify(payload));
      }
    };

    if (!process.env.GEMINI_API_KEY) {
      sendJson({
        type: "error",
        message: "Gemini API key is not configured yet. Please check Settings > Secrets.",
      });
      clientWs.close();
      return;
    }

    let closed = false;
    let sessionRef: Awaited<ReturnType<typeof liveAi.live.connect>> | null = null;

    const cleanup = () => {
      if (closed) return;
      closed = true;
      if (sessionRef) {
        try {
          sessionRef.close();
        } catch {
          // Ignore close errors
        }
        sessionRef = null;
      }
    };

    clientWs.on("close", cleanup);
    clientWs.on("error", cleanup);

    const sessionPromise = liveAi.live
      .connect({
        model: "gemini-4-live",
        config: {
          responseModalities: [Modality.AUDIO],
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: safeVoice },
            },
          },
          systemInstruction: buildLiveSystemInstruction(
            language,
            rawUserName,
            rawCustom,
            mode,
          ),
        },
        callbacks: {
          onmessage: (message: LiveServerMessage) => {
            if (closed) return;
            const content = message.serverContent;

            if (content?.inputTranscription?.text) {
              sendJson({
                type: "inputTranscript",
                text: content.inputTranscription.text,
              });
            }
            if (content?.outputTranscription?.text) {
              sendJson({
                type: "outputTranscript",
                text: content.outputTranscription.text,
              });
            }
            if (content?.interrupted) {
              sendJson({ type: "interrupted" });
            }
            for (const part of content?.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                sendJson({
                  type: "audio",
                  data: part.inlineData.data,
                });
              }
            }
            if (content?.turnComplete) {
              sendJson({ type: "turnComplete" });
            }
          },
          onerror: (err: unknown) => {
            if (closed) return;
            const formatted = formatApiError(err);
            sendJson({ type: "error", message: formatted.message });
          },
          onclose: () => {
            if (!closed) {
              sendJson({ type: "closed" });
              cleanup();
              if (clientWs.readyState === WebSocket.OPEN) {
                clientWs.close();
              }
            }
          },
        },
      })
      .then((session) => {
        if (closed) {
          session.close();
          return null;
        }
        sessionRef = session;
        sendJson({ type: "ready" });

        // Warm immediate spoken greeting when the live call opens
        const greetInAmharic = language === "am" || rawUiLang === "am";
        const greetingTrigger = greetInAmharic
          ? "ሰላም ብለህ በአጭሩ ራስህን ዳዊት AI ብለህ በተፈጥሮ አማርኛ አስተዋውቅና እንዴት መርዳት እንደምትችል ጠይቅ።"
          : "Greet the user warmly and briefly in one short sentence saying Hello, I am Dawit AI, and ask how you can help.";
        session.sendClientContent({
          turns: [{ role: "user", parts: [{ text: greetingTrigger }] }],
          turnComplete: true,
        });
        return session;
      })
      .catch((err) => {
        if (!closed) {
          const formatted = formatApiError(err);
          sendJson({ type: "error", message: formatted.message });
          cleanup();
          if (clientWs.readyState === WebSocket.OPEN) {
            clientWs.close();
          }
        }
        return null;
      });

    clientWs.on("message", async (rawData) => {
      if (closed) return;
      let msg: { type?: string; data?: string; text?: string };
      try {
        msg = JSON.parse(rawData.toString());
      } catch {
        return;
      }

      if (msg.type === "end") {
        cleanup();
        clientWs.close();
        return;
      }

      const session = sessionRef ?? (await sessionPromise);
      if (!session || closed) return;

      if (msg.type === "audio" && typeof msg.data === "string" && msg.data) {
        session.sendRealtimeInput({
          audio: {
            data: msg.data,
            mimeType: "audio/pcm;rate=16000",
          },
        });
      } else if (msg.type === "text" && typeof msg.text === "string" && msg.text.trim()) {
        session.sendClientContent({
          turns: [{ role: "user", parts: [{ text: msg.text.trim().slice(0, 4000) }] }],
          turnComplete: true,
        });
      }
    });
  });
}

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distDir, "index.html"));
      });
    }
  }

  const httpServer = createServer(app);
  attachLiveVoiceServer(httpServer);

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`DAWIT AI server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
