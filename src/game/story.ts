import { COSMETIC_CATALOG, RARITY_DUPE_REFUND, getCosmeticById } from './cosmetics';
import type {
  CharacterId,
  CosmeticId,
  DifficultyId,
  DungeonLootDrop,
  DungeonProgress,
  ModifierId,
  StoryProgress,
  StoryStageNode,
} from './types';

export const STORY_PROGRESS_KEY = 'hoop_story_world1_progress_v1';
export const DUNGEON_PROGRESS_KEY = 'hoop_story_dungeon_progress_v1';
export const STORY_TARGET_SCORE = 15;

export const WORLD_1_NODES: StoryStageNode[] = [
  {
    id: 'w1-1',
    code: '1-1',
    title: 'ROOFTOP RUN',
    subtitle: 'First run under golden city lights',
    kind: 'stage',
    mapX: 11,
    mapY: 70,
    requiresStageId: null,
    arenaId: 'rooftop',
    rivalId: 'char_reaves',
    difficulty: 'easy',
    modifierId: 'standard',
    firstClearCoins: 420,
    repeatCoins: 160,
    bossDropChance: 0,
    dialogue: [
      {
        speaker: 'rival',
        text: 'New face on the roof. First to 15 takes the keys to this court.',
      },
      {
        speaker: 'player',
        text: 'Check ball. Let us see if your jumper holds up in the wind.',
      },
      {
        speaker: 'rival',
        text: 'Watch the lean on your landings. Talk is cheap once the whistle blows.',
      },
    ],
  },
  {
    id: 'w1-2',
    code: '1-2',
    title: 'BOARDWALK HEAT',
    subtitle: 'Salt air and quick hands by the pier',
    kind: 'stage',
    mapX: 25,
    mapY: 50,
    requiresStageId: 'w1-1',
    arenaId: 'beach',
    rivalId: 'char_dwhite',
    difficulty: 'normal',
    modifierId: 'standard',
    firstClearCoins: 560,
    repeatCoins: 210,
    bossDropChance: 0,
    dialogue: [
      {
        speaker: 'rival',
        text: 'Heard you cleared the roof. Down by the water, nobody gets clean looks.',
      },
      {
        speaker: 'player',
        text: 'Good. I did not walk all this way for open layups.',
      },
      {
        speaker: 'rival',
        text: 'Keep your dribble tight. I am swatting anything flat.',
      },
    ],
  },
  {
    id: 'w1-shop-1',
    code: 'SHOP',
    title: 'PIER LOTTERY HUT',
    subtitle: 'Spend World 1 coins on Star & Gear pulls',
    kind: 'shop',
    mapX: 35,
    mapY: 26,
    requiresStageId: 'w1-2',
    arenaId: 'beach',
    rivalId: 'char_custom',
    difficulty: 'easy',
    modifierId: 'standard',
    firstClearCoins: 0,
    repeatCoins: 0,
    bossDropChance: 0,
    dialogue: [],
  },
  {
    id: 'w1-3',
    code: '1-3',
    title: 'FROST TOWER',
    subtitle: 'Mid-boss duel on frozen glass',
    kind: 'boss',
    mapX: 46,
    mapY: 62,
    requiresStageId: 'w1-2',
    arenaId: 'ice',
    rivalId: 'char_ant',
    difficulty: 'normal',
    modifierId: 'standard',
    firstClearCoins: 760,
    repeatCoins: 290,
    bossDropChance: 0.12,
    dialogue: [
      {
        speaker: 'rival',
        text: 'Ice floor slows most hoopers down. Me? I just jump right over it.',
      },
      {
        speaker: 'player',
        text: 'Big talk for a mid-map gatekeeper. Hope your rim is bolted down.',
      },
      {
        speaker: 'rival',
        text: 'Beat me to 15 and maybe I join your squad. Until then, duck.',
      },
    ],
  },
  {
    id: 'w1-4',
    code: '1-4',
    title: 'VARSITY CLASSIC',
    subtitle: 'Packed bleachers and midrange Clinics',
    kind: 'stage',
    mapX: 61,
    mapY: 42,
    requiresStageId: 'w1-3',
    arenaId: 'gym',
    rivalId: 'char_booker',
    difficulty: 'hard',
    modifierId: 'standard',
    firstClearCoins: 880,
    repeatCoins: 340,
    bossDropChance: 0,
    dialogue: [
      {
        speaker: 'rival',
        text: 'Full house tonight. Every seat in the gym came to watch footwork.',
      },
      {
        speaker: 'player',
        text: 'Let them watch. Post fades and green releases all game.',
      },
      {
        speaker: 'rival',
        text: 'Give me an inch of space and the net will not even move.',
      },
    ],
  },
  {
    id: 'w1-shop-2',
    code: 'SHOP',
    title: 'STAR LOTTERY HALL',
    subtitle: 'High-roller pulls before the final run',
    kind: 'shop',
    mapX: 71,
    mapY: 22,
    requiresStageId: 'w1-4',
    arenaId: 'gym',
    rivalId: 'char_custom',
    difficulty: 'easy',
    modifierId: 'standard',
    firstClearCoins: 0,
    repeatCoins: 0,
    bossDropChance: 0,
    dialogue: [],
  },
  {
    id: 'w1-5',
    code: '1-5',
    title: 'LUNAR TRIAL',
    subtitle: 'Low-gravity sky duel at the dome',
    kind: 'boss',
    mapX: 78,
    mapY: 64,
    requiresStageId: 'w1-4',
    arenaId: 'lunar',
    rivalId: 'char_wemby',
    difficulty: 'hard',
    modifierId: 'standard',
    firstClearCoins: 1050,
    repeatCoins: 420,
    bossDropChance: 0.1,
    dialogue: [
      {
        speaker: 'rival',
        text: 'Up here the air is thin and my reach covers half the paint.',
      },
      {
        speaker: 'player',
        text: 'Then I will shoot over the moon or post you up until the glass shakes.',
      },
      {
        speaker: 'rival',
        text: 'Show me a 15-point masterpiece and I might just sign with your roster.',
      },
    ],
  },
  {
    id: 'w1-6',
    code: '1-6',
    title: 'FINAL ARENA',
    subtitle: 'World 1 Championship Boss Battle',
    kind: 'boss',
    mapX: 91,
    mapY: 44,
    requiresStageId: 'w1-5',
    arenaId: 'gym',
    rivalId: 'char_mj',
    difficulty: 'extreme',
    modifierId: 'standard',
    firstClearCoins: 1500,
    repeatCoins: 600,
    bossDropChance: 0.2,
    dialogue: [
      {
        speaker: 'rival',
        text: 'You made it through every court in World 1. Nobody gets this trophy for free.',
      },
      {
        speaker: 'player',
        text: 'Fifteen buckets on the brightest floor. This is what I trained for.',
      },
      {
        speaker: 'rival',
        text: 'No excuses, no soft fouls. Beat me here and the World 1 crown is yours.',
      },
    ],
  },
];

