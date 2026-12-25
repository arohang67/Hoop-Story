import React, { useMemo, useState } from 'react';
import { Play, X } from 'lucide-react';
import {
  computeDefenseStat,
  getCharacterById,
  POSITION_ORDER,
} from '../game/characters';
import { COSMETIC_CATALOG } from '../game/cosmetics';
import type {
  CharacterId,
  CharacterPosition,
  PlayerCosmetics,
  ShopState,
} from '../game/types';
import { CharacterBodyPreview } from './CharacterBodyPreview';

interface TwoPlayerSelectModalProps {
  shop: ShopState;
  initialP1: CharacterId;
  initialP2: CharacterId;
  onConfirm: (p1Char: CharacterId, p2Char: CharacterId) => void;
  onCancel: () => void;
}

type PosFilter = 'all' | CharacterPosition;

export const TwoPlayerSelectModal: React.FC<TwoPlayerSelectModalProps> = ({
  shop,
  initialP1,
  initialP2,
  onConfirm,
  onCancel,
}) => {
  const ownedCharacters = useMemo(() => {
    const ownedSet = new Set(shop.ownedIds);
    return COSMETIC_CATALOG.filter(
      (item) => item.category === 'character' && ownedSet.has(item.id),
    ).map((item) => getCharacterById(item.id as CharacterId));
  }, [shop.ownedIds]);

  const [p1Id, setP1Id] = useState<CharacterId>(
    ownedCharacters.some((c) => c.id === initialP1) ? initialP1 : 'char_custom',
  );
  const [p2Id, setP2Id] = useState<CharacterId>(
    ownedCharacters.some((c) => c.id === initialP2) ? initialP2 : 'char_custom',
  );
  const [activeSlot, setActiveSlot] = useState<'p1' | 'p2'>('p1');
  const [posFilter, setPosFilter] = useState<PosFilter>('all');

  const filteredStars = useMemo(() => {
    if (posFilter === 'all') return ownedCharacters;
    return ownedCharacters.filter((c) => c.position === posFilter);
  }, [ownedCharacters, posFilter]);

  const p1Char = getCharacterById(p1Id);
  const p2Char = getCharacterById(p2Id);

  const p1Cosmetics: PlayerCosmetics = { ...shop.equipped, character: p1Id };
  const p2Cosmetics: PlayerCosmetics = { ...shop.equipped, character: p2Id, headgear: 'headband' };

  const handlePick = (charId: CharacterId) => {
    if (activeSlot === 'p1') {
      setP1Id(charId);
      setActiveSlot('p2');
    } else {
      setP2Id(charId);
    }
  };

  return (
    <div
      data-testid="two-player-select-modal"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-3"
    >
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border-2 border-amber-400/70 bg-[#0d121a] text-white shadow-[0_24px_70px_rgba(0,0,0,0.95)]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 bg-[#131a26] px-4 py-2.5">
          <div>
            <h2 className="font-pixel text-xs sm:text-sm tracking-widest text-amber-300">
              2-PLAYER MATCHUP
            </h2>
            <p className="mt-0.5 text-[11px] text-slate-300">
              Pick from your unlocked roster for Player 1 and Player 2.
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Cancel 2P Select"
            className="flex h-8 w-8 items-center justify-center rounded border border-white/20 bg-slate-900 text-slate-300 hover:border-amber-400 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Side-by-Side P1 vs P2 Preview */}
        <div className="grid grid-cols-2 gap-3 border-b border-white/10 bg-[#0a0f18] p-3">
          {[
            {
              slot: 'p1' as const,
              label: 'PLAYER 1 (BLUE)',
              keys: 'W Jump/Shoot · A/D Lean · S Skill',
              char: p1Char,
              cosmetics: p1Cosmetics,
              accent: 'border-sky-400 bg-sky-950/35',
            },
            {
              slot: 'p2' as const,
              label: 'PLAYER 2 (RED)',
              keys: 'UP Jump/Shoot · LEFT/RIGHT Lean · DOWN Skill',
              char: p2Char,
              cosmetics: p2Cosmetics,
              accent: 'border-rose-400 bg-rose-950/35',
            },
          ].map((side) => {
            const isActive = activeSlot === side.slot;
            return (
              <button
                key={side.slot}
                type="button"
                data-testid={`select-slot-${side.slot}`}
                onClick={() => setActiveSlot(side.slot)}
                className={`flex flex-col sm:flex-row items-center gap-3 rounded-lg border-2 p-2.5 text-left transition-all cursor-pointer ${
                  isActive
                    ? side.accent
                    : 'border-white/15 bg-slate-900/60 hover:border-white/35'
                }`}
              >
                <div className="w-28 shrink-0">
                  <CharacterBodyPreview equipped={side.cosmetics} compact />
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-pixel text-[9px] text-amber-300">{side.label}</span>
                    {isActive && (
                      <span className="rounded bg-amber-400 px-1.5 py-0.5 text-[8px] font-black text-slate-950">
                        PICKING
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] font-semibold text-slate-300">{side.keys}</div>
                  <div className="flex flex-wrap gap-1 pt-0.5 font-mono text-[9px] font-bold">
                    <span className="rounded bg-black/50 px-1.5 py-0.5 text-emerald-300">
                      SHT {side.char.stats.sht >= 0 ? `+${side.char.stats.sht}` : side.char.stats.sht}%
                    </span>
                    <span className="rounded bg-black/50 px-1.5 py-0.5 text-sky-300">
                      ARC {side.char.stats.arc >= 0 ? `+${side.char.stats.arc}` : side.char.stats.arc}
                    </span>
                    <span className="rounded bg-black/50 px-1.5 py-0.5 text-amber-300">
                      DEF {computeDefenseStat(side.char.stats) >= 0 ? `+${computeDefenseStat(side.char.stats)}` : computeDefenseStat(side.char.stats)}%
                    </span>
                  </div>
                  <div className="truncate text-[10px] text-sky-200/90">
                    Skill: {side.char.abilityName}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Position Filter Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#121925] px-4 py-2">
          <span className="text-[11px] font-bold text-slate-300">
            Choosing for{' '}
            <span className={activeSlot === 'p1' ? 'text-sky-300' : 'text-rose-300'}>
              {activeSlot === 'p1' ? 'PLAYER 1' : 'PLAYER 2'}
            </span>{' '}
            ({ownedCharacters.length} unlocked)
          </span>
          <div className="flex items-center gap-1">
            {(['all', ...POSITION_ORDER] as PosFilter[]).map((pos) => (
              <button
                key={pos}
                type="button"
                onClick={() => setPosFilter(pos)}
                className={`rounded border px-2 py-0.5 text-[10px] font-bold cursor-pointer ${
                  posFilter === pos
                    ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                    : 'border-white/15 bg-slate-900 text-slate-400 hover:text-white'
                }`}
              >
                {pos === 'all' ? 'ALL' : pos}
              </button>
            ))}
          </div>
        </div>

        {/* Owned Character Grid */}
        <div className="min-h-0 flex-1 overflow-y-auto p-3">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
            {filteredStars.map((star) => {
              const isP1 = p1Id === star.id;
              const isP2 = p2Id === star.id;
              return (
                <button
                  key={star.id}
                  type="button"
                  data-testid={`p2-roster-pick-${star.id}`}
                  onClick={() => handlePick(star.id)}
                  className={`relative flex items-center justify-between rounded-lg border-2 px-2.5 py-2 text-left transition-all cursor-pointer ${
                    isP1 && isP2
                      ? 'border-amber-400 bg-amber-950/35'
                      : isP1
                        ? 'border-sky-400 bg-sky-950/35'
                        : isP2
                          ? 'border-rose-400 bg-rose-950/35'
                          : 'border-white/15 bg-slate-900/70 hover:border-amber-400/70'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="rounded bg-black/60 px-1 text-[8px] font-black text-amber-300">
                        {star.position}
                      </span>
                      <span className="truncate text-xs font-bold text-white">{star.name}</span>
                    </div>
                    <div className="mt-0.5 text-[10px] text-slate-400">
                      #{star.jerseyNumber} · {star.heightLabel}
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    {isP1 && (
                      <span className="rounded bg-sky-400 px-1.5 py-0.5 text-[8px] font-black text-slate-950">
                        P1
                      </span>
                    )}
                    {isP2 && (
                      <span className="rounded bg-rose-400 px-1.5 py-0.5 text-[8px] font-black text-slate-950">
                        P2
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Footer Confirm */}
        <div className="flex items-center justify-end gap-2 border-t border-white/10 bg-[#131a26] px-4 py-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="rounded border border-white/20 bg-slate-900 px-4 py-2 text-xs font-bold text-slate-300 hover:text-white cursor-pointer"
          >
            BACK
          </button>
          <button
            type="button"
            data-testid="two-player-tipoff-btn"
            onClick={() => onConfirm(p1Id, p2Id)}
            className="flex items-center gap-2 rounded border-2 border-amber-300 bg-amber-400 px-5 py-2 font-pixel text-[10px] text-slate-950 hover:bg-amber-300 cursor-pointer whitespace-nowrap"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            TIP OFF 2P
          </button>
        </div>
      </div>
    </div>
  );
};
