import type {
  CameraMode,
  CareerStats,
  CoinBreakdown,
  ContestLabel,
  CourtSizeConfig,
  CourtSizeId,
  DifficultyConfig,
  DifficultyId,
  GraphicsQuality,
  MatchStats,
  PhysicsWorld,
  TargetScoreOption,
  TeamId,
  TeamInput,
} from './types';

export const DEFAULT_TARGET_SCORE: TargetScoreOption = 5;
export const TARGET_SCORE_OPTIONS: TargetScoreOption[] = [3, 5, 10, 15];
export const STATS_STORAGE_KEY = 'rim_rattle_career_stats_v3';
export const SETTINGS_STORAGE_KEY = 'rim_rattle_settings_v1';

export function loadTargetScore(): TargetScoreOption {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_TARGET_SCORE;
    const parsed = JSON.parse(raw) as { targetScore?: number };
    if (
      parsed.targetScore === 3 ||
      parsed.targetScore === 5 ||
      parsed.targetScore === 10 ||
      parsed.targetScore === 15
    ) {
      return parsed.targetScore;
    }
    return DEFAULT_TARGET_SCORE;
  } catch {
    return DEFAULT_TARGET_SCORE;
  }
}

export function saveTargetScore(targetScore: TargetScoreOption): void {
  try {
    const existingRaw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    const existing = existingRaw ? (JSON.parse(existingRaw) as Record<string, unknown>) : {};
    window.localStorage.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify({ ...existing, targetScore }),
    );
  } catch {
    // Ignore storage errors
  }
}

export function loadGraphicsQuality(): GraphicsQuality {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return 'medium';
    const parsed = JSON.parse(raw) as { quality?: string };
    if (parsed.quality === 'low' || parsed.quality === 'medium' || parsed.quality === 'high') {
      return parsed.quality;
    }
    return 'medium';
  } catch {
    return 'medium';
  }
}

export function saveGraphicsQuality(quality: GraphicsQuality): void {
  try {
    const existingRaw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    const existing = existingRaw ? (JSON.parse(existingRaw) as Record<string, unknown>) : {};
    window.localStorage.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify({ ...existing, quality }),
    );
  } catch {
    // Ignore storage errors
  }
}

export function loadShotMeterEnabled(): boolean {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return true;
    const parsed = JSON.parse(raw) as { shotMeterEnabled?: boolean };
    return typeof parsed.shotMeterEnabled === 'boolean' ? parsed.shotMeterEnabled : true;
  } catch {
    return true;
  }
}

export function saveShotMeterEnabled(enabled: boolean): void {
  try {
    const existingRaw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    const existing = existingRaw ? (JSON.parse(existingRaw) as Record<string, unknown>) : {};
    window.localStorage.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify({ ...existing, shotMeterEnabled: enabled }),
    );
  } catch {
    // Ignore storage errors
  }
}

export function loadSkillsEnabled(): boolean {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return true;
    const parsed = JSON.parse(raw) as { skillsEnabled?: boolean };
    return typeof parsed.skillsEnabled === 'boolean' ? parsed.skillsEnabled : true;
  } catch {
    return true;
  }
}

export function saveSkillsEnabled(enabled: boolean): void {
  try {
    const existingRaw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    const existing = existingRaw ? (JSON.parse(existingRaw) as Record<string, unknown>) : {};
    window.localStorage.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify({ ...existing, skillsEnabled: enabled }),
    );
  } catch {
    // Ignore storage errors
  }
}

export function loadCameraMode(): CameraMode {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return 'broadcast';
    const parsed = JSON.parse(raw) as { cameraMode?: string };
    return parsed.cameraMode === 'follow' ? 'follow' : 'broadcast';
  } catch {
    return 'broadcast';
  }
}

export function saveCameraMode(cameraMode: CameraMode): void {
  try {
    const existingRaw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    const existing = existingRaw ? (JSON.parse(existingRaw) as Record<string, unknown>) : {};
    window.localStorage.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify({ ...existing, cameraMode }),
    );
  } catch {
    // Ignore storage errors
  }
}

