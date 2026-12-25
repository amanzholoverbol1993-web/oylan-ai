import React from "react";
import type { OrbState } from "../types";

interface OylanOrbProps {
  state: OrbState;
  compact?: boolean;
  reducedMotion?: boolean;
  showLabel?: boolean;
}

const STATE_LABELS: Record<OrbState, string> = {
  IDLE: "Дайын",
  TYPING: "Тыңдап жатырмын",
  THINKING: "Талдап жатырмын",
  EXPLAINING: "Түсіндіріп жатырмын",
  CORRECT: "Керемет! Дұрыс қадам",
  RETRY: "Тағы бір қадам жасап көрейік",
  ERROR: "Байланыс кідірді",
};

/**
 * OYLAN AI орталық изумуруд + шаңырақ энергетикалық шары (Section 17).
 * 7 нақты күй: IDLE, TYPING, THINKING, EXPLAINING, CORRECT, RETRY, ERROR.
 * Қатты қызыл жарқыл мен агрессивті анимация жоқ!
 */
export const OylanOrb: React.FC<OylanOrbProps> = ({
  state,
  compact = false,
  reducedMotion = false,
  showLabel = true,
}) => {
  const sizeClass = compact ? "oylan-orb-compact" : "oylan-orb-hero";
  const motionClass = reducedMotion ? "oylan-orb-still" : "";

  return (
    <div
      className={`oylan-orb-wrap ${sizeClass} state-${state.toLowerCase()} ${motionClass}`}
      role="status"
      aria-live="polite"
    >
      <div className="oylan-orb-stage">
        <div className="oylan-orb-halo" aria-hidden="true" />
        {/* Сыртқы алтын қазақы шаңырақ сақинасы */}
        <svg className="oylan-orb-shanyraq" viewBox="0 0 220 220" aria-hidden="true">
          <circle
            cx="110"
            cy="110"
            r="102"
            fill="none"
            stroke="url(#goldRing)"
            strokeWidth="1.2"
            strokeDasharray="6 6"
          />
          <circle cx="110" cy="110" r="90" fill="none" stroke="rgba(217,182,111,0.42)" strokeWidth="1.4" />
          {/* Алтын геометриялық нүктелер */}
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <circle
              key={deg}
              cx={110 + 90 * Math.cos((deg * Math.PI) / 180)}
              cy={110 + 90 * Math.sin((deg * Math.PI) / 180)}
              r="2.4"
              fill="#D9B66F"
              opacity="0.8"
            />
          ))}
          <defs>
            <linearGradient id="goldRing" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#D9B66F" stopOpacity="0.9" />
              <stop offset="50%" stopColor="#32E6AE" stopOpacity="0.7" />
              <stop offset="100%" stopColor="#D9B66F" stopOpacity="0.4" />
            </linearGradient>
          </defs>
        </svg>

        {/* Екінші изумруд орбиталық сақина */}
        <svg className="oylan-orb-orbit" viewBox="0 0 220 220" aria-hidden="true">
          <ellipse
            cx="110"
            cy="110"
            rx="84"
            ry="52"
            fill="none"
            stroke="rgba(50,230,174,0.48)"
            strokeWidth="1.2"
            transform="rotate(-24 110 110)"
          />
          <ellipse
            cx="110"
            cy="110"
            rx="80"
            ry="44"
            fill="none"
            stroke="rgba(217,182,111,0.34)"
            strokeWidth="1"
            transform="rotate(32 110 110)"
          />
        </svg>

        {/* Шардың негізгі мөлдір шыны + жарық ядросы + шаңырақ оюы */}
        <div className="oylan-orb-sphere" aria-hidden="true">
          <div className="oylan-orb-fluid" />
          <div className="oylan-orb-glass" />
          <svg className="oylan-orb-core-mark" viewBox="0 0 100 100">
            <circle cx="50" cy="50" r="24" fill="none" stroke="rgba(243,255,249,0.55)" strokeWidth="1.3" />
            <path
              d="M32 50H68M50 32V68M37 37L63 63M63 37L37 63"
              stroke="rgba(217,182,111,0.65)"
              strokeWidth="1.2"
              strokeLinecap="round"
            />
            <circle cx="50" cy="50" r="6" fill="rgba(243,255,249,0.88)" />
          </svg>
          <span className="oylan-orb-spark s1" />
          <span className="oylan-orb-spark s2" />
          <span className="oylan-orb-spark s3" />
        </div>
      </div>

      {showLabel && (
        <span className="oylan-orb-label">
          <span className="oylan-orb-dot" aria-hidden="true" />
          {STATE_LABELS[state]}
        </span>
      )}
    </div>
  );
};
