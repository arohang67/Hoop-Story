import React from 'react';
import { getCharacterById } from '../game/characters';
import type { CharacterId, CosmeticItem } from '../game/types';

export const ItemArtwork: React.FC<{
  item: CosmeticItem;
  sizeClass?: string;
}> = ({ item, sizeClass = 'h-14 w-14' }) => {
  if (item.category === 'character') {
    const ch = getCharacterById(item.id as CharacterId);
    return (
      <svg viewBox="0 0 64 64" className={sizeClass} aria-hidden="true">
        <defs>
          <linearGradient id={`jgrad-${ch.id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={ch.jerseyHex} />
            <stop offset="100%" stopColor={ch.shortsHex} />
          </linearGradient>
        </defs>
        <path
          d="M15 9 L24 9 Q32 18 40 9 L49 9 L55 24 L47 27 L47 57 L17 57 L17 27 L9 24 Z"
          fill={`url(#jgrad-${ch.id})`}
          stroke="#09090b"
          strokeWidth="3.2"
          strokeLinejoin="round"
        />
        <path
          d="M18 11 L24 11 Q32 20 40 11 L46 11"
          fill="none"
          stroke={ch.trimHex}
          strokeWidth="3"
          strokeLinecap="round"
        />
        <rect x="19" y="48" width="26" height="5" fill={ch.trimHex} opacity="0.9" />
        <text
          x="32"
          y="40"
          textAnchor="middle"
          fill="#09090b"
          fontSize="18"
          fontWeight="900"
          fontFamily="monospace"
          dx="1.5"
          dy="1.5"
        >
          {ch.jerseyNumber}
        </text>
        <text
          x="32"
          y="40"
          textAnchor="middle"
          fill={ch.numHex}
          fontSize="18"
          fontWeight="900"
          fontFamily="monospace"
        >
          {ch.jerseyNumber}
        </text>
      </svg>
    );
  }

  if (item.category === 'finishing') {
    return (
      <svg viewBox="0 0 64 64" className={sizeClass} aria-hidden="true">
        <polygon
          points="32,3 39,17 55,10 47,26 61,32 47,38 55,54 39,47 32,61 25,47 9,54 17,38 3,32 17,26 9,10 25,17"
          fill={item.swatchPrimary}
          stroke="#09090b"
          strokeWidth="2.8"
        />
        <circle
          cx="32"
          cy="32"
          r="14"
          fill={item.swatchSecondary}
          stroke={item.swatchAccent ?? '#ffffff'}
          strokeWidth="2.5"
        />
        <ellipse
          cx="32"
          cy="35"
          rx="11"
          ry="4.2"
          fill="none"
          stroke="#ffffff"
          strokeWidth="3.2"
        />
        <path
          d="M23 36 L26 48 M32 38 L32 49 M41 36 L38 48"
          stroke="#ffffff"
          strokeWidth="2"
          opacity="0.9"
        />
      </svg>
    );
  }

  if (item.category === 'effect') {
    return (
      <svg viewBox="0 0 64 64" className={sizeClass} aria-hidden="true">
        <polygon
          points="32,4 40,21 59,15 47,32 60,47 41,44 35,60 25,44 7,49 18,32 6,16 24,21"
          fill={item.swatchPrimary}
          stroke="#09090b"
          strokeWidth="2.8"
        />
        <polygon
          points="32,14 37,25 49,22 41,32 49,42 37,39 32,50 27,39 15,42 23,32 15,22 27,25"
          fill={item.swatchSecondary}
        />
        <circle cx="32" cy="32" r="7" fill={item.swatchAccent ?? '#ffffff'} />
      </svg>
    );
  }

  if (item.category === 'trail') {
    return (
      <svg viewBox="0 0 64 64" className={sizeClass} aria-hidden="true">
        <path
          d="M7 51 Q25 42 54 14"
          fill="none"
          stroke="#09090b"
          strokeWidth="16"
          strokeLinecap="round"
        />
        <path
          d="M7 51 Q25 42 54 14"
          fill="none"
          stroke={item.swatchPrimary}
          strokeWidth="11"
          strokeLinecap="round"
        />
        <path
          d="M11 49 Q28 40 53 15"
          fill="none"
          stroke={item.swatchSecondary}
          strokeWidth="5.5"
          strokeLinecap="round"
        />
        <circle
          cx="51"
          cy="15"
          r="9"
          fill={item.swatchAccent ?? '#ffffff'}
          stroke="#09090b"
          strokeWidth="2.5"
        />
      </svg>
    );
  }

  if (item.category === 'dunk') {
    return (
      <svg viewBox="0 0 64 64" className={sizeClass} aria-hidden="true">
        <circle
          cx="32"
          cy="32"
          r="25"
          fill={item.swatchPrimary}
          stroke="#09090b"
          strokeWidth="3"
        />
        <path
          d="M16 42 Q28 12 48 22"
          fill="none"
          stroke={item.swatchSecondary}
          strokeWidth="5"
          strokeLinecap="round"
        />
        <polygon points="48,14 55,24 44,27" fill={item.swatchSecondary} />
        <circle
          cx="45"
          cy="24"
          r="8"
          fill="#ea580c"
          stroke="#09090b"
          strokeWidth="2.5"
        />
        <path d="M16 48 L48 48" stroke="#ffffff" strokeWidth="3.5" strokeLinecap="round" />
      </svg>
    );
  }

  if (item.category === 'headgear') {
    return (
      <svg viewBox="0 0 64 64" className={sizeClass} aria-hidden="true">
        {item.id === 'crown' ? (
          <path
            d="M10 46 L14 18 L24 30 L32 14 L40 30 L50 18 L54 46 Z"
            fill={item.swatchPrimary}
            stroke="#09090b"
            strokeWidth="3"
            strokeLinejoin="round"
          />
        ) : item.id === 'afro' ? (
          <circle
            cx="32"
            cy="32"
            r="22"
            fill={item.swatchPrimary}
            stroke="#09090b"
            strokeWidth="3.5"
          />
        ) : item.id === 'cap' ? (
          <>
            <path
              d="M14 38 C14 18 50 18 50 38 Z"
              fill={item.swatchPrimary}
              stroke="#09090b"
              strokeWidth="3"
            />
            <rect
              x="12"
              y="35"
              width="44"
              height="8"
              rx="3"
              fill={item.swatchSecondary}
              stroke="#09090b"
              strokeWidth="3"
            />
          </>
        ) : item.id === 'goggles' ? (
          <>
            <rect x="6" y="27" width="52" height="8" fill="#18181b" />
            <circle cx="23" cy="31" r="10" fill={item.swatchPrimary} stroke="#09090b" strokeWidth="3" />
            <circle cx="41" cy="31" r="10" fill={item.swatchPrimary} stroke="#09090b" strokeWidth="3" />
          </>
        ) : (
          <rect
            x="10"
            y="24"
            width="44"
            height="16"
            rx="4"
            fill={item.swatchPrimary}
            stroke="#09090b"
            strokeWidth="3"
          />
        )}
      </svg>
    );
  }

  if (item.category === 'sneaker') {
    return (
      <svg viewBox="0 0 64 64" className={sizeClass} aria-hidden="true">
        <path
          d="M10 42 L14 20 L26 20 L34 32 L54 34 L54 46 L10 46 Z"
          fill={item.swatchPrimary}
          stroke="#09090b"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <rect x="10" y="42" width="44" height="6" fill={item.swatchSecondary} stroke="#09090b" strokeWidth="2" />
        <path d="M22 26 L31 35" stroke={item.swatchAccent ?? item.swatchSecondary} strokeWidth="3.5" />
      </svg>
    );
  }

  // Basketball skin
  return (
    <svg viewBox="0 0 64 64" className={sizeClass} aria-hidden="true">
      <circle cx="32" cy="32" r="24" fill={item.swatchPrimary} stroke="#09090b" strokeWidth="3.2" />
      <path d="M8 32 L56 32" stroke={item.swatchSecondary} strokeWidth="2.8" />
      <path d="M32 8 L32 56" stroke={item.swatchSecondary} strokeWidth="2.8" />
      <path d="M16 14 Q28 32 16 50" fill="none" stroke={item.swatchSecondary} strokeWidth="2.5" />
      <path d="M48 14 Q36 32 48 50" fill="none" stroke={item.swatchSecondary} strokeWidth="2.5" />
    </svg>
  );
};
