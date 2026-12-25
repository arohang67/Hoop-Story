import React, { useMemo, useState } from 'react';
import {
  Backpack,
  Check,
  Coins,
  KeyRound,
  Lock,
  ShoppingBag,
  Sparkles,
  Unlock,
  X,
} from 'lucide-react';
import { getCharacterById, POSITION_ORDER } from '../game/characters';
import {
  COSMETIC_CATALOG,
  FEATURED_SHOP_IDS,
  getDirectShopPrice,
  RARITY_ORDER,
  RARITY_STYLE,
  SHOP_SECRET_CODE,
} from '../game/cosmetics';
import type {
  CharacterId,
  CosmeticCategory,
  CosmeticItem,
  CosmeticRarity,
  ShopState,
} from '../game/types';

type PlayerPosition = (typeof POSITION_ORDER)[number];
import { CharacterBodyPreview } from './CharacterBodyPreview';
import { ItemArtwork } from './ItemArtwork';

interface FeaturedShopViewProps {
  shop: ShopState;
  codeUnlocked: boolean;
  onUnlockCode: () => void;
  onBuyDirect: (item: CosmeticItem) => void;
  onOpenInventory: () => void;
  onClose: () => void;
}

const CATEGORY_TABS: Array<{ id: CosmeticCategory; label: string }> = [
  { id: 'character', label: 'STARS' },
  { id: 'finishing', label: 'FINISH FX' },
  { id: 'dunk', label: 'DUNKS' },
  { id: 'trail', label: 'TRAILS' },
  { id: 'effect', label: 'AURA FX' },
  { id: 'ball', label: 'BALLS' },
  { id: 'headgear', label: 'HEADGEAR' },
  { id: 'sneaker', label: 'SHOES' },
];

const RARITY_CARD_BG: Record<CosmeticRarity, string> = {
  common: 'border-slate-500/80 bg-[#151a23]',
  uncommon: 'border-emerald-400/85 bg-[#0e201a]',
  rare: 'border-sky-400/90 bg-[#0d1c2e]',
  epic: 'border-purple-400 bg-[#1e1230]',
  legendary: 'border-amber-400 bg-[#271d0b]',
  mythic: 'border-rose-400 bg-[#2b0f1d]',
};

