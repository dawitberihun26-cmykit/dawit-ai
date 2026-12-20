import type { PendingAttachment } from "../types";

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

const ALLOWED_IMAGE_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
]);

const TEXT_EXTENSIONS = new Set([
  "txt",
  "md",
  "markdown",
  "csv",
  "tsv",
  "json",
  "js",
  "jsx",
  "mjs",
  "cjs",
  "ts",
  "tsx",
  "py",
  "java",
  "kt",
  "go",
  "rs",
  "c",
  "cpp",
  "h",
  "cs",
  "php",
  "rb",
  "sql",
  "html",
  "htm",
  "css",
  "scss",
  "xml",
  "svg",
  "yaml",
  "yml",
  "toml",
  "ini",
  "env",
  "sh",
  "bash",
  "log",
  "srt",
  "vtt",
]);

function readAsDataURL(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Could not read file."));
    reader.readAsDataURL(file);
  });
}

function readAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Could not read text file."));
    reader.readAsText(file);
  });
}

function getExtension(name: string): string {
  const idx = name.lastIndexOf(".");
  if (idx === -1) return "";
  return name.slice(idx + 1).toLowerCase();
}

export async function processUploadedFile(
  file: File,
): Promise<{ attachment?: PendingAttachment; error?: "too_large" | "unsupported" }> {
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return { error: "too_large" };
  }

  const mime = (file.type || "").toLowerCase();
  const ext = getExtension(file.name);
  const id = crypto.randomUUID();

  if (ALLOWED_IMAGE_TYPES.has(mime)) {
    const dataUrl = await readAsDataURL(file);
    const commaIdx = dataUrl.indexOf(",");
    const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
    return {
      attachment: {
        id,
        name: file.name,
        kind: "image",
        mimeType: mime,
        size: file.size,
        previewUrl: dataUrl,
        data: base64,
      },
    };
  }

  if (mime === "application/pdf" || ext === "pdf") {
    const dataUrl = await readAsDataURL(file);
    const commaIdx = dataUrl.indexOf(",");
    const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
    return {
      attachment: {
        id,
        name: file.name,
        kind: "pdf",
        mimeType: "application/pdf",
        size: file.size,
        data: base64,
      },
    };
  }

  if (
    mime.startsWith("text/") ||
    mime === "application/json" ||
    mime === "application/xml" ||
    TEXT_EXTENSIONS.has(ext)
  ) {
    const textContent = (await readAsText(file)).slice(0, 120_000);
    return {
      attachment: {
        id,
        name: file.name,
        kind: "text",
        mimeType: mime || "text/plain",
        size: file.size,
        textContent,
      },
    };
  }

  return { error: "unsupported" };
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
