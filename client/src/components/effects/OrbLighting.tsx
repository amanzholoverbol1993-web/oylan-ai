import React, { useEffect, useState } from "react";
import type { OrbState } from "../../types";

interface OrbLightingProps {
  state: OrbState;
  enabled: boolean;
  compact?: boolean;
  reducedMotion?: boolean;
  children: React.ReactNode;
}

/**
 * Enhances the EXISTING <OylanOrb /> with state-reactive emerald/gold lighting rings.
 * Never replaces the original sphere shape, texture, Shanyraq mark, size, or label!
 */
export const OrbLighting: React.FC<OrbLightingProps> = ({
  state,
  enabled,
  compact = false,
  reducedMotion = false,
  children,
}) => {
  const [burstKey, setBurstKey] = useState(0);

  // Trigger a single 820ms emerald+gold pulse ONLY when real state switches to CORRECT
  useEffect(() => {
    if (enabled && !reducedMotion && state === "CORRECT") {
      setBurstKey((k) => k + 1);
    }
  }, [state, enabled, reducedMotion]);

  if (!enabled) return <>{children}</>;

  const stateClass = `is-${state.toLowerCase()}`;
  const sizeClass = compact ? "fx-orb-lighting-compact" : "fx-orb-lighting-hero";

  return (
    <div className={`fx-orb-lighting ${sizeClass} ${stateClass} ${reducedMotion ? "fx-orb-still" : ""}`}>
      {!reducedMotion && (
        <>
          <span className="fx-orb-ring fx-orb-ring-1" aria-hidden="true" />
          <span className="fx-orb-ring fx-orb-ring-2" aria-hidden="true" />
        </>
      )}
      {!reducedMotion && state === "CORRECT" && burstKey > 0 && (
        <span key={burstKey} className="fx-orb-success-burst" aria-hidden="true" />
      )}
      {children}
    </div>
  );
};
