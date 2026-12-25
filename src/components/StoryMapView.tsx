import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Backpack,
  Coins,
  Crown,
  Gift,
  Lock,
  Play,
  Star,
} from 'lucide-react';
import { getCharacterById } from '../game/characters';
import { ARENAS } from '../game/modifiers';
import {
  isStoryNodeUnlocked,
  STORY_TARGET_SCORE,
  WORLD_1_EDGES,
  WORLD_1_NODES,
} from '../game/story';
import type { ShopState, StoryProgress, StoryStageNode } from '../game/types';
import { CharacterBodyPreview } from './CharacterBodyPreview';

interface StoryMapViewProps {
  progress: StoryProgress;
  shop: ShopState;
  onSelectStagePlay: (stage: StoryStageNode) => void;
  onEnterShopNode: (shopNode: StoryStageNode) => void;
  onOpenInventory: () => void;
  onBack: () => void;
}

const NODE_BY_ID = new Map<string, StoryStageNode>(
  WORLD_1_NODES.map((node) => [node.id, node]),
);

const PLAYABLE_STAGES = WORLD_1_NODES.filter((n) => n.kind !== 'shop');

export const StoryMapView: React.FC<StoryMapViewProps> = ({
  progress,
  shop,
  onSelectStagePlay,
  onEnterShopNode,
  onOpenInventory,
  onBack,
}) => {
  const initialSelected = useMemo(() => {
    const candidate = NODE_BY_ID.get(progress.currentNodeId);
    if (candidate && isStoryNodeUnlocked(candidate, progress)) {
      return candidate.id;
    }
    return WORLD_1_NODES[0].id;
  }, [progress]);

  const [selectedId, setSelectedId] = useState<string>(initialSelected);
  const selectedNode = NODE_BY_ID.get(selectedId) ?? WORLD_1_NODES[0];
  const selectedUnlocked = isStoryNodeUnlocked(selectedNode, progress);
  const selectedCleared = progress.clearedStageIds.includes(selectedNode.id);
  const clearedCount = PLAYABLE_STAGES.filter((s) =>
    progress.clearedStageIds.includes(s.id),
  ).length;

  const rivalChar = getCharacterById(selectedNode.rivalId);
  const playerChar = getCharacterById(shop.equipped.character);
  const venue = ARENAS[selectedNode.arenaId];

  const handlePrimaryAction = () => {
    if (!selectedUnlocked) return;
    if (selectedNode.kind === 'shop') {
      onEnterShopNode(selectedNode);
    } else {
      onSelectStagePlay(selectedNode);
    }
  };

  return (
    <div
      data-testid="story-map-view"
      className="fixed inset-0 z-40 flex flex-col justify-between bg-[#091224] text-white select-none overflow-hidden"
    >
      {/* Top DS-Style Header Bar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b-2 border-black bg-[#152445] px-3 py-2 shadow-[inset_0_3px_0_rgba(255,255,255,0.18)]">
        <div className="flex items-center gap-2">
          <button
            type="button"
            data-testid="story-back-btn"
            onClick={onBack}
            className="flex items-center gap-1.5 border-2 border-black bg-[#334155] hover:bg-[#475569] px-2.5 py-1.5 font-pixel text-[10px] text-white cursor-pointer pixel-box"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>MENU</span>
          </button>

          <div className="border-2 border-black bg-[#0d172e] px-3 py-1">
            <span className="font-pixel text-xs sm:text-sm text-[#fde047] tracking-wider">
              WORLD 1: ROOKIE CIRCUIT
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 border-2 border-black bg-[#0e1a33] px-2.5 py-1 font-pixel text-[10px] text-emerald-300">
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
            <span>
              {clearedCount}/{PLAYABLE_STAGES.length} CLEARED
            </span>
          </div>

          <button
            type="button"
            data-testid="story-inventory-btn"
            onClick={onOpenInventory}
            className="flex items-center gap-1 border-2 border-black bg-[#7c3f1d] hover:bg-[#995027] px-2.5 py-1 font-pixel text-[10px] text-[#fef3c7] cursor-pointer"
          >
            <Backpack className="h-3.5 w-3.5" />
            <span>SQUAD</span>
          </button>

          <div className="flex items-center gap-1 border-2 border-amber-400 bg-[#1c1406] px-2.5 py-1">
            <Coins className="h-3.5 w-3.5 text-amber-400" />
            <span data-testid="story-coins" className="font-score text-sm text-amber-300">
              {shop.coins}C
            </span>
          </div>
        </div>
      </div>

      {/* Main Content Split: DS Overworld Terrain (Left/Top) + Stage Intel Card (Right) */}
      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-12 gap-3 p-3 overflow-hidden">
        {/* DS-Style Overworld Map Canvas */}
        <div className="relative lg:col-span-8 min-h-[270px] overflow-hidden border-4 border-black bg-[#1d6f42] shadow-[inset_0_0_0_3px_#86efac,6px_6px_0_#000]">
          {/* Colorful Layered Pixel Overworld Terrain SVG */}
          <svg
            viewBox="0 0 1000 560"
            preserveAspectRatio="none"
            className="absolute inset-0 h-full w-full"
            aria-hidden="true"
          >
            {/* Ocean / Water Base */}
            <rect width="1000" height="560" fill="#1d6fa5" />
            {/* Animated-feel Pixel Water Ripples */}
            <rect x="40" y="45" width="90" height="8" fill="#38bdf8" opacity="0.45" />
            <rect x="240" y="495" width="120" height="8" fill="#38bdf8" opacity="0.4" />
            <rect x="610" y="510" width="110" height="8" fill="#38bdf8" opacity="0.4" />
            <rect x="820" y="65" width="100" height="8" fill="#38bdf8" opacity="0.35" />

            {/* Zone 1: Rooftop Green Meadows & Brick Alley (Left) */}
            <polygon
              points="20,480 20,210 150,180 250,230 230,495"
              fill="#2f9e44"
              stroke="#14532d"
              strokeWidth="8"
            />
            <rect x="45" y="255" width="60" height="36" fill="#9a3412" stroke="#431407" strokeWidth="4" />
            <rect x="135" y="220" width="48" height="28" fill="#7c2d12" stroke="#431407" strokeWidth="4" />

            {/* Zone 2: Golden Boardwalk Sandbar (Left-Center) */}
            <polygon
              points="190,440 210,120 410,95 435,390 310,455"
              fill="#eab308"
              stroke="#854d0e"
              strokeWidth="8"
            />
            <polygon
              points="235,145 385,125 395,215 245,230"
              fill="#fde047"
              opacity="0.55"
            />
            {/* Wooden Pier Planks */}
            <rect x="285" y="340" width="76" height="24" fill="#92400e" stroke="#451a03" strokeWidth="4" />

            {/* Zone 3: Frost Peak Island (Center) */}
            <polygon
              points="375,465 405,245 565,245 575,460"
              fill="#bae6fd"
              stroke="#0369a1"
              strokeWidth="8"
            />
            <polygon points="435,280 465,235 495,280" fill="#f0f9ff" stroke="#0284c7" strokeWidth="4" />
            <polygon points="495,300 520,260 545,300" fill="#e0f2fe" stroke="#0284c7" strokeWidth="4" />

            {/* Zone 4: Varsity Hardwood Plaza (Upper Right-Center) */}
            <polygon
              points="535,340 555,85 775,75 765,335"
              fill="#d97706"
              stroke="#78350f"
              strokeWidth="8"
            />
            <rect x="580" y="130" width="135" height="65" fill="#92400e" opacity="0.35" />

            {/* Zone 5: Lunar Crater Ridge (Lower Right) */}
            <polygon
              points="675,485 695,295 865,285 885,480"
              fill="#475569"
              stroke="#1e293b"
              strokeWidth="8"
            />
            <circle cx="745" cy="425" r="22" fill="#334155" />
            <circle cx="825" cy="395" r="16" fill="#334155" />

            {/* Zone 6: Championship Castle Keep (Far Right) */}
            <polygon
              points="830,360 845,145 975,145 980,360"
              fill="#581c87"
              stroke="#2e1065"
              strokeWidth="8"
            />
            {/* Pixel Castle Battlements */}
            <rect x="865" y="155" width="84" height="58" fill="#3b0764" stroke="#facc15" strokeWidth="4" />
            <rect x="865" y="142" width="18" height="16" fill="#facc15" />
            <rect x="898" y="142" width="18" height="16" fill="#facc15" />
            <rect x="931" y="142" width="18" height="16" fill="#facc15" />

            {/* Dotted Overworld Trails along WORLD_1_EDGES */}
            {WORLD_1_EDGES.map(([fromId, toId]) => {
              const from = NODE_BY_ID.get(fromId);
              const to = NODE_BY_ID.get(toId);
              if (!from || !to) return null;
              const unlocked =
                isStoryNodeUnlocked(from, progress) && isStoryNodeUnlocked(to, progress);
              const x1 = from.mapX * 10;
              const y1 = from.mapY * 5.6;
              const x2 = to.mapX * 10;
              const y2 = to.mapY * 5.6;
              return (
                <g key={`${fromId}-${toId}`}>
                  <line
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke="#000000"
                    strokeWidth="12"
                    strokeLinecap="round"
                  />
                  <line
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke={unlocked ? '#fef08a' : '#64748b'}
                    strokeWidth="6"
                    strokeDasharray="12 10"
                    strokeLinecap="round"
                  />
                </g>
              );
            })}
          </svg>

          {/* Top-Left World Indicator Tag (DS Map Corner Style) */}
          <div className="pointer-events-none absolute left-3 top-3 border-2 border-black bg-[#090d16]/92 px-2.5 py-1 pixel-box">
            <div className="font-pixel text-[11px] text-[#fde047]">{selectedNode.code}</div>
            <div className="font-arcade text-[11px] text-white/90">{selectedNode.title}</div>
          </div>

          {/* Clickable Stage & Shop Nodes */}
          {WORLD_1_NODES.map((node) => {
            const unlocked = isStoryNodeUnlocked(node, progress);
            const cleared = progress.clearedStageIds.includes(node.id);
            const isSelected = node.id === selectedNode.id;
            const isShop = node.kind === 'shop';
            const isBoss = node.kind === 'boss';

            const bgClass = !unlocked
              ? 'bg-[#334155] border-[#0f172a] text-slate-400'
              : isShop
                ? 'bg-[#d97706] border-[#fef08a] text-[#fffbeb]'
                : cleared
                  ? 'bg-[#16a34a] border-[#bbf7d0] text-white'
                  : isBoss
                    ? 'bg-[#dc2626] border-[#fde047] text-[#fef08a]'
                    : 'bg-[#2563eb] border-white text-white';

            return (
              <button
                key={node.id}
                type="button"
                data-testid={`story-node-${node.id}`}
                onClick={() => setSelectedId(node.id)}
                style={{ left: `${node.mapX}%`, top: `${node.mapY}%` }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center cursor-pointer transition-transform ${
                  isSelected ? 'z-20 scale-115' : 'z-10 hover:scale-105'
                }`}
              >
                {/* Equipped Player Marker Standing Above Active Node */}
                {isSelected && (
                  <div className="mb-1 flex items-center gap-1 border-2 border-black bg-[#fde047] px-1.5 py-0.5 font-pixel text-[9px] text-black shadow-[2px_2px_0_#000] whitespace-nowrap">
                    <span>#{playerChar.jerseyNumber}</span>
                    <span>YOU</span>
                  </div>
                )}

                <div
                  className={`flex items-center justify-center border-[3px] shadow-[0_4px_0_#000] ${
                    isShop
                      ? 'h-12 w-12 rounded-md'
                      : isBoss
                        ? 'h-13 w-13 rounded-full'
                        : 'h-11 w-11 rounded-full'
                  } ${bgClass} ${isSelected ? 'ring-3 ring-[#fde047]' : ''}`}
                >
                  {!unlocked ? (
                    <Lock className="h-4 w-4" />
                  ) : isShop ? (
                    <Gift className="h-5 w-5" />
                  ) : isBoss ? (
                    <Crown className="h-5 w-5" />
                  ) : (
                    <span className="font-pixel text-[11px]">{node.code}</span>
                  )}
                </div>

                <span className="mt-1 border border-black bg-[#090d16]/92 px-1.5 py-0.5 font-pixel text-[8px] text-white whitespace-nowrap shadow-[2px_2px_0_#000]">
                  {isShop ? 'LOTTERY' : node.code}
                  {cleared ? ' ★' : ''}
                </span>
              </button>
            );
          })}
        </div>

        {/* Right Panel: Selected Stage / Lottery Shop Briefing */}
        <div className="lg:col-span-4 flex min-h-0 flex-col justify-between border-4 border-black bg-[#10182b] p-3.5 shadow-[6px_6px_0_#000]">
          <div className="space-y-3 overflow-y-auto pr-0.5">
            <div className="flex items-start justify-between gap-2 border-b-2 border-white/15 pb-2.5">
              <div>
                <div className="flex items-center gap-1.5">
                  <span
                    className={`border border-black px-1.5 py-0.5 font-pixel text-[9px] ${
                      selectedNode.kind === 'shop'
                        ? 'bg-amber-500 text-black'
                        : selectedNode.kind === 'boss'
                          ? 'bg-rose-600 text-white'
                          : 'bg-sky-600 text-white'
                    }`}
                  >
                    {selectedNode.kind === 'shop'
                      ? 'STORY SHOP'
                      : selectedNode.kind === 'boss'
                        ? 'BOSS BATTLE'
                        : `STAGE ${selectedNode.code}`}
                  </span>
                  {selectedCleared && (
                    <span className="border border-emerald-400 bg-emerald-950/70 px-1.5 py-0.5 font-pixel text-[9px] text-emerald-300">
                      CLEARED
                    </span>
                  )}
                </div>
                <h2 className="mt-1 font-pixel text-base sm:text-lg text-[#fde047]">
                  {selectedNode.title}
                </h2>
                <p className="text-xs text-slate-300">{selectedNode.subtitle}</p>
              </div>
            </div>

            {selectedNode.kind === 'shop' ? (
              <div className="space-y-2.5">
                <div className="border-2 border-amber-400/70 bg-[#1e1508] p-3 text-center">
                  <Gift className="mx-auto h-9 w-9 text-amber-300" />
                  <div className="mt-1.5 font-pixel text-xs text-amber-200">
                    WORLD 1 LOTTERY HUT
                  </div>
                  <p className="mt-1 text-xs text-amber-100/85">
                    Only Story Mode shops hold the Star Lottery (1000C) and Gear &amp; FX Lottery (500C).
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2 text-center">
                  <div className="border-2 border-white/20 bg-[#090e1a] p-2">
                    <div className="font-pixel text-[9px] text-amber-300">STAR PULL</div>
                    <div className="mt-0.5 font-score text-sm text-white">1000C</div>
                  </div>
                  <div className="border-2 border-white/20 bg-[#090e1a] p-2">
                    <div className="font-pixel text-[9px] text-sky-300">GEAR &amp; FX</div>
                    <div className="mt-0.5 font-score text-sm text-white">500C</div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                {/* Rival Showcase */}
                <div className="flex items-center gap-3 border-2 border-white/20 bg-[#0a1020] p-2.5">
                  <div className="shrink-0 -my-2 scale-90">
                    <CharacterBodyPreview
                      equipped={{ ...shop.equipped, character: rivalChar.id }}
                      hideCaption
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="font-pixel text-[9px] text-rose-300">OPPONENT</div>
                    <div className="truncate font-pixel text-sm text-white">
                      {rivalChar.name.toUpperCase()}
                    </div>
                    <div className="mt-0.5 text-xs font-bold text-amber-200">
                      {rivalChar.position} · {rivalChar.heightLabel} · {selectedNode.difficulty.toUpperCase()}
                    </div>
                    <div className="mt-1 text-[11px] text-sky-300">
                      SKILL: {rivalChar.abilityName}
                    </div>
                  </div>
                </div>

                {/* Match Rules & Rewards */}
                <div className="grid grid-cols-2 gap-2">
                  <div className="border-2 border-white/20 bg-[#090e1a] p-2">
                    <div className="font-pixel text-[9px] text-slate-400">ARENA</div>
                    <div className="mt-0.5 font-pixel text-[11px] text-white">
                      {venue.name.toUpperCase()}
                    </div>
                  </div>
                  <div className="border-2 border-white/20 bg-[#090e1a] p-2">
                    <div className="font-pixel text-[9px] text-slate-400">ROUNDS</div>
                    <div className="mt-0.5 font-pixel text-[11px] text-[#fde047]">
                      FIRST TO {STORY_TARGET_SCORE}
                    </div>
                  </div>
                  <div className="border-2 border-amber-400/50 bg-[#1a1407] p-2">
                    <div className="font-pixel text-[9px] text-amber-300">
                      {selectedCleared ? 'REPEAT WIN' : 'FIRST CLEAR'}
                    </div>
                    <div className="mt-0.5 font-score text-sm text-amber-200">
                      +{selectedCleared ? selectedNode.repeatCoins : selectedNode.firstClearCoins}C
                    </div>
                  </div>
                  <div className="border-2 border-purple-400/50 bg-[#170c26] p-2">
                    <div className="font-pixel text-[9px] text-purple-300">BOSS RECRUIT</div>
                    <div className="mt-0.5 font-score text-sm text-purple-200">
                      {selectedNode.bossDropChance > 0
                        ? `${Math.round(selectedNode.bossDropChance * 100)}% CHANCE`
                        : 'NONE'}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Primary Launch Button */}
          <div className="mt-3 border-t-2 border-white/15 pt-3">
            {!selectedUnlocked ? (
              <div className="flex items-center justify-center gap-2 border-2 border-slate-600 bg-slate-900 py-3 font-pixel text-xs text-slate-400">
                <Lock className="h-4 w-4" />
                <span>CLEAR PREVIOUS STAGE FIRST</span>
              </div>
            ) : (
              <button
                type="button"
                data-testid={
                  selectedNode.kind === 'shop' ? 'story-enter-shop-btn' : 'story-play-stage-btn'
                }
                onClick={handlePrimaryAction}
                className={`flex w-full items-center justify-center gap-2 border-2 border-black py-3 font-pixel text-xs sm:text-sm text-white cursor-pointer shadow-[inset_0_3px_0_rgba(255,255,255,0.3),4px_4px_0_#000] active:translate-y-[1px] ${
                  selectedNode.kind === 'shop'
                    ? 'bg-[#d97706] hover:bg-[#f59e0b] text-[#fef9c3]'
                    : selectedNode.kind === 'boss'
                      ? 'bg-[#dc2626] hover:bg-[#ef4444]'
                      : 'bg-[#2563eb] hover:bg-[#3b82f6]'
                }`}
              >
                {selectedNode.kind === 'shop' ? (
                  <>
                    <Gift className="h-4 w-4" />
                    <span>ENTER LOTTERY SHOP</span>
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4 fill-current" />
                    <span>PLAY {selectedNode.code} (TO {STORY_TARGET_SCORE})</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* DS-Style Bottom World Selector Bar */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-t-2 border-black bg-[#101c36] px-3 py-2">
        <div className="flex items-center gap-1.5 overflow-x-auto">
          {WORLD_1_NODES.map((node) => {
            const unlocked = isStoryNodeUnlocked(node, progress);
            const cleared = progress.clearedStageIds.includes(node.id);
            const active = node.id === selectedNode.id;
            return (
              <button
                key={node.id}
                type="button"
                onClick={() => setSelectedId(node.id)}
                className={`border-2 px-2 py-1 font-pixel text-[9px] whitespace-nowrap cursor-pointer ${
                  active
                    ? 'border-[#fde047] bg-[#1e3a8a] text-[#fde047]'
                    : !unlocked
                      ? 'border-slate-700 bg-slate-900 text-slate-500'
                      : cleared
                        ? 'border-emerald-500/70 bg-emerald-950/60 text-emerald-200'
                        : 'border-white/30 bg-[#172542] text-slate-200'
                }`}
              >
                {node.code}
              </button>
            );
          })}
        </div>

        <span className="hidden sm:inline font-pixel text-[9px] text-slate-300 whitespace-nowrap">
          PLAYING AS {playerChar.name.toUpperCase()}
        </span>
      </div>
    </div>
  );
};
