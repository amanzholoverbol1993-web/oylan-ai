import React, { useEffect, useMemo, useState } from "react";

interface FloatingParticlesProps {
  enabled: boolean;
  maxDesktop?: number;
  maxMobile?: number;
  reducedMotion?: boolean;
}

interface ParticleDef {
  id: number;
  left: string;
  top: string;
  size: number;
  tone: "emerald" | "gold";
  opacity: number;
  duration: string;
  delay: string;
  dx: string;
  dy: string;
}

// Deterministic pseudo-random helper so particles never jump across re-renders
function seeded(i: number, salt: number): number {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Lightweight emerald & subtle gold ambient particles (1–3px).
 * Desktop max <= 30, mobile max <= 10. Pointer-events: none. Pure CSS GPU transform.
 */
export const FloatingParticles: React.FC<FloatingParticlesProps> = ({
  enabled,
  maxDesktop = 26,
  maxMobile = 9,
  reducedMotion = false,
}) => {
  const [isMobile, setIsMobile] = useState<boolean>(() =>
    typeof window !== "undefined" ? window.innerWidth <= 768 : false
  );

  useEffect(() => {
    const mq = window.matchMedia?.("(max-width: 768px)");
    if (!mq) return;
    const onChange = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    setIsMobile(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const count = isMobile ? Math.min(maxMobile, 10) : Math.min(maxDesktop, 30);

  const particles = useMemo<ParticleDef[]>(() => {
    if (!enabled || reducedMotion) return [];
    return Array.from({ length: count }, (_, i) => {
      const size = 1 + Math.round(seeded(i, 1) * 2); // 1–3px
      const tone: "emerald" | "gold" = seeded(i, 2) > 0.72 ? "gold" : "emerald";
      const opacity = Number((0.18 + seeded(i, 3) * 0.28).toFixed(2));
      const dur = `${(14 + seeded(i, 4) * 14).toFixed(1)}s`;
      const delay = `${(-seeded(i, 5) * 18).toFixed(1)}s`;
      const dx = `${Math.round((seeded(i, 6) - 0.5) * 34)}px`;
      const dy = `${-Math.round(40 + seeded(i, 7) * 58)}px`;
      return {
        id: i,
        left: `${(seeded(i, 8) * 96 + 2).toFixed(2)}%`,
        top: `${(seeded(i, 9) * 86 + 10).toFixed(2)}%`,
        size,
        tone,
        opacity,
        duration: dur,
        delay,
        dx,
        dy,
      };
    });
  }, [enabled, reducedMotion, count]);

  if (!enabled || reducedMotion || particles.length === 0) return null;

  return (
    <div className="fx-particles-layer" aria-hidden="true">
      {particles.map((p) => (
        <span
          key={p.id}
          className={`fx-particle ${p.tone}`}
          style={
            {
              left: p.left,
              top: p.top,
              width: `${p.size}px`,
              height: `${p.size}px`,
              "--fx-p-opacity": p.opacity,
              "--fx-p-dur": p.duration,
              "--fx-p-delay": p.delay,
              "--fx-p-dx": p.dx,
              "--fx-p-dy": p.dy,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
};
