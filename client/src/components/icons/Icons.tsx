import React from "react";

interface IconProps {
  size?: number;
  className?: string;
}

const base = (size = 20, className = "") => ({
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  className,
  "aria-hidden": true,
});

export const ShanyraqLogoIcon: React.FC<IconProps> = ({ size = 26, className }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
    <circle cx="16" cy="16" r="13.5" stroke="#32E6AE" strokeWidth="1.6" strokeOpacity="0.9" />
    <circle cx="16" cy="16" r="9.5" stroke="#D9B66F" strokeWidth="1.2" strokeOpacity="0.85" />
    <path d="M9 16H23M16 9V23M11 11L21 21M21 11L11 21" stroke="#32E6AE" strokeWidth="1.35" strokeLinecap="round" strokeOpacity="0.85" />
    <circle cx="16" cy="16" r="2.6" fill="#32E6AE" />
  </svg>
);

export const CalculatorIcon: React.FC<IconProps> = ({ size, className }) => (
  <svg {...base(size, className)}>
    <rect x="4" y="3" width="16" height="18" rx="3" />
    <rect x="7" y="6" width="10" height="4" rx="1" />
    <path d="M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01M16 18h.01" />
  </svg>
);

export const BookOpenIcon: React.FC<IconProps> = ({ size, className }) => (
  <svg {...base(size, className)}>
    <path d="M12 7v14" />
    <path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z" />
  </svg>
);

export const EditCheckIcon: React.FC<IconProps> = ({ size, className }) => (
  <svg {...base(size, className)}>
    <path d="M12 20h9" />
    <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z" />
  </svg>
);

export const CameraIcon: React.FC<IconProps> = ({ size, className }) => (
  <svg {...base(size, className)}>
    <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
    <circle cx="12" cy="13" r="3.2" />
  </svg>
);

export const ImageIcon: React.FC<IconProps> = ({ size, className }) => (
  <svg {...base(size, className)}>
    <rect x="3" y="3" width="18" height="18" rx="3" />
    <circle cx="8.5" cy="8.5" r="1.5" />
    <path d="m21 15-5-5L5 21" />
  </svg>
);

export const SendIcon: React.FC<IconProps> = ({ size, className }) => (
  <svg {...base(size, className)}>
    <path d="m22 2-7 20-4-9-9-4Z" />
    <path d="M22 2 11 13" />
  </svg>
);

export const MenuIcon: React.FC<IconProps> = ({ size, className }) => (
  <svg {...base(size, className)}>
    <path d="M4 6h16M4 12h16M4 18h16" />
  </svg>
);

export const CloseIcon: React.FC<IconProps> = ({ size, className }) => (
  <svg {...base(size, className)}>
    <path d="M18 6 6 18M6 6l12 12" />
  </svg>
);

export const UserIcon: React.FC<IconProps> = ({ size, className }) => (
  <svg {...base(size, className)}>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 20a8 8 0 0 1 16 0" />
  </svg>
);

export const MapIcon: React.FC<IconProps> = ({ size, className }) => (
  <svg {...base(size, className)}>
    <polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21" />
    <path d="M9 3v15M15 6v15" />
  </svg>
);

export const CompassIcon: React.FC<IconProps> = ({ size, className }) => (
  <svg {...base(size, className)}>
    <circle cx="12" cy="12" r="10" />
    <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" />
  </svg>
);

export const AwardIcon: React.FC<IconProps> = ({ size, className }) => (
  <svg {...base(size, className)}>
    <circle cx="12" cy="8" r="5" />
    <path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11" />
  </svg>
);

export const SettingsIcon: React.FC<IconProps> = ({ size, className }) => (
  <svg {...base(size, className)}>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
  </svg>
);

export const GraduationIcon: React.FC<IconProps> = ({ size, className }) => (
  <svg {...base(size, className)}>
    <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
    <path d="M6 12v5c0 1.7 2.7 3 6 3s6-1.3 6-3v-5" />
  </svg>
);

export const SparkIcon: React.FC<IconProps> = ({ size, className }) => (
  <svg {...base(size, className)}>
    <path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);

export const StarIcon: React.FC<IconProps & { filled?: boolean }> = ({ size, className, filled }) => (
  <svg {...base(size, className)} fill={filled ? "currentColor" : "none"}>
    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
  </svg>
);

export const TrashIcon: React.FC<IconProps> = ({ size, className }) => (
  <svg {...base(size, className)}>
    <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" />
  </svg>
);

export const RotateIcon: React.FC<IconProps> = ({ size, className }) => (
  <svg {...base(size, className)}>
    <path d="M21 12a9 9 0 1 1-3-6.7L21 8" />
    <path d="M21 3v5h-5" />
  </svg>
);

export const PrintIcon: React.FC<IconProps> = ({ size, className }) => (
  <svg {...base(size, className)}>
    <path d="M6 9V2h12v7" />
    <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
    <rect x="6" y="14" width="12" height="8" />
  </svg>
);

export const DownloadIcon: React.FC<IconProps> = ({ size, className }) => (
  <svg {...base(size, className)}>
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="7 10 12 15 17 10" />
    <line x1="12" y1="15" x2="12" y2="3" />
  </svg>
);

export const PlusIcon: React.FC<IconProps> = ({ size, className }) => (
  <svg {...base(size, className)}>
    <path d="M12 5v14M5 12h14" />
  </svg>
);

export const CheckCircleIcon: React.FC<IconProps> = ({ size, className }) => (
  <svg {...base(size, className)}>
    <circle cx="12" cy="12" r="9" />
    <path d="m9 12 2 2 4-4" />
  </svg>
);

export const LightbulbIcon: React.FC<IconProps> = ({ size, className }) => (
  <svg {...base(size, className)}>
    <path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5" />
    <path d="M9 18h6M10 22h4" />
  </svg>
);

export const SearchIcon: React.FC<IconProps> = ({ size, className }) => (
  <svg {...base(size, className)}>
    <circle cx="11" cy="11" r="8" />
    <path d="m21 21-4.3-4.3" />
  </svg>
);

export const ArrowLeftIcon: React.FC<IconProps> = ({ size, className }) => (
  <svg {...base(size, className)}>
    <path d="m12 19-7-7 7-7M19 12H5" />
  </svg>
);

export const SunMoonIcon: React.FC<IconProps> = ({ size, className }) => (
  <svg {...base(size, className)}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </svg>
);
