import React, { useEffect, useRef } from 'react';
import { getCharacterById } from '../game/characters';
import { getCosmeticItem } from '../game/cosmetics';
import type { PlayerCosmetics, SneakerCosmeticId } from '../game/types';

function hexNumToCss(n: number): string {
  return `#${n.toString(16).padStart(6, '0')}`;
}

function shadeHex(hex: string, factor: number): string {
  const clean = hex.replace('#', '');
  const r = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(0, 2), 16) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(2, 4), 16) * factor)));
  const b = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(4, 6), 16) * factor)));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

const SNEAKER_HEX: Record<SneakerCosmeticId, { main: string; trim: string }> = {
  retro_white: { main: '#f8fafc', trim: '#ef4444' },
  bred_1s: { main: '#18181b', trim: '#dc2626' },
  neon_volt: { main: '#a3e635', trim: '#0f172a' },
  gold_shimmer: { main: '#f59e0b', trim: '#fef08a' },
};

const GRID_W = 30;
const GRID_H = 38;

/**
 * Pixelated Bobblehead Character Renderer for Inventory, Lottery, and 2P Select.
 * Matches the oversized bobblehead + compact athletic jersey silhouette on a crisp integer pixel grid.
 */
export const CharacterBodyPreview: React.FC<{
  equipped: PlayerCosmetics;
  highlightSlot?: string | null;
  compact?: boolean;
  hideCaption?: boolean;
}> = ({ equipped, compact = false, hideCaption = false }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const star = getCharacterById(equipped.character);
  const ballItem = getCosmeticItem(equipped.ball);
  const finItem = getCosmeticItem(equipped.finishing);
  const fxItem = getCosmeticItem(equipped.effect);
  const trailItem = getCosmeticItem(equipped.trail);

  const skinCss = hexNumToCss(star.skinHex);
  const skinDark = shadeHex(skinCss, 0.78);
  const hairCss = hexNumToCss(star.hairHex);
  const hairLight = shadeHex(hairCss, 1.35);
  const bandCss = hexNumToCss(star.bandHex);
  const jerseyCss = star.jerseyHex;
  const jerseyDark = shadeHex(jerseyCss, 0.74);
  const shortsCss = star.shortsHex;
  const ballMain = ballItem.swatchPrimary;
  const ballShade = shadeHex(ballMain, 0.72);
  const ballHi = ballItem.swatchAccent ?? ballItem.swatchSecondary;

  const sneakerStyle =
    equipped.sneaker === 'retro_white'
      ? { main: hexNumToCss(star.sneakerHex), trim: star.trimHex }
      : SNEAKER_HEX[equipped.sneaker];

  const showIntrinsicAfro = equipped.character !== 'char_custom' && star.hairStyle === 'afro';
  const showIntrinsicGoggles = equipped.character !== 'char_custom' && star.hairStyle === 'goggles';
  const showIntrinsicHeadband =
    equipped.character !== 'char_custom' && star.hairStyle === 'headband_beard';

  const activeHeadgear =
    equipped.character === 'char_custom'
      ? equipped.headgear
      : equipped.headgear !== 'headband'
        ? equipped.headgear
        : showIntrinsicAfro
          ? 'afro'
          : showIntrinsicGoggles
            ? 'goggles'
            : showIntrinsicHeadband
              ? 'headband'
              : 'none';

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, GRID_W, GRID_H);

    const px = (x: number, y: number, w: number, h: number, color: string) => {
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    };

    const BLK = '#09090b';

    // Bobblehead wooden collector pedestal base
    px(6, 33, 18, 4, BLK);
    px(7, 34, 16, 2, '#b45309');
    px(8, 33, 14, 1, '#f59e0b');
    px(9, 34, 12, 1, '#d97706');

    // Subtle pixel aura sparkles matching equipped FX & Trail
    px(3, 24, 2, 2, trailItem.swatchPrimary);
    px(25, 16, 2, 2, trailItem.swatchSecondary);
    px(24, 10, 2, 2, finItem.swatchPrimary);
    px(4, 13, 1, 1, fxItem.swatchPrimary);

    // 1. Pixel Sneakers planted on bobblehead pedestal
    px(9, 30, 5, 3, BLK);
    px(10, 30, 3, 1, sneakerStyle.trim);
    px(10, 31, 3, 1, sneakerStyle.main);

    px(16, 30, 5, 3, BLK);
    px(17, 30, 3, 1, sneakerStyle.trim);
    px(17, 31, 3, 1, sneakerStyle.main);

    // 2. Compact legs
    px(10, 27, 4, 3, BLK);
    px(11, 27, 2, 3, '#272736');
    px(16, 27, 4, 3, BLK);
    px(17, 27, 2, 3, '#272736');

    // 3. Compact Pixel Shorts
    px(10, 24, 10, 4, BLK);
    px(11, 24, 8, 3, shortsCss);
    px(11, 24, 1, 3, star.trimHex);

    // 4. Compact Athletic Jersey Torso
    px(10, 18, 10, 6, BLK);
    px(11, 19, 8, 5, jerseyCss);
    px(11, 19, 2, 5, jerseyDark);
    px(12, 19, 6, 1, star.trimHex);
    // Tiny center jersey number mark
    px(14, 21, 2, 2, star.numHex);

    // Left bent arm
    px(8, 19, 3, 5, BLK);
    px(9, 20, 2, 3, skinCss);
    px(9, 22, 2, 1, bandCss);

    // Palmed pixel basketball held at right side
    px(17, 19, 7, 6, BLK);
    px(18, 20, 5, 4, ballMain);
    px(18, 20, 2, 2, ballHi);
    px(21, 22, 2, 2, ballShade);

    // Neck peg connector
    px(13, 16, 4, 3, BLK);
    px(14, 17, 2, 2, skinDark);

    // 5. OVERSIZED PIXELATED BOBBLEHEAD (16x13 chunky block!)
    const hy = 5;
    px(7, hy, 16, 12, BLK);
    px(8, hy + 1, 14, 10, skinCss);
    px(8, hy + 1, 2, 10, skinDark);
    // Ears on both sides (bobblehead charm!)
    px(6, hy + 4, 2, 3, BLK);
    px(7, hy + 5, 1, 2, skinDark);
    px(22, hy + 4, 2, 3, BLK);
    px(22, hy + 5, 1, 2, skinCss);

    // Expressive Bobblehead Eyes
    px(10, hy + 4, 4, 2, '#ffffff');
    px(12, hy + 4, 2, 2, BLK);
    px(17, hy + 4, 4, 2, '#ffffff');
    px(19, hy + 4, 2, 2, BLK);
    // Expressive Brows
    px(10, hy + 3, 4, 1, BLK);
    px(17, hy + 3, 4, 1, BLK);
    // Nose & Big Bobblehead Grin
    px(15, hy + 6, 2, 1, skinDark);
    px(12, hy + 8, 7, 2, BLK);
    px(13, hy + 8, 5, 1, '#ffffff');

    // 6. Beard / Goatee
    if (star.hairStyle === 'headband_beard' || star.hairStyle === 'mullet_stache') {
      px(8, hy + 7, 14, 4, hairCss);
      px(12, hy + 8, 7, 1, '#ffffff');
      px(9, hy + 11, 12, 1, BLK);
    } else if (star.hairStyle === 'goatee') {
      px(12, hy + 9, 7, 2, hairCss);
    }

    // 7. Hair Styles
    if (activeHeadgear === 'afro') {
      px(5, hy - 4, 20, 7, BLK);
      px(6, hy - 3, 18, 5, '#18181b');
      px(9, hy - 2, 4, 1, '#3f3f46');
    } else if (star.hairStyle !== 'bald') {
      px(7, hy - 2, 16, 4, BLK);
      px(8, hy - 1, 14, 2, hairCss);
      if (
        star.hairStyle === 'tall_fade' ||
        star.hairStyle === 'fluffy' ||
        star.hairStyle === 'braids' ||
        star.hairStyle === 'dyed_worm'
      ) {
        px(8, hy - 4, 14, 3, BLK);
        px(9, hy - 3, 12, 2, hairCss);
        px(10, hy - 4, 2, 1, hairLight);
        px(15, hy - 4, 2, 1, hairCss);
        px(19, hy - 4, 2, 1, hairLight);
      }
    }

    // 8. Headgear pixels
    if (activeHeadgear === 'headband') {
      px(7, hy + 1, 16, 2, BLK);
      px(8, hy + 1, 14, 1, bandCss);
      px(11, hy + 1, 8, 1, '#ffffff');
    } else if (activeHeadgear === 'crown') {
      px(8, hy - 4, 14, 5, BLK);
      px(9, hy - 2, 12, 2, '#facc15');
      px(9, hy - 4, 2, 2, '#facc15');
      px(14, hy - 4, 2, 2, '#fef08a');
      px(19, hy - 4, 2, 2, '#facc15');
      px(14, hy - 1, 2, 1, '#dc2626');
    } else if (activeHeadgear === 'cap') {
      px(7, hy - 3, 16, 4, BLK);
      px(8, hy - 2, 14, 2, '#2563eb');
      px(4, hy, 6, 1, '#facc15');
    } else if (activeHeadgear === 'goggles') {
      px(7, hy + 3, 16, 4, BLK);
      px(9, hy + 4, 5, 2, '#38bdf8');
      px(16, hy + 4, 5, 2, '#38bdf8');
      px(10, hy + 4, 1, 1, '#e0f2fe');
      px(17, hy + 4, 1, 1, '#e0f2fe');
    }
  }, [
    star,
    skinCss,
    skinDark,
    hairCss,
    hairLight,
    bandCss,
    jerseyCss,
    jerseyDark,
    shortsCss,
    ballMain,
    ballShade,
    ballHi,
    sneakerStyle.main,
    sneakerStyle.trim,
    activeHeadgear,
    finItem.swatchPrimary,
    fxItem.swatchPrimary,
    trailItem.swatchPrimary,
    trailItem.swatchSecondary,
  ]);

  return (
    <div
      data-testid="inventory-character-preview"
      data-character-id={star.id}
      data-headgear-id={equipped.headgear}
      data-sneaker-id={equipped.sneaker}
      className="relative flex h-full w-full flex-col items-center justify-center select-none"
    >
      <canvas
        ref={canvasRef}
        width={GRID_W}
        height={GRID_H}
        aria-label={`Pixel bobblehead ${star.name}`}
        style={{ imageRendering: 'pixelated' }}
        className={
          compact
            ? 'h-[112px] w-[88px] drop-shadow-[0_8px_12px_rgba(0,0,0,0.85)]'
            : 'h-[168px] w-[132px] sm:h-[196px] sm:w-[155px] xl:h-[220px] xl:w-[174px] drop-shadow-[0_12px_18px_rgba(0,0,0,0.9)]'
        }
      />

      {!hideCaption && (
        <div className="mt-1 flex flex-col items-center text-center">
          <div className="flex items-center gap-1.5">
            <span className="rounded border border-amber-500/60 bg-amber-950/70 px-1.5 py-0.5 font-mono text-[9px] font-black text-amber-300">
              {star.position}
            </span>
            <span className="font-pixel text-[9px] sm:text-[10px] text-[#f5e7ce] tracking-wider">
              {star.name.toUpperCase()}
            </span>
          </div>
          <div className="mt-0.5 text-[10px] font-semibold text-amber-300/90">
            #{star.jerseyNumber} · {star.heightLabel} · {star.abilityCooldown}s CD
          </div>
        </div>
      )}
    </div>
  );
};