export const WORLD_1_EDGES: Array<[string, string]> = [
  ['w1-1', 'w1-2'],
  ['w1-2', 'w1-shop-1'],
  ['w1-2', 'w1-3'],
  ['w1-3', 'w1-4'],
  ['w1-4', 'w1-shop-2'],
  ['w1-4', 'w1-5'],
  ['w1-5', 'w1-6'],
];

export function createDefaultStoryProgress(): StoryProgress {
  return {
    clearedStageIds: [],
    currentNodeId: 'w1-1',
  };
}

export function loadStoryProgress(): StoryProgress {
  try {
    const raw = window.localStorage.getItem(STORY_PROGRESS_KEY);
    if (!raw) return createDefaultStoryProgress();
    const parsed = JSON.parse(raw) as Partial<StoryProgress>;
    const validIds = new Set(WORLD_1_NODES.map((n) => n.id));
    const clearedStageIds = Array.isArray(parsed.clearedStageIds)
      ? parsed.clearedStageIds.filter((id) => validIds.has(id))
      : [];
    const currentNodeId =
      typeof parsed.currentNodeId === 'string' && validIds.has(parsed.currentNodeId)
        ? parsed.currentNodeId
        : 'w1-1';
    return { clearedStageIds, currentNodeId };
  } catch {
    return createDefaultStoryProgress();
  }
}

