import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Coins,
  Crown,
  Flame,
  Footprints,
  Hand,
  Sparkles,
  Swords,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import {
  computeDefenseStat,
  getCharacterById,
  POSITION_ORDER,
} from '../game/characters';
import { COSMETIC_CATALOG, getCosmeticItem } from '../game/cosmetics';
import type {
  CharacterId,
  CharacterPosition,
  CosmeticCategory,
  CosmeticId,
  CosmeticItem,
  CosmeticRarity,
  ShopState,
} from '../game/types';
import { CharacterBodyPreview } from './CharacterBodyPreview';
import { ItemArtwork } from './ItemArtwork';

interface InventoryViewProps {
  shop: ShopState;
  onBuyOrEquip: (item: CosmeticItem) => void;
  onClose: () => void;
}

type InventoryTopTab = 'stars' | 'fx' | 'dunks' | 'gear';
type FxSubTab = 'finishing' | 'effect' | 'trail';
type GearSubTab = 'headgear' | 'sneaker' | 'ball';
type PosFilter = 'all' | CharacterPosition;

const ITEMS_PER_PAGE = 10;

const RARITY_FRAME: Record<CosmeticRarity, string> = {
  common: 'border-[#5a4a3a] bg-[#161412]',
  uncommon: 'border-emerald-500/80 bg-[#0f1f19]',
  rare: 'border-sky-500/80 bg-[#101925]',
  epic: 'border-purple-500/85 bg-[#1b1226]',
  legendary: 'border-amber-400 bg-[#241b0d]',
  mythic: 'border-rose-400 bg-[#290f1d] shadow-[0_0_12px_rgba(244,63,94,0.35)]',
};

interface StatRowSpec {
  id: string;
  label: string;
  fullLabel: string;
  maxAbs: number;
  suffix: string;
  getVal: (c: ReturnType<typeof getCharacterById>) => number;
}

const STAT_ROWS: StatRowSpec[] = [
  { id: 'sht', label: 'SHT', fullLabel: 'Shooting', maxAbs: 40, suffix: '%', getVal: (c) => c.stats.sht },
  { id: 'arc', label: 'ARC', fullLabel: 'Shooting Grip', maxAbs: 25, suffix: '', getVal: (c) => c.stats.arc },
  { id: 'lay', label: 'LAY', fullLabel: 'Layup', maxAbs: 25, suffix: '%', getVal: (c) => c.stats.lay },
  { id: 'dnk', label: 'DNK', fullLabel: 'Dunk', maxAbs: 30, suffix: '%', getVal: (c) => c.stats.dnk },
  { id: 'grn', label: 'GRN', fullLabel: 'Green Window', maxAbs: 20, suffix: '%', getVal: (c) => c.stats.grn },
  { id: 'pwr', label: 'PWR', fullLabel: 'Power', maxAbs: 20, suffix: '%', getVal: (c) => c.stats.pwr },
  { id: 'ft', label: 'FT', fullLabel: 'Free Throw', maxAbs: 50, suffix: '%', getVal: (c) => c.stats.ft },
  { id: 'spd', label: 'SPD', fullLabel: 'Speed', maxAbs: 25, suffix: '%', getVal: (c) => c.stats.spd },
  { id: 'vrt', label: 'VRT', fullLabel: 'Vertical', maxAbs: 20, suffix: '%', getVal: (c) => c.stats.vrt },
  { id: 'def', label: 'DEF', fullLabel: 'Defense', maxAbs: 25, suffix: '%', getVal: (c) => computeDefenseStat(c.stats) },
];

function formatStatVal(val: number, suffix: string): string {
  if (val > 0) return `+${val}${suffix}`;
  if (val < 0) return `${val}${suffix}`;
  return `0${suffix}`;
}