export const COURT_SIZES: Record<CourtSizeId, CourtSizeConfig> = {
  short: {
    id: 'short',
    label: 'SHORT',
    shortDesc: 'Tight half-court 1v1 duels',
    halfWidth: 5.8,
    spawnOffset: 2.75,
  },
  medium: {
    id: 'medium',
    label: 'MEDIUM',
    shortDesc: 'Classic 1v1 arcade court',
    halfWidth: 7.4,
    spawnOffset: 3.45,
  },
  long: {
    id: 'long',
    label: 'LONG',
    shortDesc: 'Full-court deep range bombs',
    halfWidth: 9.2,
    spawnOffset: 4.3,
  },
};

export const COURT_SIZE_ORDER: CourtSizeId[] = ['short', 'medium', 'long'];

/**
 * Tuned difficulty profiles:
 * Easy, Normal, and Hard are noticeably more approachable & fair with reduced AI steal spam,
 * while Extreme stays genuinely intense.
 */
export const DIFFICULTIES: Record<DifficultyId, DifficultyConfig> = {
  easy: {
    id: 'easy',
    label: 'EASY',
    shortDesc: 'Chill AI, no dunks, very forgiving aim',
    thinkMin: 0.56,
    thinkMax: 0.88,
    tipoffDelay: 1.05,
    shotErrorX: 3.05,
    shotErrorY: 2.55,
    blockChance: 0.08,
    stealChance: 0.05,
    dunkAggression: 0.0,
    canDunk: false,
    winCoins: 8,
  },
  normal: {
    id: 'normal',
    label: 'NORMAL',
    shortDesc: 'Fun arcade pace, no CPU dunks & fair timing',
    thinkMin: 0.34,
    thinkMax: 0.54,
    tipoffDelay: 0.65,
    shotErrorX: 1.72,
    shotErrorY: 1.38,
    blockChance: 0.32,
    stealChance: 0.16,
    dunkAggression: 0.0,
    canDunk: false,
    winCoins: 14,
  },
  hard: {
    id: 'hard',
    label: 'HARD',
    shortDesc: 'Smart jumpers & competitive rim D',
    thinkMin: 0.17,
    thinkMax: 0.29,
    tipoffDelay: 0.26,
    shotErrorX: 0.82,
    shotErrorY: 0.68,
    blockChance: 0.58,
    stealChance: 0.34,
    dunkAggression: 0.62,
    canDunk: true,
    winCoins: 22,
  },
  extreme: {
    id: 'extreme',
    label: 'EXTREME',
    shortDesc: 'Elite reflex, lockdown D & clutch aim',
    thinkMin: 0.05,
    thinkMax: 0.11,
    tipoffDelay: 0.06,
    shotErrorX: 0.2,
    shotErrorY: 0.16,
    blockChance: 0.88,
    stealChance: 0.56,
    dunkAggression: 0.92,
    canDunk: true,
    winCoins: 34,
  },
};

export const DIFFICULTY_ORDER: DifficultyId[] = ['easy', 'normal', 'hard', 'extreme'];

export function createEmptyMatchStats(): MatchStats {
  return {
    points: 0,
    blocks: 0,
    steals: 0,
    dunks: 0,
    shotsMade: 0,
    shotsAttempted: 0,
    swishes: 0,
    andOnes: 0,
  };
}

export function getContestLabel(percent: number): ContestLabel {
  if (percent < 15) return 'WIDE OPEN';
  if (percent < 40) return 'OPEN';
  if (percent < 70) return 'CONTESTED';
  if (percent < 90) return 'HEAVILY CONTESTED';
  return 'SMOTHERED';
}

export function createDefaultStats(): CareerStats {
  return {
    wins: 0,
    matches: 0,
    winStreak: 0,
    bestStreak: 0,
    totalPoints: 0,
    totalBlocks: 0,
    totalSteals: 0,
    totalDunks: 0,
    totalSwishes: 0,
    totalShotsMade: 0,
    totalShotsAttempted: 0,
    totalAndOnes: 0,
  };
}

