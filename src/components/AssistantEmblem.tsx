import { useState } from "react";
import { ASSISTANT_EMBLEM_SRC } from "../types";

interface AssistantEmblemProps {
  size?: "sm" | "md" | "lg";
  className?: string;
}

const SIZE_MAP = {
  sm: "w-8 h-8 rounded-xl",
  md: "w-10 h-10 rounded-xl",
  lg: "w-16 h-16 rounded-2xl",
};

export function AssistantEmblem({
  size = "sm",
  className = "",
}: AssistantEmblemProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`${SIZE_MAP[size]} shrink-0 bg-gradient-to-br from-blue-600/30 via-indigo-900/60 to-violet-700/35 border border-blue-400/30 shadow-[0_0_20px_rgba(59,130,246,0.28)] flex items-center justify-center ${className}`}
        aria-hidden="true"
      >
        <svg
          viewBox="0 0 24 24"
          className="w-3/5 h-3/5 text-blue-200"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
        >
          <polygon points="12 2 20 7 20 17 12 22 4 17 4 7 12 2" />
          <circle cx="12" cy="12" r="3.5" />
        </svg>
      </div>
    );
  }

  return (
    <div
      className={`${SIZE_MAP[size]} shrink-0 overflow-hidden bg-[#040712] border border-blue-300/25 shadow-[0_0_20px_rgba(59,130,246,0.25),inset_0_1px_0_rgba(255,255,255,0.14)] ${className}`}
    >
      <img
        src={ASSISTANT_EMBLEM_SRC}
        alt="DAWIT AI logo"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover"
      />
    </div>
  );
}
