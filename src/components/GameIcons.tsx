import React from 'react';
import { CharacterPresetId, SwordId } from '../types/game';

interface IconProps {
  className?: string;
}

const INK = '#18121E';

export const SwordIcon: React.FC<{ id: SwordId; className?: string }> = ({
  id,
  className = 'w-8 h-8',
}) => {
  switch (id) {
    case 'pirate':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          {/* Curved steel cutlass blade */}
          <path
            d="M39 7 C31 9 22 17 17 25 L23 31 C31 25 38 16 41 9 Z"
            fill="#E2ECF5"
            stroke={INK}
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          <path d="M24 23 L35 12" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
          {/* Gold guard */}
          <path
            d="M11 22 L26 37 L22 41 L7 26 Z"
            fill="#FFD233"
            stroke={INK}
            strokeWidth="3"
            strokeLinejoin="round"
          />
          {/* Red grip & pommel */}
          <path
            d="M15 33 L9 39"
            stroke="#FF3355"
            strokeWidth="6"
            strokeLinecap="round"
          />
          <path
            d="M15 33 L9 39"
            stroke={INK}
            strokeWidth="3"
            strokeLinecap="round"
            opacity="0.3"
          />
          <circle cx="8" cy="40" r="4.2" fill="#FFD233" stroke={INK} strokeWidth="3" />
        </svg>
      );

    case 'laser':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          {/* Cyan plasma blade */}
          <line x1="21" y1="27" x2="39" y2="9" stroke={INK} strokeWidth="11" strokeLinecap="round" />
          <line x1="21" y1="27" x2="39" y2="9" stroke="#00F0D4" strokeWidth="6.5" strokeLinecap="round" />
          <line x1="22" y1="26" x2="39" y2="9" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" />
          {/* Spark stars */}
          <circle cx="38" cy="18" r="2.2" fill="#FFD233" />
          <circle cx="29" cy="9" r="2" fill="#FF3355" />
          {/* Sci-fi metallic hilt */}
          <path
            d="M22 26 L11 37"
            stroke={INK}
            strokeWidth="10"
            strokeLinecap="round"
          />
          <path
            d="M22 26 L11 37"
            stroke="#94A3B8"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <circle cx="17" cy="31" r="2.5" fill="#FF3355" />
        </svg>
      );

    case 'leek':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          {/* White lower stalk */}
          <path
            d="M10 38 L24 24"
            stroke={INK}
            strokeWidth="12"
            strokeLinecap="round"
          />
          <path
            d="M10 38 L24 24"
            stroke="#FFFFFF"
            strokeWidth="6.5"
            strokeLinecap="round"
          />
          {/* Flared green leaves */}
          <path
            d="M22 26 L36 8 M24 24 L41 16 M21 25 L28 7"
            stroke={INK}
            strokeWidth="8.5"
            strokeLinecap="round"
          />
          <path
            d="M22 26 L36 8 M24 24 L41 16 M21 25 L28 7"
            stroke="#34C759"
            strokeWidth="4.2"
            strokeLinecap="round"
          />
          {/* Supermarket purple tape */}
          <path
            d="M18 23 L25 30"
            stroke="#A855F7"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <path
            d="M18 23 L25 30"
            stroke={INK}
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'hammer':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          {/* Pink toy handle */}
          <path d="M10 39 L26 23" stroke={INK} strokeWidth="9" strokeLinecap="round" />
          <path d="M10 39 L26 23" stroke="#FF3355" strokeWidth="4.5" strokeLinecap="round" />
          {/* Yellow accordion mallet head */}
          <g transform="rotate(-45 29 19)">
            <rect
              x="16"
              y="11"
              width="26"
              height="16"
              rx="6"
              fill="#FFD233"
              stroke={INK}
              strokeWidth="3.2"
            />
            <rect x="15" y="10" width="5" height="18" rx="2.5" fill="#FF3355" stroke={INK} strokeWidth="2.8" />
            <rect x="38" y="10" width="5" height="18" rx="2.5" fill="#FF3355" stroke={INK} strokeWidth="2.8" />
            <line x1="25" y1="12" x2="25" y2="26" stroke={INK} strokeWidth="2.2" />
            <line x1="33" y1="12" x2="33" y2="26" stroke={INK} strokeWidth="2.2" />
          </g>
        </svg>
      );

    case 'banana':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <path
            d="M36 9 C38 22 28 36 10 37 C17 31 26 24 29 11 Z"
            fill="#FFE135"
            stroke={INK}
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          <path
            d="M32 15 C31 23 25 30 16 33"
            fill="none"
            stroke="#FFF7B2"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          {/* Brown stem */}
          <path d="M33 10 L37 6" stroke="#6B3E16" strokeWidth="4.5" strokeLinecap="round" />
          <circle cx="10" cy="37" r="2.6" fill="#6B3E16" />
        </svg>
      );

    case 'holy':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          {/* Broad golden blade */}
          <path
            d="M40 8 L28 11 L15 24 L24 33 L37 20 Z"
            fill="#FFE46B"
            stroke={INK}
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          {/* Glowing cyan rune line */}
          <line x1="22" y1="26" x2="34" y2="14" stroke="#00E5D0" strokeWidth="3.2" strokeLinecap="round" />
          {/* Winged crossguard */}
          <path
            d="M9 19 L29 39 L23 41 L7 25 Z"
            fill="#FFB703"
            stroke={INK}
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <circle cx="19" cy="29" r="3.6" fill="#00E5D0" stroke={INK} strokeWidth="2.4" />
          <path d="M14 34 L8 40" stroke="#2D8CFF" strokeWidth="5.5" strokeLinecap="round" />
          <circle cx="8" cy="40" r="3.8" fill="#FFD233" stroke={INK} strokeWidth="2.8" />
        </svg>
      );
  }
};

