import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Coins,
  Crown,
  Gift,
  ListFilter,
  Sparkles,
  X,
} from 'lucide-react';
import { getCharacterById } from '../game/characters';
import {
  getCosmeticItem,
  getLotteryPoolItems,
  LOTTERY_PRICES,
  RARITY_DUPE_REFUND,
  RARITY_ODDS,
  RARITY_ORDER,
  RARITY_STYLE,
} from '../game/cosmetics';
import type {
  CharacterId,
  CosmeticItem,
  CosmeticRarity,
  LotteryPoolType,
  LotteryPullResult,
  ShopState,
} from '../game/types';
import { CharacterBodyPreview } from './CharacterBodyPreview';
import { ItemArtwork } from './ItemArtwork';

interface LotteryViewProps {
  shop: ShopState;
  shopTitle?: string;
  onSpinLottery: (pool: LotteryPoolType) => LotteryPullResult[] | null;
  onBuyOrEquip: (item: CosmeticItem) => void;
  onClose: () => void;
}

const SPOTLIGHT_STARS: CharacterId[] = [
  'char_kobe',
  'char_mj',
  'char_curry',
  'char_shaq',
  'char_wemby',
];

const RARITY_CARD_BG: Record<CosmeticRarity, string> = {
  common: 'border-slate-500/80 bg-[#151a23]',
  uncommon: 'border-emerald-400/85 bg-[#0e201a]',
  rare: 'border-sky-400/90 bg-[#0d1c2e]',
  epic: 'border-purple-400 bg-[#1e1230]',
  legendary: 'border-amber-400 bg-[#271d0b]',
  mythic: 'border-rose-400 bg-[#2b0f1d] shadow-[0_0_22px_rgba(244,63,94,0.45)]',
};

const RARITY_DISPLAY_ORDER: CosmeticRarity[] = [
  'mythic',
  'legendary',
  'epic',
  'rare',
  'uncommon',
  'common',
];

const ROSTER_PAGE_SIZE = 12;

