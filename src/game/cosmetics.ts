import { CHARACTER_ROSTER } from './characters';
import type {
  BallCosmeticId,
  CharacterId,
  CosmeticId,
  CosmeticItem,
  CosmeticRarity,
  DunkAnimId,
  EffectCosmeticId,
  FinishingEffectId,
  HeadgearCosmeticId,
  LotteryPoolType,
  LotteryPullResult,
  ShopState,
  SneakerCosmeticId,
  TrailCosmeticId,
} from './types';

export const SHOP_STORAGE_KEY = 'rim_rattle_shop_v7';
export const SHOP_CODE_STORAGE_KEY = 'hoop_story_shop_code_v1';
export const SHOP_SECRET_CODE = '0821';
export const STARTING_COINS = 350;
export const ABILITY_COOLDOWN_SECONDS = 10.0;

export const RARITY_ORDER: CosmeticRarity[] = [
  'mythic',
  'legendary',
  'epic',
  'rare',
  'uncommon',
  'common',
];

export const RARITY_ODDS: Record<CosmeticRarity, number> = {
  mythic: 1,
  legendary: 4,
  epic: 10,
  rare: 15,
  uncommon: 30,
  common: 40,
};

export const RARITY_DUPE_REFUND: Record<CosmeticRarity, number> = {
  common: 160,
  uncommon: 240,
  rare: 340,
  epic: 480,
  legendary: 680,
  mythic: 900,
};

export const LOTTERY_PRICES: Record<LotteryPoolType, { single: number; multi5: number }> = {
  character: { single: 1000, multi5: 5000 },
  gear_fx: { single: 500, multi5: 2500 },
};

export const FEATURED_SHOP_IDS: CosmeticId[] = [
  'char_wemby',
  'char_curry',
  'char_luka',
  'char_ant',
  'char_dwhite',
  'char_agordon',
  'fin_black_hole',
  'fin_ice_shatter',
  'trail_rainbow',
  'trail_flame',
  'spin_360',
  'crown',
  'pixel_diamond',
  'gold_shimmer',
];

export function getDirectShopPrice(item: CosmeticItem): number {
  if (item.price <= 0) return 0;
  if (item.category === 'character') {
    const byRarity: Record<CosmeticRarity, number> = {
      common: 1500,
      uncommon: 2100,
      rare: 2900,
      epic: 4200,
      legendary: 6200,
      mythic: 9500,
    };
    return byRarity[item.rarity];
  }
  const gearByRarity: Record<CosmeticRarity, number> = {
    common: 750,
    uncommon: 1050,
    rare: 1450,
    epic: 2100,
    legendary: 3200,
    mythic: 4500,
  };
  return gearByRarity[item.rarity];
}

export function loadShopCodeUnlocked(): boolean {
  try {
    return window.localStorage.getItem(SHOP_CODE_STORAGE_KEY) === 'unlocked';
  } catch {
    return false;
  }
}