export function loadCareerStats(): CareerStats {
  try {
    const raw = window.localStorage.getItem(STATS_STORAGE_KEY);
    if (!raw) return createDefaultStats();
    const parsed = JSON.parse(raw) as Partial<CareerStats>;
    const d = createDefaultStats();
    return {
      wins: typeof parsed.wins === 'number' ? parsed.wins : d.wins,
      matches: typeof parsed.matches === 'number' ? parsed.matches : d.matches,
      winStreak: typeof parsed.winStreak === 'number' ? parsed.winStreak : d.winStreak,
      bestStreak: typeof parsed.bestStreak === 'number' ? parsed.bestStreak : d.bestStreak,
      totalPoints: typeof parsed.totalPoints === 'number' ? parsed.totalPoints : d.totalPoints,
      totalBlocks: typeof parsed.totalBlocks === 'number' ? parsed.totalBlocks : d.totalBlocks,
      totalSteals: typeof parsed.totalSteals === 'number' ? parsed.totalSteals : d.totalSteals,
      totalDunks: typeof parsed.totalDunks === 'number' ? parsed.totalDunks : d.totalDunks,
      totalSwishes: typeof parsed.totalSwishes === 'number' ? parsed.totalSwishes : d.totalSwishes,
      totalShotsMade:
        typeof parsed.totalShotsMade === 'number' ? parsed.totalShotsMade : d.totalShotsMade,
      totalShotsAttempted:
        typeof parsed.totalShotsAttempted === 'number'
          ? parsed.totalShotsAttempted
          : d.totalShotsAttempted,
      totalAndOnes: typeof parsed.totalAndOnes === 'number' ? parsed.totalAndOnes : d.totalAndOnes,
    };
  } catch {
    return createDefaultStats();
  }
}

export function recordMatchStats(
  current: CareerStats,
  playerWon: boolean,
  match: MatchStats,
): CareerStats {
  const nextStreak = playerWon ? current.winStreak + 1 : 0;
  return {
    wins: current.wins + (playerWon ? 1 : 0),
    matches: current.matches + 1,
    winStreak: nextStreak,
    bestStreak: Math.max(current.bestStreak, nextStreak),
    totalPoints: current.totalPoints + match.points,
    totalBlocks: current.totalBlocks + match.blocks,
    totalSteals: current.totalSteals + match.steals,
    totalDunks: current.totalDunks + match.dunks,
    totalSwishes: current.totalSwishes + match.swishes,
    totalShotsMade: current.totalShotsMade + match.shotsMade,
    totalShotsAttempted: current.totalShotsAttempted + match.shotsAttempted,
    totalAndOnes: current.totalAndOnes + match.andOnes,
  };
}

export function saveCareerStats(stats: CareerStats): void {
  try {
    window.localStorage.setItem(STATS_STORAGE_KEY, JSON.stringify(stats));
  } catch {
    // Ignore storage errors
  }
}

export function checkMatchWinner(
  blueScore: number,
  redScore: number,
  targetScore: number,
): TeamId | null {
  if (blueScore >= targetScore) return 'blue';
  if (redScore >= targetScore) return 'red';
  return null;
}

/**
 * Itemized match coin reward driven directly by tracked performance stats.
 */
export function calculateMatchCoinBreakdown(
  difficulty: DifficultyId,
  playerWon: boolean,
  stats: MatchStats,
): CoinBreakdown {
  // Sandbox 1v1 pays much smaller coin amounts so Story Mode & Dungeon Mode drive big progression.
  const cfg = DIFFICULTIES[difficulty];
  const pointsCoins = Math.min(25, stats.points * 1);
  const blocksCoins = Math.min(14, stats.blocks * 2);
  const stealsCoins = Math.min(14, stats.steals * 2);
  const dunksCoins = Math.min(12, stats.dunks * 2);
  const andOneCoins = Math.min(12, stats.andOnes * 3);
  const fgRatio = stats.shotsAttempted > 0 ? Math.min(1, stats.shotsMade / stats.shotsAttempted) : 0;
  const accuracyCoins = stats.shotsMade > 0 ? Math.round(fgRatio * 5) : 0;
  const winCoins = playerWon ? cfg.winCoins : 3;
  const total =
    pointsCoins +
    blocksCoins +
    stealsCoins +
    dunksCoins +
    andOneCoins +
    accuracyCoins +
    winCoins;

  return {
    pointsCoins,
    blocksCoins,
    stealsCoins,
    dunksCoins,
    accuracyCoins,
    andOneCoins,
    winCoins,
    total,
  };
}

