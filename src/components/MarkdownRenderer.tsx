import { useState, type ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Check, Copy } from "lucide-react";

interface MarkdownRendererProps {
  content: string;
  copyLabel: string;
  copiedLabel: string;
}

function isSafeHref(href?: string): string | null {
  if (!href) return null;
  try {
    const parsed = new URL(href, window.location.origin);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function CodeBlock({
  language,
  code,
  copyLabel,
  copiedLabel,
}: {
  language: string;
  code: string;
  copyLabel: string;
  copiedLabel: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard permission failures gracefully
    }
  };

  const lineCount = code ? code.split("\n").length : 0;

  return (
    <div className="my-4 rounded-2xl overflow-hidden border border-blue-300/[0.15] bg-[#060C1A] shadow-[0_10px_28px_rgba(0,0,0,0.28)]">
      <div className="flex items-center justify-between gap-2 px-3.5 py-2 border-b border-blue-300/[0.1] bg-gradient-to-r from-blue-500/[0.07] to-violet-500/[0.05]">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-2 h-2 rounded-full bg-gradient-to-r from-cyan-400 to-violet-400 shrink-0" />
          <span className="font-mono text-xs font-medium text-blue-100/90 truncate">
            {language || "code"}
          </span>
          {lineCount > 1 && (
            <span className="font-mono text-[11px] text-slate-500 tabular-nums shrink-0">
              · {lineCount}L
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 text-xs text-slate-300 hover:text-white transition-colors whitespace-nowrap shrink-0 py-1 px-2 rounded-lg hover:bg-white/[0.08]"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-cyan-400" />
              <span>{copiedLabel}</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span>{copyLabel}</span>
            </>
          )}
        </button>
      </div>
      <div className="overflow-x-auto p-4">
        <pre className="m-0 text-[13px] leading-[1.6] font-mono text-slate-100">
          <code>{code}</code>
        </pre>
      </div>
    </div>
  );
}

export function MarkdownRenderer({
  content,
  copyLabel,
  copiedLabel,
}: MarkdownRendererProps) {
  return (
    <div className="assistant-prose">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a({ href, children }) {
            const safeUrl = isSafeHref(href);
            if (!safeUrl) return <span>{children}</span>;
            return (
              <a
                href={safeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-400 hover:text-blue-300 underline underline-offset-3"
              >
                {children}
              </a>
            );
          },
          table({ children }) {
            return (
              <div className="overflow-x-auto my-3 rounded-lg border border-white/[0.08]">
                <table className="m-0">{children}</table>
              </div>
            );
          },
          pre({ children }) {
            return <>{children}</>;
          },
          code({ className, children, ...props }) {
            const match = /language-([\w-]+)/.exec(className || "");
            const rawText = String(children).replace(/\n$/, "");
            const isBlock = Boolean(match) || rawText.includes("\n");

            if (isBlock) {
              return (
                <CodeBlock
                  language={match ? match[1] : ""}
                  code={rawText}
                  copyLabel={copyLabel}
                  copiedLabel={copiedLabel}
                />
              );
            }
            return (
              <code className={className} {...props}>
                {children as ReactNode}
              </code>
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
