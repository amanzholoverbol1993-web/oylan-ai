import React from "react";

interface SpotlightCardProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  enabled: boolean;
  children: React.ReactNode;
}

/**
 * Cursor-tracking emerald spotlight & masked 1px border (inspired by React Bits SpotlightCard).
 * Preserves existing button semantics, keyboard focus, layout, and mobile touch feedback.
 */
export const SpotlightCard: React.FC<SpotlightCardProps> = ({
  enabled,
  className = "",
  onMouseMove,
  children,
  ...rest
}) => {
  const handleMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (enabled) {
      const rect = e.currentTarget.getBoundingClientRect();
      e.currentTarget.style.setProperty("--spot-x", `${e.clientX - rect.left}px`);
      e.currentTarget.style.setProperty("--spot-y", `${e.clientY - rect.top}px`);
    }
    onMouseMove?.(e);
  };

  return (
    <button
      {...rest}
      className={`${className} ${enabled ? "fx-spotlight-card" : ""}`.trim()}
      onMouseMove={handleMove}
    >
      {enabled && (
        <>
          <span className="fx-spotlight-glow" aria-hidden="true" />
          <span className="fx-spotlight-border" aria-hidden="true" />
        </>
      )}
      {children}
    </button>
  );
};
