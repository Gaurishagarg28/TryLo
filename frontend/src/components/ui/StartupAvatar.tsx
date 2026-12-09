import React, { useState } from 'react';
import { resolveMediaUrl } from '../../api/client';

export interface StartupAvatarProps {
  name: string;
  logoUrl?: string | null;
  category?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'fill';
  className?: string;
  shape?: 'rounded' | 'circle' | 'square';
}

/**
 * Derives clean, professional 1-2 letter initials from startup name.
 * Examples:
 *   "Girlyio" -> "G"
 *   "FemmeCare Health" -> "FH"
 *   "StudyGenie" -> "SG"
 *   "AutoMitra" -> "AM"
 *   "Aurora" -> "A"
 */
export function getStartupInitials(name: string): string {
  if (!name || !name.trim()) return 'TL';
  const clean = name.trim();
  const words = clean.split(/\s+/);
  if (words.length >= 2) {
    return (words[0][0] + words[1][0]).toUpperCase();
  }
  // If camelCase or PascalCase like "StudyGenie", "AutoMitra", "FinMate"
  const camelMatches = clean.match(/[A-Z][a-z]+/g);
  if (camelMatches && camelMatches.length >= 2) {
    return (camelMatches[0][0] + camelMatches[1][0]).toUpperCase();
  }
  // Single word: use first letter or first two letters
  return clean.length >= 2 ? clean.slice(0, 2).toUpperCase() : clean.toUpperCase();
}

/**
 * Harmonious TryLo theme monogram palettes.
 */
const MONOGRAM_PALETTES = [
  {
    bg: 'bg-[#D7EFEB]',
    border: 'border-[#BCE1DA]',
    text: 'text-[#07545A]',
  },
  {
    bg: 'bg-[#EFEFE5]',
    border: 'border-[#DCE7E3]',
    text: 'text-[#102A35]',
  },
  {
    bg: 'bg-[#EBF7F5]',
    border: 'border-[#BCE1DA]',
    text: 'text-[#087C80]',
  },
  {
    bg: 'bg-[#07545A]',
    border: 'border-[#087C80]',
    text: 'text-[#FFFFFF]',
  },
];

export function getMonogramPalette(name: string) {
  if (!name) return MONOGRAM_PALETTES[0];
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  const idx = Math.abs(hash) % MONOGRAM_PALETTES.length;
  return MONOGRAM_PALETTES[idx];
}

export const StartupAvatar: React.FC<StartupAvatarProps> = ({
  name,
  logoUrl,
  category,
  size = 'md',
  className = '',
  shape = 'rounded',
}) => {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const resolvedUrl = resolveMediaUrl(logoUrl);
  const initials = getStartupInitials(name);
  const palette = getMonogramPalette(name);

  const isUrlValid = Boolean(
    resolvedUrl &&
    !resolvedUrl.includes('phototourl.com') &&
    !resolvedUrl.includes('example.com') &&
    failedUrl !== resolvedUrl
  );

  const sizeClasses = {
    xs: 'h-6 w-6 text-[10px]',
    sm: 'h-8 w-8 text-xs',
    md: 'h-10 w-10 text-sm',
    lg: 'h-14 w-14 text-base sm:text-lg',
    xl: 'h-20 w-20 text-2xl',
    fill: 'w-full h-full aspect-square text-base sm:text-lg',
  };

  const shapeClasses = {
    rounded: 'rounded-xl',
    circle: 'rounded-full',
    square: 'rounded-lg',
  };

  if (isUrlValid) {
    return (
      <div
        className={`relative overflow-hidden bg-white border border-[#DCE7E3] shrink-0 flex items-center justify-center ${shapeClasses[shape]} ${sizeClasses[size]} ${className}`}
      >
        <img
          src={resolvedUrl!}
          alt={`${name} logo`}
          className="w-full h-full object-contain p-0.5"
          onError={() => setFailedUrl(resolvedUrl)}
        />
      </div>
    );
  }

  // Render High-Assurance Stylized Alphabet Monogram
  return (
    <div
      className={`relative overflow-hidden shrink-0 flex items-center justify-center select-none shadow-xs border ${palette.border} ${palette.bg} ${shapeClasses[shape]} ${sizeClasses[size]} ${className}`}
      aria-label={`${name} avatar`}
    >
      {/* Decorative ambient glass highlights */}
      <div className="absolute -top-3 -right-3 w-8 h-8 rounded-full bg-white/25 blur-xs pointer-events-none" />
      <div className="absolute -bottom-2 -left-2 w-6 h-6 rounded-full bg-black/10 pointer-events-none" />

      {/* Bold Monogram Letter(s) */}
      <span className={`relative z-10 font-black tracking-wider ${palette.text}`}>
        {initials}
      </span>

      {/* Micro category indicator on larger cards */}
      {category && (size === 'lg' || size === 'xl' || size === 'fill') && (
        <span className="absolute bottom-1 right-1 px-1 py-0.2 rounded text-[7px] font-bold bg-[#102A35]/80 text-white uppercase tracking-wider backdrop-blur-2xs">
          {category.slice(0, 3)}
        </span>
      )}
    </div>
  );
};