export function saveStoryProgress(progress: StoryProgress): void {
  try {
    window.localStorage.setItem(STORY_PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage errors
  }
}

export function isStoryNodeUnlocked(node: StoryStageNode, progress: StoryProgress): boolean {
  if (!node.requiresStageId) return true;
  return progress.clearedStageIds.includes(node.requiresStageId);
}

export function getStoryStageById(stageId: string): StoryStageNode {
  return WORLD_1_NODES.find((n) => n.id === stageId) ?? WORLD_1_NODES[0];
}

export function recordStoryStageClear(progress: StoryProgress, stageId: string): StoryProgress {
  const already = progress.clearedStageIds.includes(stageId);
  const nextCleared = already ? progress.clearedStageIds : [...progress.clearedStageIds, stageId];
  // Advance cursor to the next unlocked playable stage if available
  const nextStage = WORLD_1_NODES.find(
    (n) => n.kind !== 'shop' && n.requiresStageId === stageId,
  );
  return {
    clearedStageIds: nextCleared,
    currentNodeId: nextStage ? nextStage.id : stageId,
  };
}

// ===================== DUNGEON / ENDLESS MODE =====================

const DUNGEON_RIVAL_POOL_EARLY: CharacterId[] = [
  'char_caruso',
  'char_mcconnell',
  'char_reaves',
  'char_hart',
  'char_portis',
  'char_dwhite',
  'char_jrsmith',
  'char_agordon',
  'char_naz',
];

const DUNGEON_RIVAL_POOL_MID: CharacterId[] = [
  'char_brunson',
  'char_cade',
  'char_booker',
  'char_jb',
  'char_tatum',
  'char_ant',
  'char_kat',
  'char_kyrie',
  'char_kawhi',
  'char_harden',
];

const DUNGEON_RIVAL_POOL_BOSS: CharacterId[] = [
  'char_luka',
  'char_shai',
  'char_giannis',
  'char_jokic',
  'char_curry',
  'char_lebron',
  'char_kd',
  'char_wemby',
  'char_mj',
  'char_kobe',
  'char_shaq',
  'char_kareem',
  'char_duncan',
];

const DUNGEON_MODIFIERS: ModifierId[] = [
  'standard',
  'tall_rim',
  'short_rim',
  'wind_gust',
  'moon_boots',
  'double_rim',
  'steel_ball',
  'magnet_rim',
  'long_arms',
];

export interface DungeonFloorConfig {
  floor: number;
  isBossFloor: boolean;
  title: string;
  rivalId: CharacterId;
  difficulty: DifficultyId;
  targetScore: number;
  modifierId: ModifierId;
  coinReward: number;
}

export function getDungeonFloorConfig(floor: number): DungeonFloorConfig {
  const safeFloor = Math.max(1, Math.floor(floor));
  const isBossFloor = safeFloor % 3 === 0;
  const seed = safeFloor * 2654435761;
  const pick = <T,>(arr: T[], salt: number): T =>
    arr[Math.abs((seed ^ (salt * 1597334677)) % arr.length)] ?? arr[0];

  let rivalId: CharacterId;
  let difficulty: DifficultyId;
  if (isBossFloor) {
    rivalId = pick(DUNGEON_RIVAL_POOL_BOSS, 11);
    difficulty = safeFloor >= 9 ? 'extreme' : safeFloor >= 6 ? 'hard' : 'normal';
  } else if (safeFloor <= 2) {
    rivalId = pick(DUNGEON_RIVAL_POOL_EARLY, 7);
    difficulty = 'easy';
  } else if (safeFloor <= 5) {
    rivalId = pick(DUNGEON_RIVAL_POOL_MID, 13);
    difficulty = 'normal';
  } else if (safeFloor <= 8) {
    rivalId = pick(DUNGEON_RIVAL_POOL_MID, 19);
    difficulty = 'hard';
  } else {
    rivalId = pick(DUNGEON_RIVAL_POOL_BOSS, 23);
    difficulty = 'extreme';
  }

  const modifierId: ModifierId =
    safeFloor === 1 ? 'standard' : pick(DUNGEON_MODIFIERS, 31);
  const targetScore = isBossFloor ? 7 : 5;
  const coinReward = 140 + safeFloor * 45 + (isBossFloor ? 160 : 0);

  return {
    floor: safeFloor,
    isBossFloor,
    title: isBossFloor ? `FLOOR ${safeFloor} WARDEN` : `FLOOR ${safeFloor} CHAMBER`,
    rivalId,
    difficulty,
    targetScore,
    modifierId,
    coinReward,
  };
}

export function rollDungeonReward(
  floor: number,
  ownedIds: CosmeticId[],
  rng: () => number = Math.random,
): DungeonLootDrop {
  const cfg = getDungeonFloorConfig(floor);
  const coins = cfg.coinReward;
  const ownedSet = new Set<CosmeticId>(ownedIds);

  // Drop table:
  // - Boss floors (every 3rd floor): 24% rare character unlock, otherwise guaranteed gear/dunk/trail/FX drop
  // - Regular floors: 8% rare character unlock, 52% gear/dunk/trail/FX drop, 40% extra coin pouch
  const charChance = cfg.isBossFloor ? 0.24 : 0.08;
  const gearChance = cfg.isBossFloor ? 0.99 : 0.6;
  const roll = rng();

  const characterPool = COSMETIC_CATALOG.filter((c) => c.category === 'character' && c.price > 0);
  const gearPool = COSMETIC_CATALOG.filter((c) => c.category !== 'character' && c.price > 0);

  let chosenId: CosmeticId | null = null;
  if (roll < charChance && characterPool.length > 0) {
    // Prefer unowned characters first, scaled by floor depth
    const unowned = characterPool.filter((c) => !ownedSet.has(c.id));
    const pool = unowned.length > 0 && rng() < 0.78 ? unowned : characterPool;
    // Higher floors unlock rarer tiers more easily
    const tierFiltered =
      floor >= 6
        ? pool
        : pool.filter((c) => c.rarity !== 'mythic' || rng() < 0.15);
    const activePool = tierFiltered.length > 0 ? tierFiltered : pool;
    chosenId = activePool[Math.floor(rng() * activePool.length)]?.id ?? null;
  } else if (roll < gearChance && gearPool.length > 0) {
    const unowned = gearPool.filter((c) => !ownedSet.has(c.id));
    const pool = unowned.length > 0 && rng() < 0.8 ? unowned : gearPool;
    chosenId = pool[Math.floor(rng() * pool.length)]?.id ?? null;
  }

  if (!chosenId) {
    return {
      floor,
      coins: coins + 75,
      itemId: null,
      itemName: null,
      itemCategory: null,
      itemRarity: null,
      isDuplicate: false,
      duplicateRefund: 0,
    };
  }

  const item = getCosmeticById(chosenId);
  const isDuplicate = ownedSet.has(chosenId);
  const duplicateRefund = isDuplicate ? RARITY_DUPE_REFUND[item.rarity] : 0;

  return {
    floor,
    coins,
    itemId: chosenId,
    itemName: item.name,
    itemCategory: item.category,
    itemRarity: item.rarity,
    isDuplicate,
    duplicateRefund,
  };
}

export function loadDungeonProgress(): DungeonProgress {
  try {
    const raw = window.localStorage.getItem(DUNGEON_PROGRESS_KEY);
    if (!raw) return { bestFloor: 0, totalFloorsCleared: 0 };
    const parsed = JSON.parse(raw) as Partial<DungeonProgress>;
    return {
      bestFloor: typeof parsed.bestFloor === 'number' ? Math.max(0, Math.floor(parsed.bestFloor)) : 0,
      totalFloorsCleared:
        typeof parsed.totalFloorsCleared === 'number'
          ? Math.max(0, Math.floor(parsed.totalFloorsCleared))
          : 0,
    };
  } catch {
    return { bestFloor: 0, totalFloorsCleared: 0 };
  }
}

export function saveDungeonProgress(progress: DungeonProgress): void {
  try {
    window.localStorage.setItem(DUNGEON_PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage errors
  }
}
