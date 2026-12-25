import React from "react";

interface ThinkingIndicatorProps {
  language?: "kk" | "ru";
}

/**
 * Single gentle loading indicator with 3 emerald dots while awaiting AI reply.
 */
export const ThinkingIndicator: React.FC<ThinkingIndicatorProps> = ({ language = "kk" }) => {
  const label = language === "ru" ? "Думаю..." : "Ойланып жатырмын...";
  return (
    <div className="fx-thinking" role="status" aria-live="polite">
      <span className="fx-thinking-dots" aria-hidden="true">
        <span className="fx-thinking-dot" />
        <span className="fx-thinking-dot" />
        <span className="fx-thinking-dot" />
      </span>
      <span>{label}</span>
    </div>
  );
};