export const LotteryView: React.FC<LotteryViewProps> = ({
  shop,
  shopTitle = 'STORY SHOP LOTTERY',
  onSpinLottery,
  onBuyOrEquip,
  onClose,
}) => {
  const [pool, setPool] = useState<LotteryPoolType>('character');
  const [lastPulls, setLastPulls] = useState<LotteryPullResult[] | null>(null);
  const [showRoster, setShowRoster] = useState(false);
  const [rosterTier, setRosterTier] = useState<'all' | CosmeticRarity>('all');
  const [rosterPage, setRosterPage] = useState(0);

  const ownedSet = useMemo(() => new Set(shop.ownedIds), [shop.ownedIds]);
  const poolItems = useMemo(() => getLotteryPoolItems(pool), [pool]);
  const ownedCount = useMemo(
    () => poolItems.filter((item) => ownedSet.has(item.id)).length,
    [poolItems, ownedSet],
  );

  const prices = LOTTERY_PRICES[pool];
  const canSpinSingle = shop.coins >= prices.single;

  const filteredRoster = useMemo(() => {
    const sorted = [...poolItems].sort(
      (a, b) => RARITY_ORDER.indexOf(a.rarity) - RARITY_ORDER.indexOf(b.rarity),
    );
    if (rosterTier === 'all') return sorted;
    return sorted.filter((item) => item.rarity === rosterTier);
  }, [poolItems, rosterTier]);

  const rosterTotalPages = Math.max(1, Math.ceil(filteredRoster.length / ROSTER_PAGE_SIZE));
  const clampedRosterPage = Math.min(rosterPage, rosterTotalPages - 1);
  const pagedRoster = filteredRoster.slice(
    clampedRosterPage * ROSTER_PAGE_SIZE,
    (clampedRosterPage + 1) * ROSTER_PAGE_SIZE,
  );

  const gearSpotlight = useMemo(() => {
    const items = getLotteryPoolItems('gear_fx');
    return items
      .filter((i) => i.rarity === 'mythic' || i.rarity === 'legendary')
      .slice(0, 5);
  }, []);

  const totalRefund = useMemo(
    () => (lastPulls ? lastPulls.reduce((sum, p) => sum + p.refundCoins, 0) : 0),
    [lastPulls],
  );

  const handleSpin = () => {
    const pulls = onSpinLottery(pool);
    if (pulls && pulls.length > 0) {
      setShowRoster(false);
      setLastPulls(pulls);
    }
  };

  const handleSwitchPool = (nextPool: LotteryPoolType) => {
    setPool(nextPool);
    setLastPulls(null);
    setRosterTier('all');
    setRosterPage(0);
  };

  return (
    <div
      data-testid="lottery-view"
      className="flex h-full w-full flex-col overflow-hidden rounded-xl border-2 border-[#6e5a44] bg-[#0b0e14] text-[#ede3d2] shadow-[0_24px_70px_rgba(0,0,0,0.95)]"
    >
      {/* Top Bar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b-2 border-[#4d3f31] bg-[#12161f] px-3 py-2">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 rounded border border-amber-400/75 bg-[#241a0d] px-2.5 py-1 font-pixel text-[10px] tracking-widest text-amber-300">
            <Gift className="h-3.5 w-3.5 text-amber-300" />
            <span>{shopTitle}</span>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              data-testid="lottery-tab-characters"
              onClick={() => handleSwitchPool('character')}
              className={`rounded border-2 px-2.5 py-1 font-pixel text-[8px] sm:text-[9px] whitespace-nowrap cursor-pointer transition-colors ${
                pool === 'character'
                  ? 'border-amber-400 bg-[#3a2a14] text-amber-200'
                  : 'border-[#3f362c] bg-[#171c26] text-[#9e9487] hover:text-white'
              }`}
            >
              STAR LOTTERY
            </button>
            <button
              type="button"
              data-testid="lottery-tab-gear_fx"
              onClick={() => handleSwitchPool('gear_fx')}
              className={`rounded border-2 px-2.5 py-1 font-pixel text-[8px] sm:text-[9px] whitespace-nowrap cursor-pointer transition-colors ${
                pool === 'gear_fx'
                  ? 'border-sky-400 bg-[#10263b] text-sky-200'
                  : 'border-[#3f362c] bg-[#171c26] text-[#9e9487] hover:text-white'
              }`}
            >
              GEAR &amp; FX LOTTERY
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            data-testid="lottery-roster-toggle"
            onClick={() => setShowRoster((v) => !v)}
            className={`flex items-center gap-1 rounded border px-2 py-1 text-[10px] font-bold whitespace-nowrap cursor-pointer ${
              showRoster
                ? 'border-sky-400 bg-sky-950/70 text-sky-200'
                : 'border-[#544637] bg-[#1a1f29] text-[#d9c8ae] hover:border-amber-400'
            }`}
          >
            <ListFilter className="h-3.5 w-3.5" />
            <span>{showRoster ? 'BACK TO SPIN' : `POOL (${ownedCount}/${poolItems.length})`}</span>
          </button>

          <div className="flex items-center gap-1.5 rounded border border-amber-500/70 bg-[#1a150e] px-2.5 py-1">
            <Coins className="h-3.5 w-3.5 text-amber-400" />
            <span data-testid="lottery-coins" className="font-score text-sm text-amber-300">
              {shop.coins}
            </span>
          </div>

          <button
            type="button"
            data-testid="lottery-close-btn"
            onClick={onClose}
            aria-label="Close Lottery"
            className="flex h-8 w-8 items-center justify-center rounded border-2 border-[#6e5a44] bg-[#1b1612] text-[#e7d8c2] hover:border-amber-400 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Drop Rates Strip */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#302821] bg-[#0f131b] px-3 py-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {RARITY_DISPLAY_ORDER.map((r) => {
            const st = RARITY_STYLE[r];
            return (
              <span
                key={r}
                className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[9px] font-black tracking-wide whitespace-nowrap ${st.border} ${st.bg} ${st.text}`}
              >
                <span>{st.label}</span>
                <span>{RARITY_ODDS[r]}%</span>
              </span>
            );
          })}
        </div>

        <span className="text-[10px] font-bold text-[#a99d8e] whitespace-nowrap">
          DUPE REFUND: +{RARITY_DUPE_REFUND.common}C TO +{RARITY_DUPE_REFUND.mythic}C
        </span>
      </div>

      {/* Main Content Stage (Zero Scrollbar) */}
      <div className="flex min-h-0 flex-1 flex-col justify-between overflow-hidden bg-[radial-gradient(circle_at_50%_35%,#1a2233_0%,#0b0e14_72%)] p-3">
        {showRoster ? (
          /* Paginated Pool & Odds Browser */
          <div className="flex min-h-0 flex-1 flex-col justify-between overflow-hidden">
            <div className="mb-2 flex shrink-0 flex-wrap items-center justify-between gap-1.5">
              <div className="flex flex-wrap items-center gap-1">
                {(['all', ...RARITY_DISPLAY_ORDER] as Array<'all' | CosmeticRarity>).map((tier) => {
                  const active = rosterTier === tier;
                  return (
                    <button
                      key={tier}
                      type="button"
                      onClick={() => {
                        setRosterTier(tier);
                        setRosterPage(0);
                      }}
                      className={`rounded border px-2 py-0.5 text-[9px] font-bold uppercase whitespace-nowrap cursor-pointer ${
                        active
                          ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                          : 'border-[#3b342b] bg-[#141822] text-[#9b9287] hover:text-white'
                      }`}
                    >
                      {tier === 'all' ? 'ALL TIERS' : RARITY_STYLE[tier].label}
                    </button>
                  );
                })}
              </div>
              <span className="text-[10px] font-bold text-slate-300">
                OWNED {ownedCount} / {poolItems.length}
              </span>
            </div>

            <div className="grid flex-1 grid-cols-3 sm:grid-cols-4 md:grid-cols-6 content-start gap-2 overflow-hidden">
              {pagedRoster.map((item) => {
                const owned = ownedSet.has(item.id);
                const equipped = shop.equipped[item.category] === item.id;
                const st = RARITY_STYLE[item.rarity];
                const pos =
                  item.category === 'character'
                    ? getCharacterById(item.id as CharacterId).position
                    : null;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (owned) onBuyOrEquip(item);
                    }}
                    className={`relative flex flex-col items-center justify-between rounded-lg border-2 p-2 text-center transition-colors ${
                      RARITY_CARD_BG[item.rarity]
                    } ${owned ? 'cursor-pointer hover:border-white' : 'opacity-70 cursor-default'}`}
                  >
                    <div className="flex w-full items-center justify-between text-[8px] font-black">
                      <span className={st.text}>{st.label}</span>
                      {pos && <span className="text-amber-200">{pos}</span>}
                    </div>
                    <div className="my-1.5 flex h-11 w-11 items-center justify-center">
                      <ItemArtwork item={item} sizeClass="h-11 w-11" />
                    </div>
                    <div className="w-full truncate text-[10px] font-bold text-[#f3e6cf]">
                      {item.name}
                    </div>
                    <div className="mt-1 text-[8px] font-black">
                      {equipped ? (
                        <span className="text-emerald-300">EQUIPPED</span>
                      ) : owned ? (
                        <span className="text-amber-300">OWNED · EQUIP</span>
                      ) : (
                        <span className="text-slate-400">LOCKED</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {rosterTotalPages > 1 && (
              <div className="mt-2 flex shrink-0 items-center justify-center gap-2">
                <button
                  type="button"
                  disabled={clampedRosterPage === 0}
                  onClick={() => setRosterPage((p) => Math.max(0, p - 1))}
                  className="flex items-center gap-0.5 rounded border border-[#4d3f31] bg-[#171b22] px-2.5 py-1 text-[10px] font-bold text-[#e5d4ba] disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="h-3 w-3" /> PREV
                </button>
                <span className="font-mono text-[10px] font-bold text-amber-300">
                  {clampedRosterPage + 1} / {rosterTotalPages}
                </span>
                <button
                  type="button"
                  disabled={clampedRosterPage >= rosterTotalPages - 1}
                  onClick={() => setRosterPage((p) => Math.min(rosterTotalPages - 1, p + 1))}
                  className="flex items-center gap-0.5 rounded border border-[#4d3f31] bg-[#171b22] px-2.5 py-1 text-[10px] font-bold text-[#e5d4ba] disabled:opacity-40 cursor-pointer"
                >
                  NEXT <ChevronRight className="h-3 w-3" />
                </button>
              </div>
            )}
          </div>
        ) : lastPulls ? (
          /* Spin Reveal Stage (1x or 5x Pack) */
          <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 overflow-hidden">
            <div className="flex items-center gap-2.5">
              <span className="font-pixel text-[11px] sm:text-xs text-amber-300">
                {lastPulls.length === 1 ? 'LOTTERY UNLOCK' : '5X PACK RESULTS'}
              </span>
              {totalRefund > 0 && (
                <span className="rounded border border-amber-400/70 bg-amber-950/60 px-2 py-0.5 font-score text-[11px] text-amber-200">
                  DUPE REFUND +{totalRefund}C
                </span>
              )}
            </div>

            <div
              data-testid="lottery-reveal-grid"
              className={`grid w-full gap-2.5 ${
                lastPulls.length === 1
                  ? 'max-w-[300px] grid-cols-1'
                  : 'max-w-[1040px] grid-cols-2 sm:grid-cols-5'
              }`}
            >
              {lastPulls.map((pull, idx) => {
                const { isDuplicate, refundCoins } = pull;
                const item = getCosmeticItem(pull.itemId);
                const st = RARITY_STYLE[pull.rarity];
                const equipped = shop.equipped[item.category] === item.id;
                const isChar = item.category === 'character';
                const charDef = isChar ? getCharacterById(item.id as CharacterId) : null;

                return (
                  <div
                    key={`${item.id}-${idx}`}
                    data-testid={`lottery-pull-${idx}`}
                    className={`flex flex-col items-center justify-between rounded-xl border-2 p-2.5 text-center ${RARITY_CARD_BG[pull.rarity]}`}
                  >
                    <div className="flex w-full items-center justify-between gap-1">
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[8px] font-black uppercase tracking-wider ${st.border} ${st.bg} ${st.text}`}
                      >
                        {st.label}
                      </span>
                      {isDuplicate ? (
                        <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[8px] font-black text-amber-300">
                          DUPE +{refundCoins}C
                        </span>
                      ) : (
                        <span className="rounded bg-emerald-500/25 px-1.5 py-0.5 text-[8px] font-black text-emerald-300">
                          NEW
                        </span>
                      )}
                    </div>

                    <div className="my-2 flex items-center justify-center">
                      {isChar ? (
                        <div className={lastPulls.length === 1 ? 'scale-100' : 'scale-75 -my-4'}>
                          <CharacterBodyPreview
                            equipped={{ ...shop.equipped, character: item.id as CharacterId }}
                            hideCaption
                          />
                        </div>
                      ) : (
                        <ItemArtwork
                          item={item}
                          sizeClass={lastPulls.length === 1 ? 'h-24 w-24' : 'h-16 w-16'}
                        />
                      )}
                    </div>

                    <div className="w-full">
                      <div className="truncate font-pixel text-[9px] sm:text-[10px] text-white">
                        {item.name.toUpperCase()}
                      </div>
                      {charDef ? (
                        <div className="mt-1 text-[9px] font-bold text-slate-300">
                          {charDef.position} · {charDef.heightLabel} · {charDef.abilityCooldown.toFixed(1)}s CD
                        </div>
                      ) : (
                        <div className="mt-1 line-clamp-2 text-[9px] text-slate-300 leading-tight">
                          {item.desc}
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onBuyOrEquip(item)}
                      className={`mt-2 flex w-full items-center justify-center gap-1 rounded border-2 py-1 font-pixel text-[8px] whitespace-nowrap cursor-pointer ${
                        equipped
                          ? 'border-emerald-400 bg-emerald-950/60 text-emerald-200'
                          : 'border-amber-400 bg-amber-500 text-slate-950 hover:bg-amber-400'
                      }`}
                    >
                      {equipped ? (
                        <>
                          <Check className="h-3 w-3" /> EQUIPPED
                        </>
                      ) : (
                        'EQUIP NOW'
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          /* Idle Spotlight Banner */
          <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 overflow-hidden">
            <div className="text-center">
              <div className="inline-flex items-center gap-1.5 rounded border border-rose-400/80 bg-rose-950/50 px-2.5 py-0.5 font-pixel text-[9px] text-rose-200">
                <Crown className="h-3.5 w-3.5 text-rose-300" />
                <span>
                  {pool === 'character'
                    ? 'MYTHIC LEGENDS FEATURED (1% DROP)'
                    : 'MYTHIC HOOP DESTROYERS & PRO GEAR'}
                </span>
              </div>
              <h2 className="mt-1.5 font-pixel text-sm sm:text-base text-white">
                {pool === 'character' ? 'STAR DRAFT LOTTERY' : 'GEAR & FINISHING FX LOTTERY'}
              </h2>
              <p className="mt-1 text-xs text-[#b7aa97]">
                {pool === 'character'
                  ? 'Roll for 61 basketball stars from Common role players up to Mythic legends. Duplicates refund coins.'
                  : 'Roll for hoop-shattering finishing effects, glowing trails, dunks, headwear, shoes, and balls.'}
              </p>
            </div>

            {pool === 'character' ? (
              <div className="grid w-full max-w-[920px] grid-cols-3 sm:grid-cols-5 gap-2">
                {SPOTLIGHT_STARS.map((charId) => {
                  const ch = getCharacterById(charId);
                  const owned = ownedSet.has(charId);
                  return (
                    <div
                      key={charId}
                      className="flex flex-col items-center rounded-xl border-2 border-rose-400/80 bg-[#23101d] p-2 text-center shadow-[0_0_16px_rgba(244,63,94,0.28)]"
                    >
                      <span className="rounded bg-rose-500/25 px-1.5 py-0.5 text-[7px] font-black text-rose-200">
                        MYTHIC · {ch.position}
                      </span>
                      <div className="-my-3 scale-75">
                        <CharacterBodyPreview
                          equipped={{ ...shop.equipped, character: charId }}
                          hideCaption
                        />
                      </div>
                      <div className="w-full truncate font-pixel text-[8px] text-white">
                        {ch.name.toUpperCase()}
                      </div>
                      <div className="mt-0.5 text-[8px] font-bold text-amber-200">
                        {owned ? 'OWNED' : `${ch.abilityName}`}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="grid w-full max-w-[920px] grid-cols-3 sm:grid-cols-5 gap-2">
                {gearSpotlight.map((item) => {
                  const st = RARITY_STYLE[item.rarity];
                  const owned = ownedSet.has(item.id);
                  return (
                    <div
                      key={item.id}
                      className={`flex flex-col items-center rounded-xl border-2 p-2.5 text-center ${RARITY_CARD_BG[item.rarity]}`}
                    >
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[7px] font-black uppercase ${st.border} ${st.bg} ${st.text}`}
                      >
                        {st.label}
                      </span>
                      <div className="my-2 flex h-16 w-16 items-center justify-center">
                        <ItemArtwork item={item} sizeClass="h-16 w-16" />
                      </div>
                      <div className="w-full truncate font-pixel text-[8px] text-white">
                        {item.name.toUpperCase()}
                      </div>
                      <div className="mt-0.5 text-[8px] font-bold text-amber-200">
                        {owned ? 'OWNED' : item.category.toUpperCase()}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Bottom Spin Action Bar (Single Spin Only) */}
        <div className="mt-3 flex shrink-0 flex-wrap items-center justify-center gap-3 border-t border-[#342c24] pt-3">
          <button
            type="button"
            data-testid="lottery-spin-1x"
            disabled={!canSpinSingle}
            onClick={handleSpin}
            className={`flex items-center gap-2 rounded-lg border-2 px-6 py-2.5 font-pixel text-xs sm:text-sm whitespace-nowrap transition-transform active:translate-y-[1px] ${
              canSpinSingle
                ? 'border-amber-300 bg-[#b45309] hover:bg-[#d97706] text-[#fef08a] cursor-pointer shadow-[0_4px_0_#451a03]'
                : 'border-slate-700 bg-slate-900 text-slate-500 cursor-not-allowed'
            }`}
          >
            <Sparkles className="h-4 w-4" />
            <span>SPIN · {prices.single}C</span>
          </button>

          {!canSpinSingle && (
            <span className="text-[11px] font-bold text-amber-300">
              Clear Story stages or Dungeon floors to earn more coins.
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