export const CharacterIcon: React.FC<{
  id: Exclude<CharacterPresetId, 'custom'>;
  className?: string;
}> = ({ id, className = 'w-8 h-8' }) => {
  switch (id) {
    case 'higeoji':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          {/* Face */}
          <circle cx="24" cy="27" r="14" fill="#FFCF9E" stroke={INK} strokeWidth="3.2" />
          {/* Pirate hat */}
          <path d="M7 19 Q24 5 41 19 L37 22 L11 22 Z" fill="#23192D" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
          <rect x="11" y="18" width="26" height="4.5" fill="#FF3355" stroke={INK} strokeWidth="2" />
          <circle cx="24" cy="13.5" r="2.8" fill="#FFD233" />
          {/* Eyes & big mustache */}
          <circle cx="19" cy="26" r="2.3" fill={INK} />
          <circle cx="29" cy="26" r="2.3" fill={INK} />
          <path d="M13 33 Q19 28 24 31 Q29 28 35 33 Q29 36 24 33 Q19 36 13 33 Z" fill={INK} />
        </svg>
      );

    case 'shachiku_cat':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          {/* Cat ears */}
          <polygon points="10,20 14,7 22,16" fill="#F3F1EB" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
          <polygon points="38,20 34,7 26,16" fill="#F3F1EB" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
          <circle cx="24" cy="27" r="14" fill="#F3F1EB" stroke={INK} strokeWidth="3.2" />
          {/* Deadpan half-lidded eyes */}
          <line x1="15" y1="25" x2="22" y2="25" stroke={INK} strokeWidth="3" strokeLinecap="round" />
          <line x1="26" y1="25" x2="33" y2="25" stroke={INK} strokeWidth="3" strokeLinecap="round" />
          <circle cx="18.5" cy="27" r="1.6" fill={INK} />
          <circle cx="29.5" cy="27" r="1.6" fill={INK} />
          {/* Cat mouth + red tie */}
          <path d="M20 33 Q22 35 24 32 Q26 35 28 33" fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
          <polygon points="24,38 21,45 24,47 27,45" fill="#FF3355" stroke={INK} strokeWidth="2" />
        </svg>
      );

    case 'alien_tako':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          {/* Antennae */}
          <path d="M17 15 L12 8 M31 15 L36 8" stroke={INK} strokeWidth="3.2" strokeLinecap="round" />
          <circle cx="12" cy="8" r="3.5" fill="#FF3355" stroke={INK} strokeWidth="2.5" />
          <circle cx="36" cy="8" r="3.5" fill="#FF3355" stroke={INK} strokeWidth="2.5" />
          <circle cx="24" cy="27" r="14" fill="#64F0DC" stroke={INK} strokeWidth="3.2" />
          {/* Big alien eyes */}
          <ellipse cx="18.5" cy="26" rx="4" ry="5.5" transform="rotate(-12 18.5 26)" fill={INK} />
          <ellipse cx="29.5" cy="26" rx="4" ry="5.5" transform="rotate(12 29.5 26)" fill={INK} />
          <circle cx="17.5" cy="24" r="1.5" fill="#FFFFFF" />
          <circle cx="28.5" cy="24" r="1.5" fill="#FFFFFF" />
          <path d="M20 34 Q24 37 28 34" fill="none" stroke={INK} strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      );

    case 'moai':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <path
            d="M14 10 L34 10 L37 35 L31 42 L17 42 L11 35 Z"
            fill="#A8B2BD"
            stroke={INK}
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          {/* Heavy brow & chiseled nose */}
          <rect x="13" y="15" width="22" height="5" rx="2" fill="#7D8894" stroke={INK} strokeWidth="2.5" />
          <polygon points="22,19 26,19 28,31 20,31" fill="#8C97A4" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
          <line x1="18" y1="36" x2="30" y2="36" stroke={INK} strokeWidth="3" strokeLinecap="round" />
        </svg>
      );

    case 'okome':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          {/* Riceball head */}
          <path
            d="M24 9 C33 9 40 24 38 35 C37 40 31 41 24 41 C17 41 11 40 10 35 C8 24 15 9 24 9 Z"
            fill="#FFFFFF"
            stroke={INK}
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          {/* Red hachimaki headband */}
          <path d="M14 19 Q24 16 34 19" stroke="#FF3355" strokeWidth="4.5" strokeLinecap="round" />
          {/* Seaweed bottom */}
          <path d="M15 34 L33 34 L32 41 L16 41 Z" fill="#1D2B24" stroke={INK} strokeWidth="2.5" />
          <circle cx="19" cy="26" r="2.3" fill={INK} />
          <circle cx="29" cy="26" r="2.3" fill={INK} />
          <path d="M21 30 Q24 33 27 30" fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );
  }
};