export function saveShopCodeUnlocked(unlocked: boolean): void {
  try {
    if (unlocked) {
      window.localStorage.setItem(SHOP_CODE_STORAGE_KEY, 'unlocked');
    } else {
      window.localStorage.removeItem(SHOP_CODE_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export const RARITY_STYLE: Record<
  CosmeticRarity,
  { label: string; text: string; bg: string; border: string; glow: string; hex: string }
> = {
  common: {
    label: 'COMMON',
    text: 'text-slate-200',
    bg: 'bg-slate-600/80',
    border: 'border-slate-400',
    glow: 'shadow-slate-500/20',
    hex: '#94a3b8',
  },
  uncommon: {
    label: 'UNCOMMON',
    text: 'text-emerald-200',
    bg: 'bg-emerald-600/85',
    border: 'border-emerald-400',
    glow: 'shadow-emerald-500/30',
    hex: '#10b981',
  },
  rare: {
    label: 'RARE',
    text: 'text-sky-200',
    bg: 'bg-sky-600/85',
    border: 'border-sky-400',
    glow: 'shadow-sky-500/30',
    hex: '#38bdf8',
  },
  epic: {
    label: 'EPIC',
    text: 'text-fuchsia-200',
    bg: 'bg-purple-600/85',
    border: 'border-fuchsia-400',
    glow: 'shadow-fuchsia-500/35',
    hex: '#c084fc',
  },
  legendary: {
    label: 'LEGENDARY',
    text: 'text-amber-100',
    bg: 'bg-amber-500/90',
    border: 'border-amber-300',
    glow: 'shadow-amber-400/40',
    hex: '#f59e0b',
  },
  mythic: {
    label: 'MYTHIC',
    text: 'text-rose-100',
    bg: 'bg-rose-600/95',
    border: 'border-rose-300',
    glow: 'shadow-rose-500/50',
    hex: '#f43f5e',
  },
};

const CHARACTER_CATALOG_ITEMS: CosmeticItem[] = CHARACTER_ROSTER.map((ch) => ({
  id: ch.id,
  category: 'character',
  name: ch.name.toUpperCase(),
  desc: `${ch.position} · ${ch.realName} (${ch.heightLabel}) · ${ch.abilityName}: ${ch.abilityDesc}`,
  price: ch.price,
  rarity: ch.rarity,
  featured: ch.featured,
  badgeText: ch.badgeText ?? ch.position,
  swatchPrimary: ch.jerseyHex,
  swatchSecondary: ch.trimHex,
  swatchAccent: ch.numHex,
}));

export const COSMETIC_CATALOG: CosmeticItem[] = [
  ...CHARACTER_CATALOG_ITEMS,

  // ===================== FINISHING EFFECTS (6 HOOP-DESTROYING FX) =====================
  {
    id: 'fin_rim_inferno',
    category: 'finishing',
    name: 'RIM INFERNO',
    desc: 'Blows a charred hole straight through the glass while flames melt the rim apart.',
    price: 0,
    rarity: 'rare',
    badgeText: 'HOOP DESTROYER',
    swatchPrimary: '#ef4444',
    swatchSecondary: '#f97316',
    swatchAccent: '#fde047',
  },
  {
    id: 'fin_ice_shatter',
    category: 'finishing',
    name: 'FROST SHATTER',
    desc: 'Freezes the hoop solid with icicles, then blows the backboard and iron into ice shards.',
    price: 95,
    rarity: 'epic',
    featured: true,
    badgeText: 'ICE SHATTER',
    swatchPrimary: '#38bdf8',
    swatchSecondary: '#e0f2fe',
    swatchAccent: '#0284c7',
  },
  {
    id: 'fin_lightning_strike',
    category: 'finishing',
    name: 'THUNDER STRIKE',
    desc: 'Drops a forked bolt from the ceiling to crack the backboard and split the rim.',
    price: 85,
    rarity: 'epic',
    swatchPrimary: '#22d3ee',
    swatchSecondary: '#2563eb',
    swatchAccent: '#ffffff',
  },
  {
    id: 'fin_black_hole',
    category: 'finishing',
    name: 'VOID VORTEX',
    desc: 'Opens a black hole that rips the hoop apart and sucks the other player straight in.',
    price: 125,
    rarity: 'mythic',
    featured: true,
    badgeText: 'GRAVITY PULL',
    swatchPrimary: '#7c3aed',
    swatchSecondary: '#111827',
    swatchAccent: '#22d3ee',
  },
  {
    id: 'fin_confetti_cannon',
    category: 'finishing',
    name: 'FINALS CONFETTI',
    desc: 'Blasts open the backboard in gold fireworks while confetti and streamers rain down.',
    price: 110,
    rarity: 'legendary',
    swatchPrimary: '#facc15',
    swatchSecondary: '#ec4899',
    swatchAccent: '#38bdf8',
  },
  {
    id: 'fin_meteor_boom',
    category: 'finishing',
    name: 'DRAGON NOVA',
    desc: 'A fire-breathing emerald dragon bursts right through the glass and snaps the rim.',
    price: 165,
    rarity: 'mythic',
    badgeText: 'DRAGON BREATH',
    swatchPrimary: '#10b981',
    swatchSecondary: '#facc15',
    swatchAccent: '#f97316',
  },

  // ===================== PLAYER EFFECTS =====================
  {
    id: 'fx_classic',
    category: 'effect',
    name: 'ARCADE PULSE',
    desc: 'Fire and electric bursts on blocks, steals, dunks, and greens.',
    price: 0,
    rarity: 'common',
    swatchPrimary: '#f97316',
    swatchSecondary: '#38bdf8',
    swatchAccent: '#4ade80',
  },
  {
    id: 'fx_electric',
    category: 'effect',
    name: 'VOLT SURGE',
    desc: 'High-voltage cyan shockwaves on big plays.',
    price: 75,
    rarity: 'uncommon',
    swatchPrimary: '#22d3ee',
    swatchSecondary: '#a855f7',
    swatchAccent: '#ffffff',
  },
  {
    id: 'fx_inferno',
    category: 'effect',
    name: 'INFERNO BLAZE',
    desc: 'Hot crimson sparks on greens and posterizers.',
    price: 110,
    rarity: 'epic',
    swatchPrimary: '#ef4444',
    swatchSecondary: '#facc15',
    swatchAccent: '#fb923c',
  },
  {
    id: 'fx_cosmic',
    category: 'effect',
    name: 'COSMIC NOVA',
    desc: 'Ultraviolet rings and star sparks on highlights.',
    price: 155,
    rarity: 'epic',
    swatchPrimary: '#7c3aed',
    swatchSecondary: '#f472b6',
    swatchAccent: '#38bdf8',
  },
  {
    id: 'fx_gold_crown',
    category: 'effect',
    name: 'MVP GOLDEN',
    desc: 'Bright gold bursts on every highlight play.',
    price: 210,
    rarity: 'legendary',
    swatchPrimary: '#f59e0b',
    swatchSecondary: '#fef08a',
    swatchAccent: '#ffffff',
  },

  // ===================== GLOWING SHOT TRAILS (UNDER FX) =====================
  {
    id: 'trail_emerald',
    category: 'trail',
    name: 'EMERALD BEAM',
    desc: 'Glowing neon-green energy ribbon behind green shots.',
    price: 0,
    rarity: 'common',
    swatchPrimary: '#22c55e',
    swatchSecondary: '#86efac',
    swatchAccent: '#ffffff',
  },
  {
    id: 'trail_flame',
    category: 'trail',
    name: 'SOLAR FLAME',
    desc: 'Glowing orange-gold fire ribbon streaking behind green shots.',
    price: 70,
    rarity: 'uncommon',
    swatchPrimary: '#f97316',
    swatchSecondary: '#fde047',
    swatchAccent: '#ef4444',
  },
  {
    id: 'trail_lightning',
    category: 'trail',
    name: 'CYAN PLASMA',
    desc: 'Glowing cyan-violet plasma ribbon across the air.',
    price: 105,
    rarity: 'epic',
    swatchPrimary: '#06b6d4',
    swatchSecondary: '#67e8f9',
    swatchAccent: '#c084fc',
  },
  {
    id: 'trail_rainbow',
    category: 'trail',
    name: 'PRISM RAINBOW',
    desc: 'Glowing full-spectrum rainbow ribbon on every green release.',
    price: 150,
    rarity: 'legendary',
    swatchPrimary: '#ec4899',
    swatchSecondary: '#facc15',
    swatchAccent: '#38bdf8',
  },
  {
    id: 'trail_stardust',
    category: 'trail',
    name: 'GOLDEN COMET',
    desc: 'Glowing championship gold comet ribbon with bright sparks.',
    price: 195,
    rarity: 'legendary',
    swatchPrimary: '#eab308',
    swatchSecondary: '#fef9c3',
    swatchAccent: '#f59e0b',
  },

  // ===================== DUNK ANIMATIONS =====================
  {
    id: 'basic_slam',
    category: 'dunk',
    name: 'TWO-HAND SLAM',
    desc: 'Classic two-hand flush and posterizer.',
    price: 0,
    rarity: 'common',
    swatchPrimary: '#ea580c',
    swatchSecondary: '#f8fafc',
  },
  {
    id: 'tomahawk',
    category: 'dunk',
    name: 'TOMAHAWK',
    desc: 'Cock-back overhead hammer slam.',
    price: 60,
    rarity: 'uncommon',
    swatchPrimary: '#dc2626',
    swatchSecondary: '#facc15',
    swatchAccent: '#111111',
  },
  {
    id: 'windmill',
    category: 'dunk',
    name: 'WINDMILL',
    desc: 'Full arm-loop windmill flush.',
    price: 95,
    rarity: 'epic',
    swatchPrimary: '#2563eb',
    swatchSecondary: '#38bdf8',
    swatchAccent: '#ffffff',
  },
  {
    id: 'behind_back',
    category: 'dunk',
    name: 'BEHIND BACK',
    desc: 'Behind-the-back rim wrap slam.',
    price: 135,
    rarity: 'epic',
    swatchPrimary: '#7c3aed',
    swatchSecondary: '#f472b6',
    swatchAccent: '#fef08a',
  },
  {
    id: 'spin_360',
    category: 'dunk',
    name: '360 TORNADO',
    desc: 'Full mid-air 360 spin dunk.',
    price: 175,
    rarity: 'legendary',
    swatchPrimary: '#f59e0b',
    swatchSecondary: '#b91c1c',
    swatchAccent: '#fef08a',
  },

  // ===================== GEAR: HEADGEAR, BALLS, SNEAKERS =====================
  {
    id: 'headband',
    category: 'headgear',
    name: 'HEADBAND',
    desc: 'Old-school 90s terrycloth sweatband.',
    price: 0,
    rarity: 'common',
    swatchPrimary: '#dc2626',
    swatchSecondary: '#ffffff',
  },
  {
    id: 'afro',
    category: 'headgear',
    name: 'RETRO AFRO',
    desc: 'Throwback 16-bit volume.',
    price: 60,
    rarity: 'common',
    swatchPrimary: '#231710',
    swatchSecondary: '#3e291c',
  },
  {
    id: 'goggles',
    category: 'headgear',
    name: 'REC SPECS',
    desc: 'Classic court safety goggles.',
    price: 90,
    rarity: 'rare',
    swatchPrimary: '#38bdf8',
    swatchSecondary: '#1e293b',
  },
  {
    id: 'cap',
    category: 'headgear',
    name: 'SNAPBACK',
    desc: 'Backwards blacktop cap.',
    price: 130,
    rarity: 'epic',
    swatchPrimary: '#1d4ed8',
    swatchSecondary: '#facc15',
  },
  {
    id: 'crown',
    category: 'headgear',
    name: 'HOOP CROWN',
    desc: '16-bit gold king crown.',
    price: 240,
    rarity: 'legendary',
    swatchPrimary: '#facc15',
    swatchSecondary: '#b91c1c',
  },

  {
    id: 'classic_90s',
    category: 'ball',
    name: '90S LEATHER',
    desc: 'Regulation orange pebbled leather.',
    price: 0,
    rarity: 'common',
    swatchPrimary: '#e05d19',
    swatchSecondary: '#1b1410',
  },
  {
    id: 'aba_tricolor',
    category: 'ball',
    name: 'ABA PRO',
    desc: 'Red, white, and blue retro panels.',
    price: 65,
    rarity: 'uncommon',
    swatchPrimary: '#dc2626',
    swatchSecondary: '#2563eb',
    swatchAccent: '#ffffff',
  },
  {
    id: 'blacktop_gold',
    category: 'ball',
    name: 'BLACKTOP',
    desc: 'Matte black with gold seams.',
    price: 110,
    rarity: 'epic',
    swatchPrimary: '#1e293b',
    swatchSecondary: '#facc15',
  },
  {
    id: 'fireball',
    category: 'ball',
    name: 'ON FIRE',
    desc: 'Hot-streak flame basketball.',
    price: 160,
    rarity: 'epic',
    swatchPrimary: '#f97316',
    swatchSecondary: '#fde047',
    swatchAccent: '#b91c1c',
  },
  {
    id: 'pixel_diamond',
    category: 'ball',
    name: 'ICE DIAMOND',
    desc: 'Faceted cyan pixel gem ball.',
    price: 230,
    rarity: 'legendary',
    swatchPrimary: '#22d3ee',
    swatchSecondary: '#e0f2fe',
  },

  {
    id: 'retro_white',
    category: 'sneaker',
    name: 'COURT HI-TOP',
    desc: 'Clean white leather 90s hi-tops.',
    price: 0,
    rarity: 'common',
    swatchPrimary: '#f8fafc',
    swatchSecondary: '#dc2626',
  },
  {
    id: 'bred_1s',
    category: 'sneaker',
    name: 'BRED 1S',
    desc: 'Black and red court kicks.',
    price: 55,
    rarity: 'common',
    swatchPrimary: '#111827',
    swatchSecondary: '#dc2626',
  },
  {
    id: 'neon_volt',
    category: 'sneaker',
    name: 'VOLT RUNNER',
    desc: 'Bright neon yellow hi-tops.',
    price: 95,
    rarity: 'uncommon',
    swatchPrimary: '#a3e635',
    swatchSecondary: '#111827',
  },
  {
    id: 'gold_shimmer',
    category: 'sneaker',
    name: 'FINALS GOLD',
    desc: 'Gold championship kicks.',
    price: 180,
    rarity: 'legendary',
    swatchPrimary: '#f59e0b',
    swatchSecondary: '#fef3c7',
  },
];

export function createDefaultShopState(): ShopState {
  return {
    coins: STARTING_COINS,
    ownedIds: [
      'char_custom',
      'fin_rim_inferno',
      'headband',
      'classic_90s',
      'retro_white',
      'basic_slam',
      'fx_classic',
      'trail_emerald',
    ],
    equipped: {
      character: 'char_custom',
      finishing: 'fin_rim_inferno',
      headgear: 'headband',
      ball: 'classic_90s',
      sneaker: 'retro_white',
      dunk: 'basic_slam',
      effect: 'fx_classic',
      trail: 'trail_emerald',
    },
  };
}

export function loadShopState(): ShopState {
  try {
    const raw =
      window.localStorage.getItem(SHOP_STORAGE_KEY) ??
      window.localStorage.getItem('rim_rattle_shop_v6');
    if (!raw) return createDefaultShopState();
    const parsed = JSON.parse(raw) as Partial<ShopState>;
    const defaults = createDefaultShopState();
    const validIds = new Set(COSMETIC_CATALOG.map((c) => c.id));
    const ownedIds = Array.isArray(parsed.ownedIds)
      ? Array.from(
          new Set([
            ...defaults.ownedIds,
            ...parsed.ownedIds.filter((id): id is CosmeticId => validIds.has(id as CosmeticId)),
          ]),
        )
      : defaults.ownedIds;
    const eqChar = parsed.equipped?.character;
    return {
      coins:
        typeof parsed.coins === 'number' && parsed.coins >= 0
          ? Math.floor(parsed.coins)
          : defaults.coins,
      ownedIds,
      equipped: {
        character:
          eqChar && validIds.has(eqChar) ? (eqChar as CharacterId) : defaults.equipped.character,
        finishing:
          (parsed.equipped?.finishing as FinishingEffectId) || defaults.equipped.finishing,
        headgear: (parsed.equipped?.headgear as HeadgearCosmeticId) || defaults.equipped.headgear,
        ball: (parsed.equipped?.ball as BallCosmeticId) || defaults.equipped.ball,
        sneaker: (parsed.equipped?.sneaker as SneakerCosmeticId) || defaults.equipped.sneaker,
        dunk: (parsed.equipped?.dunk as DunkAnimId) || defaults.equipped.dunk,
        effect: (parsed.equipped?.effect as EffectCosmeticId) || defaults.equipped.effect,
        trail: (parsed.equipped?.trail as TrailCosmeticId) || defaults.equipped.trail,
      },
    };
  } catch {
    return createDefaultShopState();
  }
}

export function saveShopState(state: ShopState): void {
  try {
    window.localStorage.setItem(SHOP_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function getCosmeticById(id: CosmeticId): CosmeticItem {
  return COSMETIC_CATALOG.find((item) => item.id === id) ?? COSMETIC_CATALOG[0];
}

export const getCosmeticItem = getCosmeticById;

export function purchaseOrEquipCosmetic(
  state: ShopState,
  itemId: CosmeticId,
): { next: ShopState; action: 'equipped' | 'purchased' | 'insufficient' } {
  const item = getCosmeticById(itemId);
  const owned = state.ownedIds.includes(itemId);

  if (owned) {
    return {
      action: 'equipped',
      next: {
        ...state,
        equipped: {
          ...state.equipped,
          [item.category]: itemId,
        },
      },
    };
  }

  if (state.coins < item.price) {
    return { action: 'insufficient', next: state };
  }

  return {
    action: 'purchased',
    next: {
      coins: state.coins - item.price,
      ownedIds: [...state.ownedIds, itemId],
      equipped: {
        ...state.equipped,
        [item.category]: itemId,
      },
    },
  };
}

export function purchaseDirectShopItem(
  state: ShopState,
  itemId: CosmeticId,
): { next: ShopState; action: 'equipped' | 'purchased' | 'insufficient'; cost: number } {
  const item = getCosmeticById(itemId);
  const owned = state.ownedIds.includes(itemId);
  if (owned) {
    return {
      action: 'equipped',
      cost: 0,
      next: {
        ...state,
        equipped: {
          ...state.equipped,
          [item.category]: itemId,
        },
      },
    };
  }
  const cost = getDirectShopPrice(item);
  if (state.coins < cost) {
    return { action: 'insufficient', cost, next: state };
  }
  return {
    action: 'purchased',
    cost,
    next: {
      coins: state.coins - cost,
      ownedIds: [...state.ownedIds, itemId],
      equipped: {
        ...state.equipped,
        [item.category]: itemId,
      },
    },
  };
}

export function grantCosmeticOrRefund(
  state: ShopState,
  itemId: CosmeticId,
): { next: ShopState; isDuplicate: boolean; refundCoins: number; item: CosmeticItem } {
  const item = getCosmeticById(itemId);
  const isDuplicate = state.ownedIds.includes(itemId);
  if (isDuplicate) {
    const refundCoins = RARITY_DUPE_REFUND[item.rarity];
    return {
      isDuplicate: true,
      refundCoins,
      item,
      next: {
        ...state,
        coins: state.coins + refundCoins,
      },
    };
  }
  return {
    isDuplicate: false,
    refundCoins: 0,
    item,
    next: {
      ...state,
      ownedIds: [...state.ownedIds, itemId],
    },
  };
}

export function awardCoins(state: ShopState, amount: number): ShopState {
  if (amount <= 0) return state;
  return {
    ...state,
    coins: state.coins + Math.floor(amount),
  };
}

export function getLotteryPoolItems(pool: LotteryPoolType): CosmeticItem[] {
  return COSMETIC_CATALOG.filter((item) => {
    // Exclude free starter items so players never roll default starter gear
    if (item.price <= 0) return false;
    if (pool === 'character') return item.category === 'character';
    return item.category !== 'character';
  });
}

export function rollLotteryRarity(rng: () => number = Math.random): CosmeticRarity {
  const roll = rng() * 100;
  let acc = 0;
  const order: CosmeticRarity[] = ['mythic', 'legendary', 'epic', 'rare', 'uncommon', 'common'];
  for (const rarity of order) {
    acc += RARITY_ODDS[rarity];
    if (roll < acc) return rarity;
  }
  return 'common';
}

export function spinLottery(
  state: ShopState,
  pool: LotteryPoolType,
  count: 1 | 5,
  rng: () => number = Math.random,
): {
  ok: boolean;
  next: ShopState;
  pulls: LotteryPullResult[];
  totalCost: number;
  totalRefund: number;
} {
  const totalCost = count === 5 ? LOTTERY_PRICES[pool].multi5 : LOTTERY_PRICES[pool].single;
  if (state.coins < totalCost) {
    return { ok: false, next: state, pulls: [], totalCost, totalRefund: 0 };
  }

  const poolItems = getLotteryPoolItems(pool);
  const ownedSet = new Set<CosmeticId>(state.ownedIds);
  const pulls: LotteryPullResult[] = [];
  let totalRefund = 0;

  for (let i = 0; i < count; i++) {
    const rolledRarity = rollLotteryRarity(rng);
    let candidates = poolItems.filter((it) => it.rarity === rolledRarity);
    if (candidates.length === 0) {
      // Fallback to nearest available rarity if a pool ever lacks a tier
      candidates = poolItems;
    }
    const chosen = candidates[Math.floor(rng() * candidates.length)] ?? poolItems[0];
    const isDuplicate = ownedSet.has(chosen.id);
    const refundCoins = isDuplicate ? RARITY_DUPE_REFUND[chosen.rarity] : 0;
    if (isDuplicate) {
      totalRefund += refundCoins;
    } else {
      ownedSet.add(chosen.id);
    }

    pulls.push({
      itemId: chosen.id,
      category: chosen.category,
      name: chosen.name,
      rarity: chosen.rarity,
      isDuplicate,
      refundCoins,
      swatchPrimary: chosen.swatchPrimary,
      swatchSecondary: chosen.swatchSecondary,
      swatchAccent: chosen.swatchAccent,
    });
  }

  const next: ShopState = {
    ...state,
    coins: state.coins - totalCost + totalRefund,
    ownedIds: Array.from(ownedSet),
  };

  return { ok: true, next, pulls, totalCost, totalRefund };
}
