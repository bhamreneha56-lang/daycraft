import React from 'react';

interface StreakLogoProps {
  size?: number;
  className?: string;
}

export const StreakLogo: React.FC<StreakLogoProps> = ({ size = 44, className = '' }) => {
  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 logo-burn-symbol ${className}`}
      style={{ width: size, height: size }}
      title="Streak"
    >
      <svg viewBox="22 6 84 114" className="w-full h-full overflow-visible">
        {/* Outer burning flame */}
        <path
          className="logo-flame-outer"
          style={{ transformOrigin: '64px 108px' }}
          d="M54 12 C62 24, 96 42, 98 76 C99 98, 84 114, 64 114 C44 114, 29 98, 30 76 C31 58, 42 46, 46 38 C48 44, 52 48, 54 44 C56 34, 52 22, 54 12 Z"
          fill="#ea3f22"
        />
        {/* Inner glowing flame */}
        <path
          className="logo-flame-inner"
          style={{ transformOrigin: '64px 108px' }}
          d="M44 49 C48 58, 56 62, 63 54 C74 44, 86 58, 86 78 C86 96, 76 108, 64 108 C52 108, 41 96, 41 78 C41 67, 42 57, 44 49 Z"
          fill="#f59b3e"
        />
        {/* Crisp White Chess King Silhouette */}
        <g fill="#ffffff" stroke="#e25822" strokeWidth="1">
          <path d="M60 32 H68 L66.5 36.5 H71 V42.5 H66.5 V46 H61.5 V42.5 H57 V36.5 H61.5 Z" />
          <path d="M51 47 C55 45, 73 45, 77 47 L73 63 H55 Z" />
          <rect x="52" y="63.5" width="24" height="5" rx="2.5" />
          <path d="M57 68.5 C57 80, 53 91, 49 97 H79 C75 91, 71 80, 71 68.5 Z" />
          <rect x="46" y="97" width="36" height="5" rx="2.5" />
          <path d="M44 102.5 H84 C85 107, 81 110, 64 110 C47 110, 43 107, 44 102.5 Z" />
        </g>
      </svg>
    </div>
  );
};
