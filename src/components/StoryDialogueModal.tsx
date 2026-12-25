import React, { useEffect, useState } from 'react';
import { ChevronRight, FastForward } from 'lucide-react';
import { getCharacterById } from '../game/characters';
import { ARENAS } from '../game/modifiers';
import { STORY_TARGET_SCORE } from '../game/story';
import type { ShopState, StoryStageNode } from '../game/types';
import { CharacterBodyPreview } from './CharacterBodyPreview';

interface StoryDialogueModalProps {
  stage: StoryStageNode;
  shop: ShopState;
  onStartBattle: () => void;
  onBackToMap: () => void;
}

export const StoryDialogueModal: React.FC<StoryDialogueModalProps> = ({
  stage,
  shop,
  onStartBattle,
  onBackToMap,
}) => {
  const [lineIdx, setLineIdx] = useState(0);
  const [visibleChars, setVisibleChars] = useState(0);

  const lines = stage.dialogue;
  const currentLine = lines[lineIdx] ?? null;
  const playerChar = getCharacterById(shop.equipped.character);
  const rivalChar = getCharacterById(stage.rivalId);
  const venue = ARENAS[stage.arenaId];

  useEffect(() => {
    setLineIdx(0);
    setVisibleChars(0);
  }, [stage.id]);

  useEffect(() => {
    if (!currentLine) return;
    if (visibleChars >= currentLine.text.length) return;
    const timer = window.setTimeout(() => {
      setVisibleChars((c) => Math.min(currentLine.text.length, c + 2));
    }, 18);
    return () => window.clearTimeout(timer);
  }, [currentLine, visibleChars]);

  const handleAdvance = () => {
    if (!currentLine) {
      onStartBattle();
      return;
    }
    if (visibleChars < currentLine.text.length) {
      setVisibleChars(currentLine.text.length);
      return;
    }
    if (lineIdx + 1 < lines.length) {
      setLineIdx((i) => i + 1);
      setVisibleChars(0);
    } else {
      onStartBattle();
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        handleAdvance();
      } else if (e.code === 'Escape') {
        e.preventDefault();
        onBackToMap();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const isPlayerSpeaking = currentLine?.speaker === 'player';
  const isRivalSpeaking = currentLine?.speaker === 'rival';
  const speakerName = isPlayerSpeaking ? playerChar.name : rivalChar.name;
  const isLastLine = lineIdx >= lines.length - 1;
  const shownText = currentLine ? currentLine.text.slice(0, visibleChars) : '';

  return (
    <div
      data-testid="story-dialogue-modal"
      className="fixed inset-0 z-40 flex flex-col justify-between pointer-events-auto bg-gradient-to-b from-black/55 via-transparent to-black/80 p-3 sm:p-5"
    >
      {/* Top Venue & Stage Strip (Leaves Live 3D Arena Visible in Center) */}
      <div className="flex items-center justify-between gap-2">
        <div className="border-2 border-white bg-[#090d16]/92 px-3 py-1.5 pixel-box">
          <div className="font-pixel text-[10px] text-[#fde047]">
            STAGE {stage.code} · {stage.title}
          </div>
          <div className="font-arcade text-[11px] text-slate-200">
            {venue.name.toUpperCase()} · FIRST TO {STORY_TARGET_SCORE}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            data-testid="dialogue-back-btn"
            onClick={onBackToMap}
            className="border-2 border-white/60 bg-[#141a2b]/92 hover:bg-[#1f2942] px-2.5 py-1.5 font-pixel text-[10px] text-slate-200 cursor-pointer"
          >
            MAP
          </button>
          <button
            type="button"
            data-testid="dialogue-skip-btn"
            onClick={onStartBattle}
            className="flex items-center gap-1 border-2 border-[#fde047] bg-[#b45309] hover:bg-[#d97706] px-3 py-1.5 font-pixel text-[10px] text-[#fef08a] cursor-pointer pixel-box"
          >
            <FastForward className="h-3.5 w-3.5" />
            <span>SKIP TO TIP-OFF</span>
          </button>
        </div>
      </div>

      {/* Bottom Classic RPG Character Portraits + Pixel Textbox */}
      <div className="mx-auto w-full max-w-[920px]">
        {/* Dual Speaking Portraits */}
        <div className="flex items-end justify-between px-4 sm:px-8 -mb-3">
          <div
            className={`transition-all duration-150 ${
              isPlayerSpeaking
                ? 'scale-105 opacity-100 drop-shadow-[0_0_16px_rgba(56,189,248,0.6)]'
                : 'scale-90 opacity-55'
            }`}
          >
            <div className="mb-1 text-center font-pixel text-[9px] text-sky-300 pixel-shadow">
              {playerChar.name.toUpperCase()}
            </div>
            <CharacterBodyPreview equipped={shop.equipped} hideCaption />
          </div>

          <div
            className={`transition-all duration-150 ${
              isRivalSpeaking
                ? 'scale-105 opacity-100 drop-shadow-[0_0_16px_rgba(248,113,113,0.65)]'
                : 'scale-90 opacity-55'
            }`}
          >
            <div className="mb-1 text-center font-pixel text-[9px] text-rose-300 pixel-shadow">
              {rivalChar.name.toUpperCase()}
            </div>
            <div className="-scale-x-100">
              <CharacterBodyPreview
                equipped={{ ...shop.equipped, character: rivalChar.id }}
                hideCaption
              />
            </div>
          </div>
        </div>

        {/* Classic RPG Dialogue Box */}
        <div
          onClick={handleAdvance}
          className="relative cursor-pointer border-4 border-white bg-[#070b16]/96 p-4 sm:p-5 shadow-[0_10px_0_#000]"
        >
          {/* Speaker Nameplate */}
          <div
            className={`absolute -top-4 left-4 border-2 border-white px-3 py-0.5 font-pixel text-xs tracking-wide shadow-[3px_3px_0_#000] ${
              isPlayerSpeaking ? 'bg-[#1d4ed8] text-white' : 'bg-[#b91c1c] text-[#fef08a]'
            }`}
          >
            {speakerName.toUpperCase()}
          </div>

          <p
            data-testid="dialogue-text"
            className="mt-1 min-h-[60px] font-pixel text-sm sm:text-base leading-relaxed text-white"
          >
            {shownText}
          </p>

          <div className="mt-3 flex items-center justify-between border-t border-white/15 pt-2">
            <span className="font-arcade text-xs text-slate-400">
              LINE {Math.min(lineIdx + 1, lines.length)} / {Math.max(1, lines.length)} · SPACE / CLICK
            </span>
            <button
              type="button"
              data-testid="dialogue-next-btn"
              onClick={(e) => {
                e.stopPropagation();
                handleAdvance();
              }}
              className="flex items-center gap-1 border-2 border-white bg-[#2563eb] hover:bg-[#3b82f6] px-3 py-1 font-pixel text-[11px] text-white cursor-pointer"
            >
              <span>
                {isLastLine && visibleChars >= (currentLine?.text.length ?? 0)
                  ? 'TIP-OFF'
                  : 'NEXT'}
              </span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