function getStatColor(val: number): { text: string; bar: string } {
  if (val >= 14) return { text: 'text-emerald-300', bar: 'bg-emerald-400' };
  if (val > 0) return { text: 'text-lime-300', bar: 'bg-lime-400' };
  if (val === 0) return { text: 'text-slate-400', bar: 'bg-slate-500' };
  if (val <= -12) return { text: 'text-rose-400', bar: 'bg-rose-500' };
  return { text: 'text-amber-300', bar: 'bg-amber-400' };
}

export const InventoryView: React.FC<InventoryViewProps> = ({
  shop,
  onBuyOrEquip,
  onClose,
}) => {
  const [topTab, setTopTab] = useState<InventoryTopTab>('stars');
  const [posFilter, setPosFilter] = useState<PosFilter>('all');
  const [fxSubTab, setFxSubTab] = useState<FxSubTab>('finishing');
  const [gearSubTab, setGearSubTab] = useState<GearSubTab>('headgear');
  const [page, setPage] = useState(0);
  const [selectedId, setSelectedId] = useState<CosmeticId>(shop.equipped.character);
  const [draggingItem, setDraggingItem] = useState<CosmeticItem | null>(null);
  const [dragOverSlot, setDragOverSlot] = useState<CosmeticCategory | null>(null);

  const equippedChar = getCharacterById(shop.equipped.character);
  const selectedItem = getCosmeticItem(selectedId);
  const inspectedChar =
    selectedItem.category === 'character'
      ? getCharacterById(selectedItem.id as CharacterId)
      : equippedChar;

  const activeCategory: CosmeticCategory = useMemo(() => {
    if (topTab === 'stars') return 'character';
    if (topTab === 'fx') return fxSubTab;
    if (topTab === 'dunks') return 'dunk';
    return gearSubTab;
  }, [topTab, fxSubTab, gearSubTab]);

  const ownedItems = useMemo(() => {
    const ownedSet = new Set(shop.ownedIds);
    let list = COSMETIC_CATALOG.filter(
      (item) => ownedSet.has(item.id) && item.category === activeCategory,
    );
    if (topTab === 'stars' && posFilter !== 'all') {
      list = list.filter((item) => getCharacterById(item.id as CharacterId).position === posFilter);
    }
    return list;
  }, [shop.ownedIds, activeCategory, topTab, posFilter]);

  const totalPages = Math.max(1, Math.ceil(ownedItems.length / ITEMS_PER_PAGE));
  const clampedPage = Math.min(page, totalPages - 1);
  const pagedItems = ownedItems.slice(
    clampedPage * ITEMS_PER_PAGE,
    (clampedPage + 1) * ITEMS_PER_PAGE,
  );

  const handleDropOnSlot = (slotCategory: CosmeticCategory, e: React.DragEvent) => {
    e.preventDefault();
    const rawId = e.dataTransfer.getData('text/plain') as CosmeticId;
    const item = draggingItem ?? (rawId ? getCosmeticItem(rawId) : null);
    setDraggingItem(null);
    setDragOverSlot(null);
    if (!item) return;
    if (item.category === slotCategory && shop.ownedIds.includes(item.id)) {
      onBuyOrEquip(item);
      setSelectedId(item.id);
    }
  };

  const renderSlotBox = (
    slotCategory: CosmeticCategory,
    label: string,
    icon: React.ReactNode,
    onSlotFocus: () => void,
  ) => {
    const item = getCosmeticItem(shop.equipped[slotCategory]);
    const isDropTarget = draggingItem?.category === slotCategory;
    const isHoveredDrop = dragOverSlot === slotCategory && isDropTarget;
    const isSelected = selectedId === item.id;

    return (
      <button
        type="button"
        data-testid={`equip-slot-${slotCategory}`}
        onClick={() => {
          setSelectedId(item.id);
          onSlotFocus();
          setPage(0);
        }}
        onDragOver={(e) => {
          if (draggingItem?.category === slotCategory) {
            e.preventDefault();
            setDragOverSlot(slotCategory);
          }
        }}
        onDragLeave={() => {
          if (dragOverSlot === slotCategory) setDragOverSlot(null);
        }}
        onDrop={(e) => handleDropOnSlot(slotCategory, e)}
        className={`group relative flex flex-col items-center justify-center rounded border-2 px-1 py-1 transition-all cursor-pointer ${
          isHoveredDrop
            ? 'border-amber-300 bg-amber-500/25 scale-105 shadow-[0_0_16px_rgba(251,191,36,0.75)]'
            : isDropTarget
              ? 'border-emerald-400 bg-emerald-950/50 shadow-[0_0_10px_rgba(52,211,153,0.45)]'
              : isSelected
                ? 'border-amber-400 bg-[#1e1a16] shadow-[0_0_8px_rgba(245,158,11,0.35)]'
                : `${RARITY_FRAME[item.rarity]} hover:border-amber-500/80`
        }`}
      >
        <div className="flex items-center gap-1 text-[8px] font-bold uppercase tracking-wider text-[#b6a28a]">
          {icon}
          <span className="whitespace-nowrap">{label}</span>
        </div>
        <div className="my-0.5 flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center">
          <ItemArtwork item={item} sizeClass="h-8 w-8 sm:h-9 sm:w-9" />
        </div>
        <div className="w-full truncate text-center text-[9px] font-bold text-[#f3e6cf]">
          {item.name}
        </div>
        {isDropTarget && (
          <div className="pointer-events-none absolute -top-2 rounded bg-emerald-400 px-1 py-0.5 text-[7px] font-black text-slate-950">
            DROP
          </div>
        )}
      </button>
    );
  };

  return (
    <div
      data-testid="rpg-inventory-view"
      className="flex h-full w-full flex-col overflow-hidden rounded-xl border-2 border-[#6e5a44] bg-[#0b0e12] text-[#ede3d2] shadow-[0_24px_70px_rgba(0,0,0,0.95)]"
    >
      {/* Top Bar */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b-2 border-[#4d3f31] bg-[#12161c] px-3 py-2">
        <div className="flex items-center gap-2.5">
          <div className="rounded border border-[#8c704e] bg-[#211a13] px-2.5 py-1 font-pixel text-[10px] tracking-widest text-[#e9c893]">
            CHARACTER
          </div>
          <div className="hidden md:block text-[11px] text-[#9c8e7c]">
            Drag items onto body slots or <span className="font-bold text-amber-300">double-click</span> to equip.
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 rounded border border-amber-500/60 bg-[#1a150e] px-2.5 py-1">
            <Coins className="h-3.5 w-3.5 text-amber-400" />
            <span data-testid="inventory-coins" className="font-score text-sm text-amber-300">
              {shop.coins}
            </span>
          </div>
          <button
            type="button"
            data-testid="inventory-close-btn"
            onClick={onClose}
            aria-label="Close Inventory"
            className="flex h-8 w-8 items-center justify-center rounded border-2 border-[#6e5a44] bg-[#1b1612] text-[#e7d8c2] hover:border-amber-400 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Zero-Scrollbar Two-Column Responsive Layout */}
      <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[1.3fr_1fr] overflow-hidden">
        {/* LEFT COLUMN: Pixel Character Paperdoll + Paginated Owned Bag (Zero Scrollbar) */}
        <div className="flex min-h-0 flex-col overflow-hidden border-b-2 border-[#3e3328] md:border-b-0 md:border-r-2">
          {/* Paperdoll Stage */}
          <div className="grid shrink-0 grid-cols-[92px_1fr_92px] sm:grid-cols-[108px_1fr_108px] items-center gap-1.5 bg-[radial-gradient(circle_at_50%_45%,#1d232c_0%,#0c0f14_70%)] px-2.5 py-2">
            {/* Left Slots */}
            <div className="flex flex-col gap-1.5">
              {renderSlotBox('headgear', 'HEAD', <Crown className="h-2.5 w-2.5 text-amber-300" />, () => {
                setTopTab('gear');
                setGearSubTab('headgear');
              })}
              {renderSlotBox('character', 'STAR', <Swords className="h-2.5 w-2.5 text-rose-300" />, () => {
                setTopTab('stars');
              })}
              {renderSlotBox('effect', 'PLAYER FX', <Zap className="h-2.5 w-2.5 text-sky-300" />, () => {
                setTopTab('fx');
                setFxSubTab('effect');
              })}
              {renderSlotBox('finishing', 'FINISH FX', <Flame className="h-2.5 w-2.5 text-orange-400" />, () => {
                setTopTab('fx');
                setFxSubTab('finishing');
              })}
            </div>

            {/* Center: Chunky 16-Bit Pixel Character */}
            <div
              onDragOver={(e) => {
                if (draggingItem) {
                  e.preventDefault();
                  setDragOverSlot(draggingItem.category);
                }
              }}
              onDragLeave={() => setDragOverSlot(null)}
              onDrop={(e) => {
                if (draggingItem) {
                  handleDropOnSlot(draggingItem.category, e);
                }
              }}
              className={`relative flex h-full min-h-[215px] sm:min-h-[245px] flex-col items-center justify-center rounded-lg border px-2 py-2 transition-colors ${
                draggingItem
                  ? 'border-emerald-400/75 bg-emerald-950/15'
                  : 'border-[#332a21] bg-[#0a0d12]/65'
              }`}
            >
              <div className="absolute left-2 top-1.5 rounded border border-[#5e4c3a] bg-[#1a1410]/90 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wider text-[#d4bc96]">
                {equippedChar.era === 'starter'
                  ? 'CUSTOM'
                  : equippedChar.era === 'modern'
                    ? 'MODERN'
                    : 'LEGEND'}
              </div>
              <CharacterBodyPreview equipped={shop.equipped} highlightSlot={dragOverSlot} />
            </div>

            {/* Right Slots */}
            <div className="flex flex-col gap-1.5">
              {renderSlotBox('dunk', 'DUNK', <Hand className="h-2.5 w-2.5 text-amber-300" />, () => {
                setTopTab('dunks');
              })}
              {renderSlotBox('ball', 'BALL', <Sparkles className="h-2.5 w-2.5 text-orange-300" />, () => {
                setTopTab('gear');
                setGearSubTab('ball');
              })}
              {renderSlotBox('trail', 'TRAIL', <Wind className="h-2.5 w-2.5 text-emerald-300" />, () => {
                setTopTab('fx');
                setFxSubTab('trail');
              })}
              {renderSlotBox('sneaker', 'SHOES', <Footprints className="h-2.5 w-2.5 text-lime-300" />, () => {
                setTopTab('gear');
                setGearSubTab('sneaker');
              })}
            </div>
          </div>

          {/* Bottom Owned Bag: Paginated, Zero Scrollbar */}
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden border-t-2 border-[#4d3f31] bg-[#0e1116]">
            {/* Top Tabs + Matching Sub-Tabs */}
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-1.5 border-b border-[#2e2720] bg-[#14181f] px-2.5 py-1.5">
              <div className="flex items-center gap-1">
                {(
                  [
                    { id: 'stars', label: 'STARS' },
                    { id: 'fx', label: 'FX' },
                    { id: 'dunks', label: 'DUNKS' },
                    { id: 'gear', label: 'GEAR' },
                  ] as Array<{ id: InventoryTopTab; label: string }>
                ).map((t) => {
                  const active = topTab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      data-testid={`inv-tab-${t.id}`}
                      onClick={() => {
                        setTopTab(t.id);
                        setPage(0);
                      }}
                      className={`rounded border px-2.5 py-1 font-pixel text-[8px] sm:text-[9px] tracking-wider whitespace-nowrap cursor-pointer transition-colors ${
                        active
                          ? 'border-amber-400 bg-[#3a2a16] text-amber-200'
                          : 'border-[#3f362c] bg-[#191d24] text-[#9e9487] hover:border-[#786550] hover:text-white'
                      }`}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>

              {/* STARS Position Sub-Tabs: ALL | PG | SG | SF | PF | C */}
              {topTab === 'stars' && (
                <div className="flex flex-wrap items-center gap-1">
                  {(['all', ...POSITION_ORDER] as PosFilter[]).map((pos) => {
                    const active = posFilter === pos;
                    return (
                      <button
                        key={pos}
                        type="button"
                        data-testid={`inv-pos-subtab-${pos}`}
                        onClick={() => {
                          setPosFilter(pos);
                          setPage(0);
                        }}
                        className={`rounded border px-2 py-0.5 text-[9px] font-bold tracking-wide whitespace-nowrap cursor-pointer ${
                          active
                            ? 'border-sky-400 bg-sky-950/70 text-sky-200'
                            : 'border-[#3a332a] bg-[#161920] text-[#9b9287] hover:text-white'
                        }`}
                      >
                        {pos === 'all' ? 'ALL' : pos}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* FX Sub-Tabs matching GEAR tab styling: FINISHING FX | PLAYER FX | TRAILS */}
              {topTab === 'fx' && (
                <div className="flex flex-wrap items-center gap-1">
                  {(
                    [
                      { id: 'finishing', label: 'FINISHING FX' },
                      { id: 'effect', label: 'PLAYER FX' },
                      { id: 'trail', label: 'TRAILS' },
                    ] as Array<{ id: FxSubTab; label: string }>
                  ).map((sub) => {
                    const active = fxSubTab === sub.id;
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        data-testid={`inv-fx-subtab-${sub.id}`}
                        onClick={() => {
                          setFxSubTab(sub.id);
                          setPage(0);
                        }}
                        className={`rounded border px-2 py-0.5 text-[9px] font-bold tracking-wide whitespace-nowrap cursor-pointer ${
                          active
                            ? 'border-sky-400 bg-sky-950/70 text-sky-200'
                            : 'border-[#3a332a] bg-[#161920] text-[#9b9287] hover:text-white'
                        }`}
                      >
                        {sub.label}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* GEAR Sub-Tabs: HEADWEAR | SHOES | BALLS */}
              {topTab === 'gear' && (
                <div className="flex flex-wrap items-center gap-1">
                  {(
                    [
                      { id: 'headgear', label: 'HEADWEAR' },
                      { id: 'sneaker', label: 'SHOES' },
                      { id: 'ball', label: 'BALLS' },
                    ] as Array<{ id: GearSubTab; label: string }>
                  ).map((sub) => {
                    const active = gearSubTab === sub.id;
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        data-testid={`inv-gear-subtab-${sub.id}`}
                        onClick={() => {
                          setGearSubTab(sub.id);
                          setPage(0);
                        }}
                        className={`rounded border px-2 py-0.5 text-[9px] font-bold tracking-wide whitespace-nowrap cursor-pointer ${
                          active
                            ? 'border-sky-400 bg-sky-950/70 text-sky-200'
                            : 'border-[#3a332a] bg-[#161920] text-[#9b9287] hover:text-white'
                        }`}
                      >
                        {sub.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Paginated Owned Tiles (No Scrollbar) */}
            <div className="flex min-h-0 flex-1 flex-col justify-between overflow-hidden p-2">
              {pagedItems.length === 0 ? (
                <div className="flex flex-1 items-center justify-center rounded border border-dashed border-[#3b332b] text-xs text-[#8f8578]">
                  Nothing owned in this slot yet. Unlock more in the Lottery.
                </div>
              ) : (
                <div className="grid grid-cols-5 gap-1.5">
                  {pagedItems.map((item) => {
                    const equipped = shop.equipped[item.category] === item.id;
                    const selected = selectedId === item.id;
                    const starPos =
                      item.category === 'character'
                        ? getCharacterById(item.id as CharacterId).position
                        : null;
                    return (
                      <div
                        key={item.id}
                        data-testid={`inv-item-${item.id}`}
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.setData('text/plain', item.id);
                          e.dataTransfer.effectAllowed = 'move';
                          setDraggingItem(item);
                        }}
                        onDragEnd={() => {
                          setDraggingItem(null);
                          setDragOverSlot(null);
                        }}
                        onClick={() => setSelectedId(item.id)}
                        onDoubleClick={() => {
                          onBuyOrEquip(item);
                          setSelectedId(item.id);
                        }}
                        title="Double-click or drag onto matching slot to equip"
                        className={`relative flex flex-col items-center rounded border-2 p-1.5 transition-all cursor-grab active:cursor-grabbing select-none ${
                          equipped
                            ? 'border-emerald-400 bg-emerald-950/35'
                            : selected
                              ? 'border-amber-400 bg-[#231d15]'
                              : `${RARITY_FRAME[item.rarity]} hover:border-amber-500/80`
                        }`}
                      >
                        {starPos && (
                          <span className="absolute left-1 top-1 rounded bg-black/70 px-1 text-[7px] font-black text-amber-300">
                            {starPos}
                          </span>
                        )}
                        {equipped && (
                          <span className="absolute right-1 top-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-emerald-400 text-slate-950">
                            <Check className="h-2.5 w-2.5 stroke-[3]" />
                          </span>
                        )}
                        <ItemArtwork item={item} sizeClass="h-8 w-8 sm:h-9 sm:w-9" />
                        <span className="mt-1 w-full truncate text-center text-[9px] font-bold text-[#f3e6cf]">
                          {item.name}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}

              {totalPages > 1 && (
                <div className="mt-1.5 flex shrink-0 items-center justify-center gap-2">
                  <button
                    type="button"
                    disabled={clampedPage === 0}
                    onClick={() => setPage((p) => Math.max(0, p - 1))}
                    className="flex items-center gap-0.5 rounded border border-[#4d3f31] bg-[#171b22] px-2 py-0.5 text-[10px] font-bold text-[#e5d4ba] disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="h-3 w-3" /> PREV
                  </button>
                  <span className="font-mono text-[10px] font-bold text-amber-300">
                    {clampedPage + 1} / {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={clampedPage >= totalPages - 1}
                    onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                    className="flex items-center gap-0.5 rounded border border-[#4d3f31] bg-[#171b22] px-2 py-0.5 text-[10px] font-bold text-[#e5d4ba] disabled:opacity-40 cursor-pointer"
                  >
                    NEXT <ChevronRight className="h-3 w-3" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Zero-Scrollbar Character Bio, Ability & Compact 2-Column 10-Stat Sheet */}
        <div className="flex min-h-0 flex-col justify-between gap-2 overflow-hidden bg-[#10141a] p-3">
          {/* Selected Item Header */}
          <div className="flex shrink-0 items-center justify-between gap-2 rounded-lg border border-[#4f4132] bg-[#171b22] p-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded border border-[#6a5743] bg-[#0e1116]">
                <ItemArtwork item={selectedItem} sizeClass="h-8 w-8" />
              </div>
              <div className="min-w-0">
                <div className="truncate font-pixel text-[9px] text-amber-200">
                  {selectedItem.name.toUpperCase()}
                </div>
                <div className="mt-0.5 text-[10px] text-[#a79c8d] line-clamp-2 leading-tight">
                  {selectedItem.desc}
                </div>
              </div>
            </div>
            {shop.ownedIds.includes(selectedItem.id) && (
              <button
                type="button"
                data-testid="inv-quick-equip-btn"
                onClick={() => onBuyOrEquip(selectedItem)}
                className={`shrink-0 rounded border-2 px-2.5 py-1 font-pixel text-[8px] whitespace-nowrap cursor-pointer ${
                  shop.equipped[selectedItem.category] === selectedItem.id
                    ? 'border-emerald-400 bg-emerald-900/50 text-emerald-200'
                    : 'border-amber-400 bg-amber-500 text-slate-950 hover:bg-amber-400'
                }`}
              >
                {shop.equipped[selectedItem.category] === selectedItem.id ? 'EQUIPPED' : 'EQUIP'}
              </button>
            )}
          </div>

          {/* Character Bio & Ability */}
          <div className="shrink-0 rounded-lg border border-[#4c3e30] bg-[#141920] p-2.5">
            <div className="flex items-center justify-between border-b border-[#2e2922] pb-1.5">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="rounded bg-amber-500/20 px-1.5 py-0.5 font-mono text-[9px] font-black text-amber-300">
                    {inspectedChar.position}
                  </span>
                  <span className="truncate font-pixel text-[10px] text-[#f6e8cf]">
                    {inspectedChar.name.toUpperCase()}
                  </span>
                </div>
              </div>
              <div className="shrink-0 text-right">
                <span className="font-score text-sm text-amber-300">{inspectedChar.heightLabel}</span>
                <span className="ml-1.5 text-[9px] font-bold text-[#9c9284]">
                  {inspectedChar.buildTag}
                </span>
              </div>
            </div>

            <div className="mt-1.5 rounded border border-[#3d3328] bg-[#0e1218] p-2">
              <div className="flex flex-wrap items-center justify-between gap-1">
                <span className="text-[9px] font-black uppercase tracking-wider text-sky-300">
                  SKILL [S] · {inspectedChar.abilityName} ({inspectedChar.abilityCooldown.toFixed(1)}S CD)
                </span>
                <span className="rounded bg-sky-950/90 px-1.5 py-0.5 text-[8px] font-bold text-sky-200">
                  {inspectedChar.abilityTriggerDesc}
                </span>
              </div>
              <p className="mt-1 text-[10px] leading-snug text-[#c7beb0] line-clamp-2">
                {inspectedChar.abilityDesc}
              </p>
            </div>
          </div>

          {/* Compact 2-Column 10-Stat Breakdown (Including Shooting Grip ARC & Defense DEF) */}
          <div
            data-testid="inventory-stats-panel"
            className="flex min-h-0 flex-1 flex-col justify-between rounded-lg border border-[#4c3e30] bg-[#141920] p-2.5"
          >
            <div className="mb-1.5 flex items-center justify-between border-b border-[#2e2922] pb-1">
              <span className="font-pixel text-[9px] tracking-widest text-[#e5c48c]">
                CHARACTER STATS
              </span>
              <span className="text-[9px] font-bold text-[#8f8578]">LIVE RATINGS</span>
            </div>

            <div className="grid flex-1 grid-cols-2 content-between gap-x-3 gap-y-1.5">
              {STAT_ROWS.map((meta) => {
                const val = meta.getVal(inspectedChar);
                const style = getStatColor(val);
                const magPct = Math.min(100, (Math.abs(val) / meta.maxAbs) * 100);
                return (
                  <div key={meta.id} className="space-y-0.5">
                    <div className="flex items-center justify-between text-[10px]">
                      <div className="flex items-center gap-1 min-w-0">
                        <span className="font-mono text-[9px] font-black text-[#e8d5b5]">
                          {meta.label}
                        </span>
                        <span className="truncate text-[#9e9486]">{meta.fullLabel}</span>
                      </div>
                      <span
                        data-testid={`stat-val-${meta.id}`}
                        className={`shrink-0 font-mono text-[10px] font-black ${style.text}`}
                      >
                        {formatStatVal(val, meta.suffix)}
                      </span>
                    </div>
                    <div className="relative h-1.5 w-full overflow-hidden rounded-sm border border-[#2c261f] bg-[#0a0d12]">
                      <div className="absolute inset-y-0 left-1/2 w-px bg-white/25" />
                      {val !== 0 && (
                        <div
                          className={`absolute inset-y-0 ${style.bar}`}
                          style={{
                            left: val > 0 ? '50%' : `${50 - magPct * 0.5}%`,
                            width: `${Math.max(3, magPct * 0.5)}%`,
                          }}
                        />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