export const FeaturedShopView: React.FC<FeaturedShopViewProps> = ({
  shop,
  codeUnlocked,
  onUnlockCode,
  onBuyDirect,
  onOpenInventory,
  onClose,
}) => {
  const [showCodeBox, setShowCodeBox] = useState(false);
  const [codeInput, setCodeInput] = useState('');
  const [codeFeedback, setCodeFeedback] = useState<string | null>(null);
  const [activeCat, setActiveCat] = useState<CosmeticCategory>('character');
  const [activePos, setActivePos] = useState<'ALL' | PlayerPosition>('ALL');

  const ownedSet = useMemo(() => new Set(shop.ownedIds), [shop.ownedIds]);

  const featuredItems = useMemo(() => {
    const idSet = new Set(FEATURED_SHOP_IDS);
    return FEATURED_SHOP_IDS.map((id) => COSMETIC_CATALOG.find((c) => c.id === id)).filter(
      (item): item is CosmeticItem => Boolean(item && idSet.has(item.id)),
    );
  }, []);

  const catalogItems = useMemo(() => {
    if (!codeUnlocked) return featuredItems;
    const byCat = COSMETIC_CATALOG.filter((c) => c.category === activeCat && c.price > 0);
    const sorted = [...byCat].sort(
      (a, b) => RARITY_ORDER.indexOf(a.rarity) - RARITY_ORDER.indexOf(b.rarity),
    );
    if (activeCat === 'character' && activePos !== 'ALL') {
      return sorted.filter(
        (item) => getCharacterById(item.id as CharacterId).position === activePos,
      );
    }
    return sorted;
  }, [codeUnlocked, featuredItems, activeCat, activePos]);

  const handleSubmitCode = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = codeInput.trim();
    if (cleaned === SHOP_SECRET_CODE) {
      onUnlockCode();
      setCodeFeedback('FULL SHOP UNLOCKED!');
      setShowCodeBox(false);
      setCodeInput('');
    } else {
      setCodeFeedback('INVALID CODE');
    }
  };

  return (
    <div
      data-testid="featured-shop-view"
      className="flex h-full w-full flex-col overflow-hidden rounded-xl border-2 border-[#6e5a44] bg-[#0b0e14] text-[#ede3d2] shadow-[0_24px_70px_rgba(0,0,0,0.95)]"
    >
      {/* Header Bar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b-2 border-[#4d3f31] bg-[#12161f] px-3 py-2">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 rounded border border-amber-400/75 bg-[#241a0d] px-2.5 py-1 font-pixel text-xs tracking-wider text-amber-300">
            <ShoppingBag className="h-3.5 w-3.5 text-amber-300" />
            <span>{codeUnlocked ? 'FULL SHOP CATALOG' : 'FEATURED SHOP'}</span>
          </div>

          {!codeUnlocked ? (
            <button
              type="button"
              data-testid="shop-code-toggle-btn"
              onClick={() => {
                setShowCodeBox((v) => !v);
                setCodeFeedback(null);
              }}
              className="flex items-center gap-1 rounded border border-purple-400/80 bg-[#231438] hover:bg-[#321b52] px-2.5 py-1 font-pixel text-[10px] text-purple-200 cursor-pointer"
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span>CODE</span>
            </button>
          ) : (
            <span
              data-testid="shop-code-unlocked-badge"
              className="flex items-center gap-1 rounded border border-emerald-400/80 bg-emerald-950/60 px-2 py-1 font-pixel text-[10px] text-emerald-300"
            >
              <Unlock className="h-3.5 w-3.5" />
              <span>CODE 0821 ACTIVE</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            data-testid="shop-to-inventory-btn"
            onClick={onOpenInventory}
            className="flex items-center gap-1 rounded border border-[#6e5a44] bg-[#2a1b10] hover:bg-[#3f2918] px-2.5 py-1 font-pixel text-[10px] text-[#fef3c7] cursor-pointer"
          >
            <Backpack className="h-3.5 w-3.5" />
            <span>INVENTORY</span>
          </button>

          <div className="flex items-center gap-1.5 rounded border border-amber-500/70 bg-[#1a150e] px-2.5 py-1">
            <Coins className="h-3.5 w-3.5 text-amber-400" />
            <span data-testid="shop-coins" className="font-score text-sm text-amber-300">
              {shop.coins}
            </span>
          </div>

          <button
            type="button"
            data-testid="shop-close-btn"
            onClick={onClose}
            aria-label="Close Shop"
            className="flex h-8 w-8 items-center justify-center rounded border-2 border-[#6e5a44] bg-[#1b1612] text-[#e7d8c2] hover:border-amber-400 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Secret Code Drawer */}
      {showCodeBox && !codeUnlocked && (
        <form
          onSubmit={handleSubmitCode}
          data-testid="shop-code-form"
          className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b-2 border-purple-500/60 bg-[#1a1129] px-3 py-2"
        >
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-purple-300" />
            <span className="font-pixel text-xs text-purple-200">ENTER SHOP UNLOCK CODE:</span>
            <input
              type="text"
              data-testid="shop-code-input"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value)}
              maxLength={8}
              placeholder="4-DIGIT CODE"
              className="w-32 border-2 border-purple-400 bg-[#0b0814] px-2 py-1 font-score text-sm text-white focus:outline-none"
            />
            <button
              type="submit"
              data-testid="shop-code-submit-btn"
              className="border-2 border-purple-300 bg-purple-600 hover:bg-purple-500 px-3 py-1 font-pixel text-[10px] text-white cursor-pointer"
            >
              UNLOCK
            </button>
          </div>
          {codeFeedback && (
            <span
              data-testid="shop-code-feedback"
              className="font-pixel text-[10px] text-rose-300"
            >
              {codeFeedback}
            </span>
          )}
        </form>
      )}

      {/* Sub-Header Info / Category Filter Bar */}
      {!codeUnlocked ? (
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#302821] bg-[#0f131b] px-3 py-1.5 text-xs">
          <div className="flex items-center gap-1.5 text-amber-200 font-bold">
            <Sparkles className="h-3.5 w-3.5 text-amber-400" />
            <span>Direct-buy featured stars &amp; pro gear. Higher prices than Story Shop Lotteries.</span>
          </div>
          <span className="text-[11px] font-bold text-slate-400">
            LOTTERIES ARE IN WORLD 1 STORY SHOPS
          </span>
        </div>
      ) : (
        <div className="flex shrink-0 flex-col gap-1.5 border-b border-[#302821] bg-[#0f131b] px-3 py-2">
          <div className="flex flex-wrap items-center gap-1">
            {CATEGORY_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                data-testid={`fullshop-cat-${tab.id}`}
                onClick={() => {
                  setActiveCat(tab.id);
                  setActivePos('ALL');
                }}
                className={`rounded border px-2.5 py-1 font-pixel text-[10px] cursor-pointer ${
                  activeCat === tab.id
                    ? 'border-amber-400 bg-[#3a2a14] text-amber-200'
                    : 'border-[#3f362c] bg-[#171c26] text-[#9e9487] hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {activeCat === 'character' && (
            <div className="flex flex-wrap items-center gap-1">
              {(['ALL', ...POSITION_ORDER] as Array<'ALL' | PlayerPosition>).map((pos) => (
                <button
                  key={pos}
                  type="button"
                  data-testid={`fullshop-pos-${pos}`}
                  onClick={() => setActivePos(pos)}
                  className={`rounded border px-2 py-0.5 font-pixel text-[10px] cursor-pointer ${
                    activePos === pos
                      ? 'border-sky-400 bg-sky-950/70 text-sky-200'
                      : 'border-[#3b342b] bg-[#141822] text-slate-400 hover:text-white'
                  }`}
                >
                  {pos === 'ALL' ? 'ALL POSITIONS' : pos}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Item Grid */}
      <div className="min-h-0 flex-1 overflow-y-auto bg-[radial-gradient(circle_at_50%_20%,#1a2233_0%,#0b0e14_75%)] p-3">
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5">
          {catalogItems.map((item) => {
            const owned = ownedSet.has(item.id);
            const equipped = shop.equipped[item.category] === item.id;
            const cost = getDirectShopPrice(item);
            const canAfford = shop.coins >= cost;
            const st = RARITY_STYLE[item.rarity];
            const isChar = item.category === 'character';
            const charDef = isChar ? getCharacterById(item.id as CharacterId) : null;

            return (
              <div
                key={item.id}
                data-testid={`direct-shop-item-${item.id}`}
                className={`flex flex-col items-center justify-between rounded-lg border-2 p-2.5 text-center ${RARITY_CARD_BG[item.rarity]}`}
              >
                <div className="flex w-full items-center justify-between gap-1 text-[9px] font-black">
                  <span className={st.text}>{st.label}</span>
                  <span className="text-amber-200">
                    {charDef ? charDef.position : item.category.toUpperCase()}
                  </span>
                </div>

                <div className="my-2 flex h-24 items-center justify-center">
                  {isChar ? (
                    <div className="scale-75 -my-4">
                      <CharacterBodyPreview
                        equipped={{ ...shop.equipped, character: item.id as CharacterId }}
                        hideCaption
                      />
                    </div>
                  ) : (
                    <ItemArtwork item={item} sizeClass="h-16 w-16" />
                  )}
                </div>

                <div className="w-full">
                  <div className="truncate font-pixel text-xs text-white">
                    {item.name.toUpperCase()}
                  </div>
                  <div className="mt-0.5 truncate text-[10px] text-slate-300">
                    {charDef ? `${charDef.heightLabel} · ${charDef.abilityName}` : item.desc}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!owned && !canAfford}
                  onClick={() => onBuyDirect(item)}
                  className={`mt-2.5 flex w-full items-center justify-center gap-1 rounded border-2 py-1.5 font-pixel text-[10px] whitespace-nowrap ${
                    equipped
                      ? 'border-emerald-400 bg-emerald-950/70 text-emerald-200 cursor-pointer'
                      : owned
                        ? 'border-sky-400 bg-sky-700 hover:bg-sky-600 text-white cursor-pointer'
                        : canAfford
                          ? 'border-amber-300 bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                          : 'border-slate-700 bg-slate-900 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {equipped ? (
                    <>
                      <Check className="h-3.5 w-3.5" /> EQUIPPED
                    </>
                  ) : owned ? (
                    'EQUIP'
                  ) : (
                    <span>BUY · {cost}C</span>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
