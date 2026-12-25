import React from "react";

interface AmbientGlowProps {
  enabled: boolean;
  auroraEnabled: boolean;
  reducedMotion?: boolean;
}

/**
 * Subtle emerald ambient lighting + ultra-slow CSS aurora diffusion.
 * Opacity stays between 0.03–0.12 so original background & Kazakh ornaments shine clearly.
 * Pure CSS — zero WebGL context overhead.
 */
export const AmbientGlow: React.FC<AmbientGlowProps> = ({
  enabled,
  auroraEnabled,
  reducedMotion = false,
}) => {
  if (!enabled && !auroraEnabled) return null;

  return (
    <div className="fx-ambient-layer" aria-hidden="true">
      {enabled && <div className="fx-ambient-glow" />}
      {auroraEnabled && !reducedMotion && (
        <>
          <div className="fx-aurora-wave fx-aurora-1" />
          <div className="fx-aurora-wave fx-aurora-2" />
        </>
      )}
    </div>
  );
};
