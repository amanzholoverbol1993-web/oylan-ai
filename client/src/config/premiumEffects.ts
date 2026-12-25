/**
 * OYLAN AI — Бір орталықтан басқарылатын премиум визуалды эффектілер конфигурациясы.
 * `premiumEffectsEnabled: false` қойғанда бұрынғы интерфейс 100% сол күйіне қайтады.
 */
export interface PremiumEffectsConfig {
  premiumEffectsEnabled: boolean;
  ambientGlowEnabled: boolean;
  auroraEnabled: boolean;
  particlesEnabled: boolean;
  orbEnhancementEnabled: boolean;
  glassEffectsEnabled: boolean;
  spotlightEnabled: boolean;
  shinyLogoEnabled: boolean;
  starBorderFocusEnabled: boolean;
  maxParticlesDesktop: number;
  maxParticlesMobile: number;
}

export const DEFAULT_PREMIUM_EFFECTS: PremiumEffectsConfig = {
  premiumEffectsEnabled: true,
  ambientGlowEnabled: true,
  auroraEnabled: true,
  particlesEnabled: true,
  orbEnhancementEnabled: true,
  glassEffectsEnabled: true,
  spotlightEnabled: true,
  shinyLogoEnabled: true,
  starBorderFocusEnabled: true,
  maxParticlesDesktop: 26,
  maxParticlesMobile: 9,
};

/**
 * URL query ?fx=0 арқылы кез келген уақытта бұрынғы дизайнмен тікелей салыстыруға болады.
 */
export function resolvePremiumEffectsConfig(): PremiumEffectsConfig {
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get("fx") === "0" || params.get("effects") === "off") {
      return {
        ...DEFAULT_PREMIUM_EFFECTS,
        premiumEffectsEnabled: false,
        ambientGlowEnabled: false,
        auroraEnabled: false,
        particlesEnabled: false,
        orbEnhancementEnabled: false,
        glassEffectsEnabled: false,
        spotlightEnabled: false,
        shinyLogoEnabled: false,
        starBorderFocusEnabled: false,
      };
    }
  } catch {
    // SSR / restricted environment fallback
  }
  return DEFAULT_PREMIUM_EFFECTS;
}