export const BombIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
    <path d="M19 8 C22 4 26 5 27 8" fill="none" stroke={INK} strokeWidth="2.8" strokeLinecap="round" />
    <circle cx="27" cy="8" r="3" fill="#FFD233" stroke="#FF3355" strokeWidth="1.5" />
    <circle cx="14" cy="19" r="10" fill="#2B2438" stroke={INK} strokeWidth="3" />
    <circle cx="11" cy="15.5" r="2.4" fill="#FFFFFF" opacity="0.7" />
  </svg>
);

export const FlameBadgeIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
    <path
      d="M16 3 C21 10 26 14 25 21 C24 26 20 29 16 29 C11 29 7 25 7 20 C7 15 10 12 12 10 C12 13 13 14 14 14 C13 10 14 6 16 3 Z"
      fill="#FF4D2E"
      stroke={INK}
      strokeWidth="2.6"
      strokeLinejoin="round"
    />
    <path
      d="M16 14 C19 18 20 21 19 24 C18 26 14 26 13 24 C12 21 14 17 16 14 Z"
      fill="#FFD233"
    />
  </svg>
);

export const BoomStarIcon: React.FC<IconProps> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
    <polygon
      points="20,2 25,12 37,8 30,19 38,28 26,28 24,38 17,29 6,34 11,22 2,16 14,14"
      fill="#FFD233"
      stroke={INK}
      strokeWidth="3"
      strokeLinejoin="round"
    />
    <polygon
      points="20,10 23,16 30,15 25,21 29,27 22,25 20,31 17,25 11,27 15,21 10,15 17,16"
      fill="#FF3355"
    />
  </svg>
);

export const CrownBadgeIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 36 32" className={className} aria-hidden="true">
    <path
      d="M4 25 L2 9 L12 16 L18 5 L24 16 L34 9 L32 25 Z"
      fill="#FFD233"
      stroke={INK}
      strokeWidth="3"
      strokeLinejoin="round"
    />
    <circle cx="18" cy="19" r="2.6" fill="#FF3355" stroke={INK} strokeWidth="1.6" />
  </svg>
);

export const HoleRingIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
    <rect x="4" y="8" width="24" height="16" rx="8" fill="#2B1B12" stroke={INK} strokeWidth="3" />
    <rect x="8" y="12" width="16" height="8" rx="4" fill="#FFD233" />
  </svg>
);