export function calculateMatchCoinReward(
  difficulty: DifficultyId,
  playerWon: boolean,
  stats: MatchStats,
): number {
  return calculateMatchCoinBreakdown(difficulty, playerWon, stats).total;
}

/**
 * 1v1 AI controller driven by Easy / Normal / Hard / Extreme timing & accuracy profiles.
 * - Clean glitch-free shooting: always holds past MIN_SHOT_HOLD_TIME (0.18s) toward the faster
 *   top-of-bar green zone (~0.45s) unless explicitly driving for a dunk, and never fires from behind backboard!
 * - Harder for AI to spam steals (reduced steal frequency & tighter reach).
 * - Actively jumps toward loose balls while obeying Easy/Normal tip-off delay.
 */
export function computeAiTeamInput(
  world: PhysicsWorld,
  team: TeamId,
  dt: number,
  rng: () => number = Math.random,
  difficultyOverride?: DifficultyId,
): TeamInput {
  const player = world.players.find((p) => p.team === team);
  if (!player) {
    return {
      actionHeld: false,
      actionJustPressed: false,
      actionJustReleased: false,
      leanDir: 0,
    };
  }

  const diff = DIFFICULTIES[difficultyOverride ?? world.difficulty];
  const ball = world.ball;
  const targetHoop = team === 'blue' ? world.hoops[1] : world.hoops[0];
  const ownHoop = team === 'blue' ? world.hoops[0] : world.hoops[1];
  const dirToTarget: 1 | -1 = team === 'blue' ? 1 : -1;

  player.aiThinkTimer -= dt;

  // Respect tip-off freeze on Easy & Normal so CPU never instantly leaps on tip-off
  if (world.tipoffFreezeTimer > 0 && (diff.id === 'easy' || diff.id === 'normal')) {
    return {
      actionHeld: false,
      actionJustPressed: false,
      actionJustReleased: player.isHoldingAction,
      leanDir: 0,
    };
  }

  let desiredHold = player.isHoldingAction;
  let leanDir: -1 | 0 | 1 = (player.aiLeanDir as -1 | 0 | 1) || 0;

  const nextThink = () => diff.thinkMin + rng() * (diff.thinkMax - diff.thinkMin);

  if (player.hasBall) {
    // Policy 1: Offensive Shooter / Dunker (clean, glitch-free hold & release!)
    const signedToRim = (targetHoop.rimX - player.x) * dirToTarget;
    const distToHoop = Math.abs(signedToRim);

    // If somehow past/underneath the hoop, lean back and hop out onto the court before shooting
    if (signedToRim < 0.75) {
      leanDir = (-dirToTarget) as -1 | 1;
      if (player.grounded && player.aiThinkTimer <= 0) {
        desiredHold = true;
        player.aiTargetHold = 0.08;
        player.aiThinkTimer = nextThink() * 0.65;
      } else if (player.isHoldingAction && player.chargeTime >= 0.09) {
        desiredHold = false;
      }
    } else {
      leanDir = dirToTarget;
      const idealShootRange = diff.canDunk ? 5.1 - diff.dunkAggression * 1.9 : 5.6;

      if (!player.isHoldingAction) {
        if (player.grounded && player.aiThinkTimer <= 0) {
          const wantsShot =
            distToHoop <= idealShootRange ||
            (distToHoop <= world.courtHalfWidth * 1.15 && rng() < (diff.id === 'easy' ? 0.5 : 0.35));

          if (wantsShot) {
            desiredHold = true;
            const timingSpread =
              diff.id === 'easy' ? 0.16 : diff.id === 'normal' ? 0.1 : diff.id === 'hard' ? 0.05 : 0.02;
            const wantsDunkDrive = distToHoop < 2.6 && diff.canDunk && rng() < diff.dunkAggression;
            player.aiTargetHold = wantsDunkDrive
              ? 0.26 + rng() * 0.08
              : Math.min(0.51, Math.max(0.24, 0.45 + (rng() * 2 - 1) * timingSpread));
            player.aiThinkTimer = nextThink();
          } else {
            // Basket-Random style quick tap hop while leaning toward the hoop to close distance
            desiredHold = true;
            player.aiTargetHold = 0.08;
            player.aiThinkTimer = nextThink() * 0.55;
          }
        }
      } else {
        const isDribbleHop = player.aiTargetHold < 0.14;
        const minRelease = isDribbleHop ? 0.08 : Math.max(0.22, player.aiTargetHold);
        if (player.chargeTime >= minRelease) {
          desiredHold = false;
          player.aiThinkTimer = nextThink();
        }
      }
    }
  } else {
    const opp = world.players.find((p) => p.team !== team);
    const oppHasBall = opp !== undefined && opp.hasBall;
    const distToBallX = ball.x - player.x;

    if (oppHasBall && opp) {
      const ballNearOwnHoop = Math.abs(opp.x - ownHoop.rimX) < 4.5;
      leanDir =
        Math.abs(distToBallX) > 0.22
          ? distToBallX > 0
            ? 1
            : -1
          : ((-dirToTarget) as -1 | 1);

      // Policy 2: Rim Protector / Shot Contester / Reposition Hop
      if (player.aiThinkTimer <= 0) {
        const oppJumping = !opp.grounded || opp.isHoldingAction;
        const closeEnoughToContest = Math.abs(distToBallX) < 2.45;
        const closeEnoughToSteal = Math.abs(distToBallX) < 1.25 && player.stealCooldown <= 0;
        const needsGapCloseHop = Math.abs(distToBallX) > 2.8 && player.grounded;
        if (
          (oppJumping && (ballNearOwnHoop || closeEnoughToContest) && rng() < diff.blockChance) ||
          (closeEnoughToSteal && rng() < diff.stealChance) ||
          (needsGapCloseHop && rng() < 0.72)
        ) {
          desiredHold = true;
          player.aiThinkTimer = nextThink();
        } else {
          desiredHold = false;
          player.aiThinkTimer = nextThink() * 0.85;
        }
      } else if (player.isHoldingAction && player.chargeTime > 0.22) {
        desiredHold = false;
      }
    } else {
      // Policy 3: Loose Ball Chaser / Rebounder — actively jumps toward loose balls!
      if (Math.abs(distToBallX) > 0.08) {
        leanDir = distToBallX > 0 ? 1 : -1;
      } else {
        leanDir = dirToTarget;
      }

      if (player.aiThinkTimer <= 0) {
        const absDx = Math.abs(distToBallX);
        const ballReachableAir = absDx < 3.6 && ball.y >= 1.15 && ball.y < 6.0;
        const shouldLungeJump = absDx > 2.05 && absDx < 8.5 && player.grounded;
        const jumpChance =
          diff.id === 'easy'
            ? 0.55
            : diff.id === 'normal'
              ? 0.78
              : diff.id === 'hard'
                ? 0.88
                : 0.96;

        if ((ballReachableAir || shouldLungeJump) && rng() < jumpChance) {
          desiredHold = true;
          player.aiThinkTimer = nextThink() * 0.8;
        } else {
          desiredHold = false;
          player.aiThinkTimer = nextThink() * 0.55;
        }
      } else if (player.isHoldingAction && player.chargeTime > 0.14) {
        desiredHold = false;
      }
    }
  }

  player.aiLeanDir = leanDir;

  const actionJustPressed = desiredHold && !player.isHoldingAction;
  const actionJustReleased = !desiredHold && player.isHoldingAction;

  return {
    actionHeld: desiredHold,
    actionJustPressed,
    actionJustReleased,
    leanDir,
  };
}
