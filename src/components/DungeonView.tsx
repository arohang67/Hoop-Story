import React from 'react';
import {
  ArrowLeft,
  Check,
  Coins,
  Flame,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Swords,
  Trophy,
} from 'lucide-react';
import { getCharacterById } from '../game/characters';
import { getCosmeticById, RARITY_STYLE } from '../game/cosmetics';
import { MODIFIERS } from '../game/modifiers';
import { getDungeonFloorConfig } from '../game/story';
import type {
  CharacterId,
  CosmeticItem,
  DungeonLootDrop,
  DungeonProgress,
  ShopState,
} from '../game/types';
import { CharacterBodyPreview } from './CharacterBodyPreview';
import { ItemArtwork } from './ItemArtwork';

interface DungeonViewProps {
  currentFloor: number;
  progress: DungeonProgress;
  shop: ShopState;
  victoryLoot: DungeonLootDrop | null;
  onStartFloor: (floor: number) => void;
  onResetRun: () => void;
  onEquipLootItem: (item: CosmeticItem) => void;
  onBack: () => void;
}

export const DungeonView: React.FC<DungeonViewProps> = ({
  currentFloor,
  progress,
  shop,
  victoryLoot,
  onStartFloor,
  onResetRun,
  onEquipLootItem,
  onBack,
}) => {
  const floorCfg = getDungeonFloorConfig(currentFloor);
  const rivalChar = getCharacterById(floorCfg.rivalId);
  const mod = MODIFIERS[floorCfg.modifierId];

  const droppedItem = victoryLoot?.itemId ? getCosmeticById(victoryLoot.itemId) : null;
  const droppedRarity = droppedItem ? RARITY_STYLE[droppedItem.rarity] : null;
  const droppedEquipped = droppedItem
    ? shop.equipped[droppedItem.category] === droppedItem.id
    : false;

  return (
    <div
      data-testid="dungeon-view"
      className="fixed inset-0 z-40 flex flex-col justify-between bg-[radial-gradient(circle_at_50%_20%,#2a121b_0%,#0c0910_68%)] text-white overflow-hidden"
    >
      {/* Top Bar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b-2 border-[#f97316]/60 bg-[#160c14] px-3 py-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            data-testid="dungeon-back-btn"
            onClick={onBack}
            className="flex items-center gap-1.5 border-2 border-white/50 bg-[#271822] hover:bg-[#3a2232] px-2.5 py-1.5 font-pixel text-[10px] text-white cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>MENU</span>
          </button>

          <div className="flex items-center gap-1.5 border-2 border-[#f97316] bg-[#2a120a] px-3 py-1">
            <Flame className="h-4 w-4 text-[#fb923c]" />
            <span className="font-pixel text-xs sm:text-sm text-[#fed7aa]">
              ENDLESS DUNGEON
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 border-2 border-amber-400/70 bg-[#1a1106] px-2.5 py-1 font-pixel text-[10px] text-amber-300">
            <Trophy className="h-3.5 w-3.5" />
            <span data-testid="dungeon-best-floor">BEST FLOOR {progress.bestFloor}</span>
          </div>

          <div className="flex items-center gap-1 border-2 border-amber-400 bg-[#1c1406] px-2.5 py-1">
            <Coins className="h-3.5 w-3.5 text-amber-400" />
            <span className="font-score text-sm text-amber-300">{shop.coins}C</span>
          </div>
        </div>
      </div>

      {/* Center Stage: Either Victory Loot Reveal OR Floor Entry Hub */}
      <div className="flex min-h-0 flex-1 items-center justify-center p-3 sm:p-5 overflow-y-auto">
        {victoryLoot ? (
          <div
            data-testid="dungeon-loot-reveal"
            className="w-full max-w-xl border-4 border-[#f97316] bg-[#140c16] p-4 sm:p-5 text-center shadow-[0_12px_40px_rgba(0,0,0,0.85)]"
          >
            <div className="inline-flex items-center gap-1.5 border border-emerald-400 bg-emerald-950/70 px-3 py-0.5 font-pixel text-[10px] text-emerald-300">
              <Sparkles className="h-3.5 w-3.5" />
              <span>FLOOR {victoryLoot.floor} CLEARED</span>
            </div>

            <h2 className="mt-2 font-pixel text-lg sm:text-xl text-[#fde047]">
              CHAMBER LOOT REWARD
            </h2>

            <div className="mt-3 flex items-center justify-center gap-3">
              <div className="border-2 border-amber-400 bg-[#1f1608] px-4 py-2">
                <div className="font-pixel text-[9px] text-amber-300">COINS WON</div>
                <div className="font-score text-lg text-amber-200">+{victoryLoot.coins}C</div>
              </div>
              {victoryLoot.isDuplicate && victoryLoot.duplicateRefund > 0 && (
                <div className="border-2 border-sky-400 bg-[#0b1b2b] px-4 py-2">
                  <div className="font-pixel text-[9px] text-sky-300">DUPE BONUS</div>
                  <div className="font-score text-lg text-sky-200">
                    +{victoryLoot.duplicateRefund}C
                  </div>
                </div>
              )}
            </div>

            {droppedItem && droppedRarity ? (
              <div
                data-testid="dungeon-loot-item"
                className={`mt-4 flex flex-col items-center border-2 p-4 ${droppedRarity.border} bg-[#1b1121]`}
              >
                <div className="flex items-center gap-2">
                  <span
                    className={`border px-2 py-0.5 font-pixel text-[9px] ${droppedRarity.border} ${droppedRarity.bg} ${droppedRarity.text}`}
                  >
                    {droppedRarity.label}
                  </span>
                  <span className="font-pixel text-[9px] text-slate-300">
                    {droppedItem.category.toUpperCase()}
                  </span>
                  {!victoryLoot.isDuplicate && (
                    <span className="bg-emerald-500/25 px-1.5 py-0.5 font-pixel text-[9px] text-emerald-300">
                      NEW UNLOCK
                    </span>
                  )}
                </div>

                <div className="my-2">
                  {droppedItem.category === 'character' ? (
                    <CharacterBodyPreview
                      equipped={{ ...shop.equipped, character: droppedItem.id as CharacterId }}
                      hideCaption
                    />
                  ) : (
                    <ItemArtwork item={droppedItem} sizeClass="h-20 w-20" />
                  )}
                </div>

                <div className="font-pixel text-sm text-white">
                  {droppedItem.name.toUpperCase()}
                </div>

                {!victoryLoot.isDuplicate && (
                  <button
                    type="button"
                    onClick={() => onEquipLootItem(droppedItem)}
                    className={`mt-2.5 flex items-center gap-1 border-2 px-4 py-1.5 font-pixel text-[10px] cursor-pointer ${
                      droppedEquipped
                        ? 'border-emerald-400 bg-emerald-950/70 text-emerald-200'
                        : 'border-amber-300 bg-amber-500 text-black hover:bg-amber-400'
                    }`}
                  >
                    {droppedEquipped ? (
                      <>
                        <Check className="h-3.5 w-3.5" /> EQUIPPED
                      </>
                    ) : (
                      'EQUIP NOW'
                    )}
                  </button>
                )}
              </div>
            ) : (
              <div className="mt-4 border-2 border-amber-500/50 bg-[#1d130b] p-3 font-pixel text-xs text-amber-200">
                TREASURE POUCH BONUS INCLUDED
              </div>
            )}

            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                data-testid="dungeon-next-floor-btn"
                onClick={() => onStartFloor(currentFloor)}
                className="flex items-center justify-center gap-1.5 border-2 border-white bg-[#ea580c] hover:bg-[#f97316] py-2.5 font-pixel text-xs text-white cursor-pointer pixel-box"
              >
                <Swords className="h-4 w-4" />
                <span>NEXT FLOOR ({currentFloor})</span>
              </button>
              <button
                type="button"
                data-testid="dungeon-exit-btn"
                onClick={onBack}
                className="border-2 border-white/50 bg-[#1f1624] hover:bg-[#2f2236] py-2.5 font-pixel text-xs text-slate-200 cursor-pointer"
              >
                EXIT DUNGEON
              </button>
            </div>
          </div>
        ) : (
          <div className="grid w-full max-w-3xl grid-cols-1 md:grid-cols-12 gap-4 border-4 border-[#f97316]/85 bg-[#140c16]/95 p-4 sm:p-5 shadow-[0_14px_45px_rgba(0,0,0,0.9)]">
            {/* Left: Current Floor Rival */}
            <div className="md:col-span-5 flex flex-col items-center justify-center border-2 border-white/15 bg-[#0c070f] p-4 text-center">
              <span
                className={`border px-2 py-0.5 font-pixel text-[10px] ${
                  floorCfg.isBossFloor
                    ? 'border-rose-400 bg-rose-950/80 text-rose-200'
                    : 'border-orange-400 bg-orange-950/70 text-orange-200'
                }`}
              >
                {floorCfg.isBossFloor ? 'WARDEN BOSS FLOOR' : 'CHAMBER DUEL'}
              </span>

              <div className="my-2">
                <CharacterBodyPreview
                  equipped={{ ...shop.equipped, character: rivalChar.id }}
                  hideCaption
                />
              </div>

              <div className="font-pixel text-sm text-white">{rivalChar.name.toUpperCase()}</div>
              <div className="mt-1 text-xs font-bold text-orange-200">
                {rivalChar.position} · {rivalChar.heightLabel} · {floorCfg.difficulty.toUpperCase()}
              </div>
              <div className="mt-1 text-[11px] text-rose-300">
                SKILL: {rivalChar.abilityName}
              </div>
            </div>

            {/* Right: Floor Details, Loot Table & Action */}
            <div className="md:col-span-7 flex flex-col justify-between gap-3">
              <div>
                <div className="font-pixel text-xs text-[#fb923c]">DUNGEON SANCTUM</div>
                <h2 className="mt-0.5 font-pixel text-xl sm:text-2xl text-white">
                  {floorCfg.title}
                </h2>
                <p className="mt-1 text-xs text-slate-300">
                  Climb endless stone chambers. Every 3rd floor spawns a Boss Warden with higher gear and rare character drop odds.
                </p>

                <div className="mt-3 grid grid-cols-2 gap-2">
                  <div className="border-2 border-white/15 bg-[#0c070f] p-2">
                    <div className="font-pixel text-[9px] text-slate-400">WIN CONDITION</div>
                    <div className="mt-0.5 font-pixel text-xs text-[#fde047]">
                      FIRST TO {floorCfg.targetScore}
                    </div>
                  </div>
                  <div className="border-2 border-white/15 bg-[#0c070f] p-2">
                    <div className="font-pixel text-[9px] text-slate-400">CHAMBER RULE</div>
                    <div className="mt-0.5 font-pixel text-xs text-sky-300">
                      {mod.name.toUpperCase()}
                    </div>
                  </div>
                  <div className="border-2 border-amber-500/50 bg-[#1c1208] p-2">
                    <div className="font-pixel text-[9px] text-amber-300">FLOOR PAYOUT</div>
                    <div className="mt-0.5 font-score text-sm text-amber-200">
                      +{floorCfg.coinReward}C
                    </div>
                  </div>
                  <div className="border-2 border-purple-500/50 bg-[#180c24] p-2">
                    <div className="font-pixel text-[9px] text-purple-300">LOOT ODDS</div>
                    <div className="mt-0.5 font-pixel text-[10px] text-purple-200">
                      {floorCfg.isBossFloor ? '24% STAR · 75% GEAR' : '8% STAR · 52% GEAR'}
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-white/15">
                <button
                  type="button"
                  data-testid="dungeon-enter-btn"
                  onClick={() => onStartFloor(currentFloor)}
                  className="flex w-full items-center justify-center gap-2 border-2 border-white bg-[#dc2626] hover:bg-[#ef4444] py-3 font-pixel text-xs sm:text-sm text-white cursor-pointer pixel-box"
                >
                  <ShieldAlert className="h-4 w-4" />
                  <span>ENTER FLOOR {currentFloor}</span>
                </button>

                {currentFloor > 1 && (
                  <button
                    type="button"
                    data-testid="dungeon-reset-btn"
                    onClick={onResetRun}
                    className="flex w-full items-center justify-center gap-1.5 border-2 border-white/30 bg-[#1f1524] hover:bg-[#2c1f33] py-2 font-pixel text-[10px] text-slate-300 cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>RESTART FROM FLOOR 1</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Status Strip */}
      <div className="flex shrink-0 items-center justify-between border-t-2 border-white/15 bg-[#120911] px-4 py-2 font-pixel text-[10px] text-slate-400">
        <span>TOTAL FLOORS CLEARED: {progress.totalFloorsCleared}</span>
        <span>DROPS: COINS · GEAR · TRAILS · DUNKS · RARE STARS</span>
      </div>
    </div>
  );
};
