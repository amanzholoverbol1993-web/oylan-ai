import React from "react";

interface ShinyLogoProps {
  enabled: boolean;
  reducedMotion?: boolean;
  children: React.ReactNode;
}

/**
 * Rare subtle white-emerald sheen sweeping across the existing OYLAN AI wordmark
 * (~2.5s sweep once every ~12.5s). Never rotates, never blinks.
 */
export const ShinyLogo: React.FC<ShinyLogoProps> = ({
  enabled,
  reducedMotion = false,
  children,
}) => {
  if (!enabled || reducedMotion) return <>{children}</>;
  return <span className="fx-logo-sheen">{children}</span>;
};
