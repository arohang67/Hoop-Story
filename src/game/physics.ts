import { canActivateCharacterAbility, executeCharacterAbility } from './abilities';
import { getCharacterById } from './characters';
import { ARENAS, MODIFIERS, pickRoundSetup } from './modifiers';
import {
  calculateMatchCoinBreakdown,
  checkMatchWinner,
  COURT_SIZES,
  createEmptyMatchStats,
  DEFAULT_TARGET_SCORE,
  DIFFICULTIES,
  getContestLabel,
} from './rules';
import type {
  ArenaConfig,
  BallState,
  CharacterId,
  ContestLabel,
  CourtSizeId,
  DifficultyId,
  DunkAnimId,
  EffectCosmeticId,
  FinishingEffectId,
  FreeThrowState,
  GameMode,
  HoopState,
  PhysicsWorld,
  PosterizerCutscene,
  RagdollPlayer,
  RoundModifier,
  ShotMeterState,
  ShotTimingGrade,
  TeamId,
  TeamInput,
} from './types';

export { canActivateCharacterAbility, executeCharacterAbility };

export const COURT_HALF_WIDTH = 7.4;
export const CEILING_Y = 12.5;
export const BASE_BALL_RADIUS = 0.27;
export const BASE_HOOP_Y = 3.55;
export const RIM_OPENING_RADIUS = 0.56;
export const RIM_TUBE_RADIUS = 0.055;
export const PLAYER_TORSO_HALF_H = 0.62;
export const PLAYER_LEG_LENGTH = 0.68;
export const PLAYER_BASE_Y = PLAYER_TORSO_HALF_H + PLAYER_LEG_LENGTH; // 1.30m standing center
export const PLAYER_BODY_RADIUS = 0.36;
export const PLAYER_BASE_ARM_LEN = 0.88;
export const PLAYER_BASE_HEAD_RADIUS = 0.27;

export const MIN_SHOT_HOLD_TIME = 0.18;
export const SHOT_METER_MAX_TIME = 0.62;
export const SHOT_METER_DECAY_DURATION = 0.65; // drops back down if held past top green
export const SHOT_METER_FUMBLE_TIME = SHOT_METER_MAX_TIME + SHOT_METER_DECAY_DURATION; // drops ball if held way too long
export const SHOT_METER_GREEN_TOP = 0.985;
export const LEAN_ARC_MAX_TIME = 2.0; // continuous 2s lean arc adjustment
export const AND_ONE_REPLAY_DURATION = 3.6; // Rewind slow-motion replay
export const POSTERIZER_CHANCE = 0.15;
export const AI_POSTERIZER_CHANCE = 0.05;
export const MATCH_END_SLOMO_DURATION = 4.0;
export const OOB_INBOUND_COUNTDOWN = 2.4;
export const FREE_THROW_TIME_LIMIT = 5.0;
const MAX_REPLAY_FRAMES = 210;

const SUBSTEPS = 4;
const TRAIL_LENGTH = 18;

function isCpuMode(mode: GameMode): boolean {
  return mode === '1p' || mode === 'story' || mode === 'dungeon';
}

function captureReplayFrame(world: PhysicsWorld): import('./types').ReplayFrameSnapshot {
  return {
    players: world.players.map((p) => ({
      id: p.id,
      x: p.x,
      y: p.y,
      angle: p.angle,
      facing: p.facing,
      headAngle: p.headAngle,
      armAngle: p.armAngle,
      offArmAngle: p.offArmAngle,
      legPhase: p.legPhase,
      legSpread: p.legSpread,
      squashX: p.squashX,
      squashY: p.squashY,
      dunkSpinAngle: p.dunkSpinAngle,
      isTwoHandShooting: p.isTwoHandShooting,
      ragdollMode: p.ragdollMode,
      ragdollTimer: p.ragdollTimer,
      ragdollLimbFlail: p.ragdollLimbFlail,
      heightScale: p.heightScale,
      widthScale: p.widthScale,
      isPostingUp: p.isPostingUp,
    })),
    ballX: world.ball.x,
    ballY: world.ball.y,
    ballAngle: world.ball.angle,
    ballRadius: world.ball.radius,
    ballIsGreen: world.ball.isGreenShot,
    hoopFlex: [world.hoops[0].flexAngle, world.hoops[1].flexAngle],
  };
}

export function createEmptyShotMeter(): ShotMeterState {
  return {
    active: false,
    shooterId: 'blue-striker',
    shooterX: 0,
    shooterY: PLAYER_BASE_Y,
    progress: 0,
    sweetStart: 0.765,
    sweetEnd: SHOT_METER_GREEN_TOP,
    dribbleThreshold: MIN_SHOT_HOLD_TIME / SHOT_METER_MAX_TIME,
    readyToShoot: false,
    isDecaying: false,
    lastGrade: null,
    lastGradeTimer: 0,
  };
}

export function createHoop(
  team: TeamId,
  side: -1 | 1,
  heightOffset: number,
  courtHalfWidth: number = COURT_HALF_WIDTH,
): HoopState {
  const backboardX = side * (courtHalfWidth - 0.52);
  const rimX = backboardX - side * 0.72;
  const rimY = BASE_HOOP_Y + heightOffset;
  const frontRimX = rimX - side * RIM_OPENING_RADIUS;
  const backRimX = rimX + side * RIM_OPENING_RADIUS;

  const netNodes: HoopState['netNodes'] = [];
  const netRows = 3;
  const netHeight = 0.68;
  for (let row = 0; row < netRows; row++) {
    const t = row / (netRows - 1);
    const halfSpan = RIM_OPENING_RADIUS * (1 - t * 0.38);
    const ny = rimY - t * netHeight;
    netNodes.push({
      x: rimX - halfSpan,
      y: ny,
      oldX: rimX - halfSpan,
      oldY: ny,
      pinned: row === 0,
    });
    netNodes.push({
      x: rimX + halfSpan,
      y: ny,
      oldX: rimX + halfSpan,
      oldY: ny,
      pinned: row === 0,
    });
  }

  return {
    team,
    side,
    rimX,
    rimY,
    baseRimY: rimY,
    rimRadius: RIM_OPENING_RADIUS,
    frontRimX,
    backRimX,
    backboardX,
    backboardBottomY: rimY - 0.28,
    backboardTopY: rimY + 1.12,
    flexAngle: 0,
    flexVel: 0,
    destroyed: false,
    destroyType: null,
    netNodes,
  };
}

export function createPlayer(
  id: string,
  team: TeamId,
  x: number,
  jerseyNumber: number,
  initialAiDelay = 0.45,
  characterId: CharacterId = 'char_custom',
): RagdollPlayer {
  const facing: 1 | -1 = team === 'blue' ? 1 : -1;
  const charDef = getCharacterById(characterId);
  const heightScale = charDef.heightScale;
  const widthScale = charDef.widthScale;
  return {
    id,
    team,
    role: 'striker',
    jerseyNumber: characterId !== 'char_custom' ? charDef.jerseyNumber : jerseyNumber,
    characterId,
    heightScale,
    widthScale,
    x,
    y: PLAYER_BASE_Y * heightScale,
    vx: 0,
    vy: 0,
    angle: team === 'blue' ? -0.04 : 0.04,
    angVel: 0,
    facing,
    grounded: true,
    coyoteTimer: 0.1,
    jumpBufferTimer: 0,
    headAngle: 0,
    headAngVel: 0,
    armAngle: -facing * 2.86,
    armAngVel: 0,
    offArmAngle: facing * 2.92,
    offArmAngVel: 0,
    followThroughTimer: 0,
    isTwoHandShooting: false,
    lastLeanDir: 0,
    leanArcAccum: 0,
    legSpread: 0.14,
    legPhase: 0,
    squashX: 1,
    squashY: 1,
    hitFlash: 0,
    hasBall: false,
    grabCooldown: 0,
    stealCooldown: 0,
    stealImmunityTimer: 0,
    rammedTimer: 0,
    chargeTime: 0,
    isHoldingAction: false,
    wasHoldingAction: false,
    ragdollTimer: 0,
    ragdollMode: 'none',
    ragdollSpin: 0,
    ragdollLimbFlail: 0,
    dunkAnimTimer: 0,
    dunkAnimMax: 0.44,
    dunkAnimId: 'basic_slam',
    dunkSpinAngle: 0,
    dunkPhase: 'none',
    dunkStartX: x,
    dunkStartY: PLAYER_BASE_Y * heightScale,
    dunkTargetX: x,
    dunkTargetY: BASE_HOOP_Y,
    layupPhase: 'none',
    layupTimer: 0,
    jellySwitchPhase: 0,
    isPostingUp: false,
    postUpTimer: 0,
    postMove: 'none',
    abilityCooldown: 0,
    abilityActiveTimer: 0,
    stunTimer: 0,
    flattenedTimer: 0,
    armStretchTimer: 0,
    armStretchScale: 1,
    lowGravTimer: 0,
    hoverTimer: 0,
    anchorTimer: 0,
    surgeTimer: 0,
    heavyTimer: 0,
    gripLockTimer: 0,
    repelShieldTimer: 0,
    miniZipTimer: 0,
    heatCheckArmed: false,
    freightTrainTimer: 0,
    posterBounceArmed: false,
    hypeShakeTimer: 0,
    lastBlockOrStealTimer: 0,
    lastDunkTimer: 0,
    lastReboundTimer: 0,
    aiThinkTimer: initialAiDelay,
    aiTargetHold: 0.44,
    aiLeanDir: facing,
  };
}

export function createBall(arena: ArenaConfig, modifier: RoundModifier, x = 0, y = 5.2): BallState {
  const radius = BASE_BALL_RADIUS * modifier.ballRadiusScale;
  const restitution = clamp(
    arena.ballRestitution + modifier.ballRestitutionDelta,
    0.42,
    0.94,
  );
  const trailX = new Array<number>(TRAIL_LENGTH).fill(x);
  const trailY = new Array<number>(TRAIL_LENGTH).fill(y);
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    radius,
    mass: 1.0 * modifier.ballMassScale,
    angle: 0,
    angVel: 0,
    restitution,
    airDrag: modifier.ballAirDrag,
    holderId: null,
    lastTouchTeam: null,
    lastShooterId: null,
    isDunkShot: false,
    isGreenShot: false,
    isGuaranteedGreen: false,
    isLayupShot: false,
    isBankLayup: false,
    isJellyLay: false,
    isHeatCheckBall: false,
    englishMagnet: false,
    glassMagnet: false,
    chaosCurve: false,
    pinballFlick: false,
    unblockableShot: false,
    logoMagnet: false,
    rimBounceTimer: 0,
    shotWasFouled: false,
    shotContestPct: 0,
    shooterIgnoreTimer: 0,
    shotBlockableTimer: 0,
    touchedRim: false,
    touchedBackboard: false,
    clearedRimTop: true,
    enteredFromUnder: false,
    prevY: y,
    trailX,
    trailY,
    trailHead: 0,
    hitFlash: 0,
  };
}

function createRoundPlayers(
  courtSize: CourtSizeId,
  difficulty: DifficultyId,
  mode: GameMode,
  activeCharacterId: CharacterId = 'char_custom',
  p2CharacterId: CharacterId = 'char_custom',
): RagdollPlayer[] {
  const spawnX = COURT_SIZES[courtSize].spawnOffset;
  const aiDelay = DIFFICULTIES[difficulty].tipoffDelay;
  if (mode === 'my_court') {
    return [createPlayer('blue-striker', 'blue', -1.4, 23, aiDelay, activeCharacterId)];
  }
  const redChar: CharacterId =
    mode === '2p' || mode === 'story' || mode === 'dungeon' ? p2CharacterId : 'char_custom';
  return [
    createPlayer('blue-striker', 'blue', -spawnX, 23, aiDelay, activeCharacterId),
    createPlayer('red-striker', 'red', spawnX, 22, aiDelay, redChar),
  ];
}

export function createWorld(options?: {
  mode?: GameMode;
  difficulty?: DifficultyId;
  courtSize?: CourtSizeId;
  activeCharacterId?: CharacterId;
  p2CharacterId?: CharacterId;
  activeDunkAnim?: DunkAnimId;
  activeEffectId?: EffectCosmeticId;
  activeFinishingId?: FinishingEffectId;
  chaosEnabled?: boolean;
  shotMeterEnabled?: boolean;
  skillsEnabled?: boolean;
  finishingEffectsEnabled?: boolean;
  targetScore?: number;
  arena?: ArenaConfig;
  lockedArenaId?: import('./types').ArenaId | null;
  modifier?: RoundModifier;
}): PhysicsWorld {
  const mode = options?.mode ?? '1p';
  const difficulty = options?.difficulty ?? 'normal';
  const courtSize = options?.courtSize ?? 'medium';
  const courtCfg = COURT_SIZES[courtSize];
  const activeCharacterId = options?.activeCharacterId ?? 'char_custom';
  const p2CharacterId = options?.p2CharacterId ?? 'char_custom';
  const activeDunkAnim = options?.activeDunkAnim ?? 'basic_slam';
  const activeEffectId = options?.activeEffectId ?? 'fx_classic';
  const activeFinishingId = options?.activeFinishingId ?? 'fin_rim_inferno';
  const chaosEnabled =
    mode === 'story' ? false : mode === 'dungeon' ? false : (options?.chaosEnabled ?? true);
  const shotMeterEnabled = options?.shotMeterEnabled ?? true;
  const skillsEnabled = options?.skillsEnabled ?? true;
  const finishingEffectsEnabled = options?.finishingEffectsEnabled ?? true;
  const targetScore = mode === 'story' ? 15 : (options?.targetScore ?? DEFAULT_TARGET_SCORE);
  const arena =
    options?.arena ?? (mode === 'dungeon' ? ARENAS.dungeon : ARENAS.gym);
  const lockedArenaId =
    options?.lockedArenaId ??
    (mode === 'story' ? arena.id : mode === 'dungeon' ? 'dungeon' : null);
  const modifier = options?.modifier ?? MODIFIERS.standard;

  const players = createRoundPlayers(
    courtSize,
    difficulty,
    mode,
    activeCharacterId,
    p2CharacterId,
  );
  const ball = createBall(
    arena,
    modifier,
    mode === 'my_court' ? -0.4 : 0,
    mode === 'my_court' ? 2.4 : 5.2,
  );

  return {
    courtSize,
    courtHalfWidth: courtCfg.halfWidth,
    ceilingY: CEILING_Y,
    arena,
    modifier,
    chaosEnabled,
    shotMeterEnabled,
    skillsEnabled,
    finishingEffectsEnabled,
    mode,
    difficulty,
    activeCharacterId,
    p2CharacterId,
    activeDunkAnim,
    activeEffectId,
    activeFinishingId,
    targetScore,
    blueScore: 0,
    redScore: 0,
    roundNumber: 1,
    roundResetTimer: 0,
    tipoffFreezeTimer: mode === 'my_court' ? 0 : 0.35,
    inboundCountdownTimer: 0,
    inboundTeam: null,
    hitstopTimer: 0,
    slomoTimer: 0,
    matchEndSloMoTimer: 0,
    matchEndReady: false,
    backboardShatteredSide: null,
    finishingCamera: null,
    andOneReplay: null,
    abilityCamera: null,
    replayBuffer: [],
    lockedArenaId,
    cameraTrauma: 0,
    matchDunks: 0,
    matchSwishes: 0,
    matchSteals: 0,
    matchStats: createEmptyMatchStats(),
    coinBreakdown: null,
    coinsEarnedThisMatch: 0,
    contestFeedback: null,
    shotMeter: createEmptyShotMeter(),
    freeThrow: null,
    posterizer: null,
    comicCallout: null,
    elapsedTime: 0,
    winner: null,
    players,
    ball,
    hoops: [
      createHoop('blue', -1, modifier.hoopHeightOffset, courtCfg.halfWidth),
      createHoop('red', 1, modifier.hoopHeightOffset, courtCfg.halfWidth),
    ],
    events: [],
    banner: null,
  };
}

export function resetForNextRound(
  world: PhysicsWorld,
  rng: () => number = Math.random,
): void {
  world.roundNumber += 1;
  const setup = pickRoundSetup(
    world.roundNumber,
    world.chaosEnabled,
    world.arena.id,
    world.modifier.id,
    rng,
  );
  const nextArena = world.lockedArenaId ? ARENAS[world.lockedArenaId] : setup.arena;
  const nextModifier = world.mode === 'dungeon' ? world.modifier : setup.modifier;
  world.arena = nextArena;
  world.modifier = nextModifier;
  world.players = createRoundPlayers(
    world.courtSize,
    world.difficulty,
    world.mode,
    world.activeCharacterId,
    world.p2CharacterId,
  );
  world.ball = createBall(nextArena, nextModifier);
  world.ball.vx = (rng() - 0.5) * 0.85;
  world.hoops = [
    createHoop('blue', -1, nextModifier.hoopHeightOffset, world.courtHalfWidth),
    createHoop('red', 1, nextModifier.hoopHeightOffset, world.courtHalfWidth),
  ];
  world.roundResetTimer = 0;
  world.tipoffFreezeTimer = world.mode === 'my_court' ? 0 : 0.32;
  world.inboundCountdownTimer = 0;
  world.inboundTeam = null;
  world.slomoTimer = 0;
  world.matchEndSloMoTimer = 0;
  world.matchEndReady = false;
  world.backboardShatteredSide = null;
  world.finishingCamera = null;
  world.andOneReplay = null;
  world.abilityCamera = null;
  world.replayBuffer = [];
  world.contestFeedback = null;
  world.freeThrow = null;
  world.posterizer = null;
  world.shotMeter = createEmptyShotMeter();
  world.banner = null;
}

export function getPlayerShoulderPosition(player: RagdollPlayer): { x: number; y: number } {
  const shoulderOffsetY = 0.42 * player.heightScale;
  return {
    x: player.x - Math.sin(player.angle) * shoulderOffsetY,
    y: player.y + Math.cos(player.angle) * shoulderOffsetY,
  };
}

export function getPlayerHandPosition(
  player: RagdollPlayer,
  armLengthScale: number,
): { x: number; y: number } {
  const shoulder = getPlayerShoulderPosition(player);
  const stretch = player.armStretchTimer > 0 ? player.armStretchScale : 1.0;
  const armLen = PLAYER_BASE_ARM_LEN * armLengthScale * player.heightScale * stretch;
  return {
    x: shoulder.x - Math.sin(player.armAngle) * armLen,
    y: shoulder.y + Math.cos(player.armAngle) * armLen,
  };
}

export function getPlayerHeadPosition(player: RagdollPlayer): { x: number; y: number } {
  const neckOffset = 0.72 * player.heightScale;
  return {
    x: player.x - Math.sin(player.angle) * neckOffset - Math.sin(player.headAngle) * 0.1,
    y: player.y + Math.cos(player.angle) * neckOffset + Math.cos(player.headAngle) * 0.08,
  };
}

/**
 * Evaluates live shot contest percentage (0..100).
 * Raising the defender's hand dramatically boosts contest!
 */
export function computeShotContest(
  world: PhysicsWorld,
  shooter: RagdollPlayer,
): { percent: number; label: ContestLabel; defender: RagdollPlayer | null } {
  const defender = world.players.find((p) => p.team !== shooter.team) ?? null;
  if (!defender) {
    return { percent: 0, label: 'WIDE OPEN', defender: null };
  }

  const targetHoop = shooter.team === 'blue' ? world.hoops[1] : world.hoops[0];
  const shooterHand = getPlayerHandPosition(shooter, world.modifier.armLengthScale);
  const defHand = getPlayerHandPosition(defender, world.modifier.armLengthScale);

  const horizDist = Math.abs(defender.x - shooter.x);
  if (horizDist > 3.85) {
    return { percent: 0, label: 'WIDE OPEN', defender };
  }

  const dirToHoop = Math.sign(targetHoop.rimX - shooter.x) || shooter.facing;
  const defInFront = (defender.x - shooter.x) * dirToHoop >= -0.35;
  const frontFactor = defInFront ? 1.0 : 0.45;

  const proxFactor = clamp((3.85 - horizDist) / 3.13, 0, 1);
  const handDist = Math.hypot(defHand.x - shooterHand.x, defHand.y - shooterHand.y);
  const handProx = clamp((2.8 - handDist) / 2.25, 0, 1);

  const handRaised = defHand.y > defender.y + 0.52 || defender.isHoldingAction;
  let activeBonus = 0;
  if (!defender.grounded && handRaised) {
    activeBonus = 0.46;
  } else if (handRaised) {
    activeBonus = 0.3;
  } else if (!defender.grounded) {
    activeBonus = 0.22;
  }

  const defStats = getCharacterById(defender.characterId).stats;
  const cntMult = 1 + defStats.cnt / 100;
  const rawScore =
    (proxFactor * 0.46 + handProx * 0.38 + activeBonus * clamp(proxFactor * 1.35, 0.25, 1)) *
    frontFactor *
    cntMult;
  const percent = Math.round(clamp(rawScore * 100, 0, 100));
  return {
    percent,
    label: getContestLabel(percent),
    defender,
  };
}

/**
 * Evaluates the fast rising-green vertical Shot Meter with the GREEN WINDOW AT THE TOP!
 * - Continuously harder to green the farther you are from the basket.
 * - Contest shrinks the top green zone noticeably.
 * - Clutch Focus skill widens the green window while active.
 * - A GREEN release guarantees the shot going in (with subtle far-back leniency)!
 */
export function evaluateShotMeter(
  world: PhysicsWorld,
  shooter: RagdollPlayer,
  contestPct: number,
): {
  progress: number;
  sweetStart: number;
  sweetEnd: number;
  isDecaying: boolean;
  grade: ShotTimingGrade;
  timingErrorScale: number;
  isLongHeave: boolean;
  heaveRatio: number;
} {
  const targetHoop = shooter.team === 'blue' ? world.hoops[1] : world.hoops[0];
  const shotDist = Math.abs(targetHoop.rimX - shooter.x);
  const fullCourtLen = world.courtHalfWidth * 2;
  const heaveRatio = clamp(shotDist / Math.max(1, fullCourtLen), 0, 1.1);
  const isLongHeave = heaveRatio >= 0.68;

  const rawProgress = shooter.chargeTime / SHOT_METER_MAX_TIME;
  const isDecaying = shooter.chargeTime > SHOT_METER_MAX_TIME;
  let progress: number;
  let decayRatio = 0;
  if (!isDecaying) {
    progress = clamp(rawProgress, 0, 1);
  } else {
    decayRatio = clamp((shooter.chargeTime - SHOT_METER_MAX_TIME) / SHOT_METER_DECAY_DURATION, 0, 1);
    progress = clamp(1 - decayRatio, 0, 1);
  }

  const distFactor = clamp((heaveRatio - 0.16) / 0.84, 0, 1);
  let greenSpan = 0.24 - distFactor * 0.115 - (contestPct / 100) * 0.125;
  if (isLongHeave) {
    greenSpan *= 0.72;
  }
  if (!world.shotMeterEnabled && shooter.team === 'blue') {
    greenSpan += 0.03;
  }
  const shooterStats = getCharacterById(shooter.characterId).stats;
  if (shooter.surgeTimer > 0 || shooter.heatCheckArmed) {
    greenSpan *= 1.32;
  }
  greenSpan *= 1 + (shooterStats.grn / 100) * 2.2;
  greenSpan = clamp(greenSpan, 0.032, 0.3);

  const sweetEnd = SHOT_METER_GREEN_TOP;
  const sweetStart = clamp(sweetEnd - greenSpan, 0.66, 0.947);

  let grade: ShotTimingGrade;
  let timingErrorScale: number;

  if (isDecaying) {
    if (decayRatio <= 0.14) {
      grade = 'SLIGHTLY LATE';
      timingErrorScale = 0.85;
    } else {
      grade = 'LATE';
      timingErrorScale = 1.95 + decayRatio * 1.15;
    }
  } else if (rawProgress > sweetEnd) {
    grade = 'SLIGHTLY LATE';
    timingErrorScale = 0.82;
  } else if (rawProgress >= sweetStart) {
    grade = 'PERFECT';
    timingErrorScale = 0.0;
  } else {
    const miss = sweetStart - rawProgress;
    if (miss < 0.16) {
      grade = 'SLIGHTLY EARLY';
      timingErrorScale = 0.82;
    } else {
      grade = 'EARLY';
      timingErrorScale = 1.85;
    }
  }

  return {
    progress,
    sweetStart,
    sweetEnd,
    isDecaying,
    grade,
    timingErrorScale,
    isLongHeave,
    heaveRatio,
  };
}

export function getCharacterDunkChance(player: RagdollPlayer): number {
  const charDef = getCharacterById(player.characterId);
  const dnk = charDef.stats.dnk;
  if (charDef.heightInches < 75) {
    // Players under 6'3" have a noticeably lower dunk trigger chance
    return clamp(0.32 + dnk * 0.012, 0.12, 0.58);
  }
  return clamp(0.84 + dnk * 0.008, 0.48, 1.0);
}

export function getPosterizerChance(world: PhysicsWorld, player: RagdollPlayer): number {
  const charDef = getCharacterById(player.characterId);
  const isHuman = player.team === 'blue' || world.mode === '2p';
  const base = isHuman ? POSTERIZER_CHANCE : AI_POSTERIZER_CHANCE;
  // Scale UP for elite dunkers, scale DOWN for low DNK or players under 6'3"
  const dnkBonus =
    charDef.stats.dnk > 0
      ? charDef.stats.dnk * (isHuman ? 0.0095 : 0.0035)
      : charDef.stats.dnk * 0.004;
  const heightMult = charDef.heightInches < 75 ? 0.42 : 1.0;
  return clamp((base + dnkBonus) * heightMult, 0.02, isHuman ? 0.48 : 0.18);
}

export function canTriggerDunk(
  world: PhysicsWorld,
  player: RagdollPlayer,
  contestPct: number,
  rng?: () => number,
): boolean {
  if (player.grounded) return false;
  if (isCpuMode(world.mode) && player.team === 'red' && !DIFFICULTIES[world.difficulty].canDunk) {
    return false;
  }
  const charDef = getCharacterById(player.characterId);
  const pStats = charDef.stats;
  const maxDunkContest = 40 + pStats.dnk * 0.65;
  if (contestPct >= maxDunkContest) {
    return false;
  }

  const targetHoop = player.team === 'blue' ? world.hoops[1] : world.hoops[0];
  const distToRim = Math.hypot(targetHoop.rimX - player.x, targetHoop.rimY - player.y);
  const inFrontOfBackboard = (targetHoop.rimX - player.x) * player.facing >= -0.55;
  const isShort = charDef.heightInches < 75;
  const maxDunkDist = (isShort ? 2.25 : 2.85) * (1 + pStats.dnk * 0.008);
  const minY = isShort ? 1.98 : 1.65;
  if (!(distToRim < maxDunkDist && player.y >= minY && inFrontOfBackboard)) {
    return false;
  }
  if (rng && isShort) {
    return rng() < getCharacterDunkChance(player);
  }
  return true;
}

/**
 * Opponent 3-point arc x-coordinate on the given target side (-1 or +1).
 */
export function getThreePointLineX(world: PhysicsWorld, targetSide: -1 | 1): number {
  return targetSide * world.courtHalfWidth * 0.44;
}

/**
 * Layup range boundary: midpoint between the center-court logo (x = 0)
 * and the opponent's 3-point line (NOT half court).
 */
export function getLayupZoneLineX(world: PhysicsWorld, targetSide: -1 | 1): number {
  return getThreePointLineX(world, targetSide) * 0.5;
}

/**
 * Layup check: triggered only when the shooter is PAST the midpoint between
 * the center-court logo and the opponent's 3-point line toward the target basket.
 */
export function isInLayupZone(world: PhysicsWorld, player: RagdollPlayer): boolean {
  const targetHoop = player.team === 'blue' ? world.hoops[1] : world.hoops[0];
  const inFrontOfBackboard = (targetHoop.rimX - player.x) * player.facing >= -0.55;
  if (!inFrontOfBackboard) return false;
  const layupBoundaryX = getLayupZoneLineX(world, targetHoop.side);
  if (player.team === 'blue') {
    return player.x >= layupBoundaryX;
  }
  return player.x <= layupBoundaryX;
}

export function canTriggerLayup(
  world: PhysicsWorld,
  player: RagdollPlayer,
  contestPct: number,
): boolean {
  if (canTriggerDunk(world, player, contestPct)) return false;
  return isInLayupZone(world, player);
}

/**
 * Checks whether an airborne driver is positioned to attempt a POSTERIZER dunk right on top of a defender!
 * Easy & Normal AI cannot posterize; Hard/Extreme AI has a much lower chance than the player.
 */
export function canTriggerPosterizer(
  world: PhysicsWorld,
  player: RagdollPlayer,
): RagdollPlayer | null {
  if (world.mode === 'my_court' || player.grounded || world.posterizer?.active) return null;
  if (isCpuMode(world.mode) && player.team === 'red') {
    if (
      !DIFFICULTIES[world.difficulty].canDunk ||
      world.difficulty === 'easy' ||
      world.difficulty === 'normal'
    ) {
      return null;
    }
  }
  const defender = world.players.find((p) => p.team !== player.team);
  if (!defender) return null;

  const targetHoop = player.team === 'blue' ? world.hoops[1] : world.hoops[0];
  const distToRim = Math.hypot(targetHoop.rimX - player.x, targetHoop.rimY - player.y);
  const inFrontOfBackboard = (targetHoop.rimX - player.x) * player.facing >= -0.45;
  if (distToRim >= 3.05 || player.y < 1.6 || !inFrontOfBackboard) return null;

  // Defender must be right between attacker & rim (getting dunked ON TOP OF!)
  const defDistToRim = Math.abs(defender.x - targetHoop.rimX);
  const defDistToAttacker = Math.abs(defender.x - player.x);
  if (defDistToRim < 2.4 && defDistToAttacker < 2.15) {
    return defender;
  }
  return null;
}

/**
 * Starts the full animated Posterizer Dunk Cutscene using the player's equipped dunk style & player FX!
 */
export function startPosterizerCutscene(
  world: PhysicsWorld,
  attacker: RagdollPlayer,
  victim: RagdollPlayer,
): void {
  const targetHoop = attacker.team === 'blue' ? world.hoops[1] : world.hoops[0];
  const dunkStyle: DunkAnimId = attacker.team === 'blue' ? world.activeDunkAnim : 'tomahawk';
  const effectId: EffectCosmeticId = attacker.team === 'blue' ? world.activeEffectId : 'fx_classic';

  attacker.dunkPhase = 'windup';
  attacker.dunkAnimId = dunkStyle;
  attacker.dunkSpinAngle = 0;
  attacker.grounded = false;
  attacker.stealImmunityTimer = 2.0;
  attacker.hasBall = true;
  world.ball.holderId = attacker.id;
  world.ball.isDunkShot = true;
  world.ball.isGreenShot = false;
  world.ball.isGuaranteedGreen = false;
  world.ball.isLayupShot = false;
  world.ball.isJellyLay = false;
  world.ball.shotWasFouled = false;

  victim.hasBall = false;
  victim.dunkPhase = 'none';

  const cutscene: PosterizerCutscene = {
    active: true,
    attackerId: attacker.id,
    victimId: victim.id,
    dunkAnimId: dunkStyle,
    effectId,
    rimX: targetHoop.rimX,
    rimY: targetHoop.rimY,
    elapsed: 0,
    duration: 1.52,
    phase: 'rise',
    attackerStartX: attacker.x,
    attackerStartY: Math.max(attacker.y, 1.8),
    victimStartX: victim.x,
    victimStartY: victim.y,
    flushed: false,
  };
  world.posterizer = cutscene;
  world.contestFeedback = null;
  world.shotMeter.active = false;

  const dunkSubtitles: Record<DunkAnimId, string> = {
    basic_slam: 'POWER POSTER SLAM!',
    tomahawk: 'TOMAHAWK POSTER!',
    windmill: 'WINDMILL POSTER!',
    behind_back: 'BEHIND-THE-BACK POSTER!',
    spin_360: '360 TORNADO POSTER!',
  };

  world.comicCallout = {
    text: 'POSTERIZED!',
    subtext: dunkSubtitles[dunkStyle] ?? 'CONTACT SLAM!',
    variant: 'posterizer',
    timer: 1.45,
    maxTimer: 1.45,
  };
}

/**
 * Triggers the player's equipped Character Signature Ability (10s cooldown) when Abilities are enabled!
 */
export function triggerPlayerSkill(world: PhysicsWorld, p: RagdollPlayer): boolean {
  return executeCharacterAbility(world, p);
}

/**
 * Computes parabolic shot velocity from player hand to target rim.
 * - Lean LEFT (-1) => HIGHER rainbow arc; Lean RIGHT (+1) => SLIGHTLY LESS HIGH flatter arc!
 * - GREEN release ('PERFECT') => Guaranteed make trajectory (zero random scatter, even from far back!).
 * - Close-basket contested shots convert into Floater / Underhand Layup / Green Jelly Lay!
 */
export function computeShotVelocity(
  world: PhysicsWorld,
  player: RagdollPlayer,
  applyVariance = false,
  rng: () => number = Math.random,
  contestOverride?: number,
): {
  vx: number;
  vy: number;
  isDunk: boolean;
  layupStyle: 'none' | 'floater' | 'underhand' | 'jelly';
  isGuaranteedGreen: boolean;
  isBankGreen: boolean;
  postMove: 'none' | 'fadeaway' | 'hook';
  contestPct: number;
  contestLabel: ContestLabel;
  timingGrade: ShotTimingGrade;
  isLongHeave: boolean;
} {
  const targetHoop = player.team === 'blue' ? world.hoops[1] : world.hoops[0];
  const hand = getPlayerHandPosition(player, world.modifier.armLengthScale);
  const rawContest =
    contestOverride !== undefined
      ? { percent: contestOverride, label: getContestLabel(contestOverride), defender: null }
      : computeShotContest(world, player);

  const dirToTargetHoop = targetHoop.rimX >= player.x ? 1 : -1;
  let postMove: 'none' | 'fadeaway' | 'hook' = 'none';
  if (player.isPostingUp) {
    const leaningBack =
      player.lastLeanDir === -dirToTargetHoop || player.leanArcAccum * dirToTargetHoop < -0.08;
    postMove = leaningBack ? 'fadeaway' : 'hook';
  }

  // Post-up turnaround fadeaways and paint hooks create separation & reduce defender contest
  const effectiveContestPct =
    postMove === 'fadeaway'
      ? Math.round(rawContest.percent * 0.65)
      : postMove === 'hook'
        ? Math.round(rawContest.percent * 0.7)
        : rawContest.percent;
  const contest = {
    ...rawContest,
    percent: effectiveContestPct,
    label: getContestLabel(effectiveContestPct),
  };

  const meterEval = evaluateShotMeter(world, player, contest.percent);

  if (postMove === 'none' && canTriggerDunk(world, player, contest.percent, applyVariance ? rng : undefined)) {
    const dxRim = targetHoop.rimX - hand.x;
    const dirX = Math.sign(dxRim) || player.facing;
    return {
      vx: dirX * 2.2 + dxRim * 4.0,
      vy: -7.6,
      isDunk: true,
      layupStyle: 'none',
      isGuaranteedGreen: false,
      isBankGreen: false,
      postMove: 'none',
      contestPct: contest.percent,
      contestLabel: contest.label,
      timingGrade: 'PERFECT',
      isLongHeave: false,
    };
  }

  const isHumanShooter = player.team === 'blue' || world.mode === '2p';
  const leanDir = player.lastLeanDir;
  const pStats = getCharacterById(player.characterId).stats;
  // Continuous 2-second lean arc scaled by Shooting Grip (arc: -25 to +25)
  const rawLeanNorm = clamp(player.leanArcAccum / LEAN_ARC_MAX_TIME, -1, 1);
  const effectiveLeanNorm =
    Math.abs(rawLeanNorm) < 0.28 && leanDir !== 0 ? leanDir * 0.28 : rawLeanNorm;
  const gripScale = clamp(1 + pStats.arc * 0.022, 0.45, 1.55);
  const baseArcTimeMult =
    effectiveLeanNorm < 0
      ? 1.0 + Math.abs(effectiveLeanNorm) * 0.52 * gripScale
      : effectiveLeanNorm > 0
        ? Math.max(0.68, 1.0 - effectiveLeanNorm * 0.3 * gripScale)
        : 1.0;
  const arcTimeMult =
    postMove === 'fadeaway'
      ? baseArcTimeMult * 1.18
      : postMove === 'hook'
        ? baseArcTimeMult * 1.12
        : baseArcTimeMult;

  const isLayupAttempt = postMove === 'none' && canTriggerLayup(world, player, contest.percent);
  const g = world.arena.gravity * (world.modifier.gravityMult ?? 1.0);

  if (isLayupAttempt) {
    const distToRim = Math.hypot(targetHoop.rimX - player.x, targetHoop.rimY - player.y);
    const isCloseJelly = distToRim <= 3.65 && meterEval.grade === 'PERFECT';
    const isCloseBankLayup = !isCloseJelly && distToRim <= 3.55;
    const layupStyle: 'underhand' | 'jelly' = isCloseJelly ? 'jelly' : 'underhand';

    const bankTargetX = targetHoop.backboardX - targetHoop.side * (world.ball.radius + 0.08);
    const bankTargetY = targetHoop.rimY + 0.78;
    const dxLay = (isCloseBankLayup ? bankTargetX : targetHoop.rimX) - hand.x;
    const dyLay = (isCloseBankLayup ? bankTargetY : targetHoop.rimY + 0.14) - hand.y;
    const distFlight = clamp(
      Math.sqrt(Math.max(0.65, Math.abs(dxLay) * 1.08) / (g * 0.39)),
      isCloseBankLayup ? 0.48 : 0.56,
      1.32,
    );
    const baseLayTime = clamp(
      (layupStyle === 'jelly' ? Math.max(0.76, distFlight * 1.08) : distFlight) * arcTimeMult,
      0.44,
      1.85,
    );

    const dragCompLay = 1 + world.ball.airDrag * baseLayTime * 0.45;
    let vxLay = (dxLay / baseLayTime) * dragCompLay;
    let vyLay = ((dyLay + 0.5 * g * baseLayTime * baseLayTime) / baseLayTime) * dragCompLay;

    const isGuaranteedGreenLay = isHumanShooter && meterEval.grade === 'PERFECT';
    if (layupStyle === 'jelly' || isGuaranteedGreenLay) {
      return {
        vx: clamp(vxLay, -18.5, 18.5),
        vy: clamp(vyLay, 5.4, 19.5),
        isDunk: false,
        layupStyle,
        isGuaranteedGreen: isHumanShooter,
        isBankGreen: false,
        postMove: 'none',
        contestPct: contest.percent,
        contestLabel: contest.label,
        timingGrade: 'PERFECT',
        isLongHeave: false,
      };
    }

    if (applyVariance) {
      const layErrMult = clamp(1 - pStats.lay * 0.018, 0.5, 1.45);
      const contestScale = clamp(contest.percent / 100, 0, 1);
      const errX =
        (0.14 + contestScale * 0.95) * (meterEval.timingErrorScale > 1 ? 1.35 : 0.72) * layErrMult;
      const errY =
        (0.12 + contestScale * 0.72) * (meterEval.timingErrorScale > 1 ? 1.35 : 0.72) * layErrMult;
      vxLay += (rng() * 2 - 1) * errX;
      vyLay += (rng() * 2 - 1) * errY;
      if (isCpuMode(world.mode) && player.team === 'red') {
        const diff = DIFFICULTIES[world.difficulty];
        vxLay += (rng() * 2 - 1) * diff.shotErrorX * 0.65;
        vyLay += (rng() * 2 - 1) * diff.shotErrorY * 0.65;
      }
    }

    return {
      vx: clamp(vxLay, -17.5, 17.5),
      vy: clamp(vyLay, 5.2, 18.8),
      isDunk: false,
      layupStyle,
      isGuaranteedGreen: false,
      isBankGreen: false,
      postMove: 'none',
      contestPct: contest.percent,
      contestLabel: contest.label,
      timingGrade: meterEval.grade,
      isLongHeave: false,
    };
  }

  const releaseY = postMove === 'hook' ? hand.y + 0.34 : hand.y;
  let dxRaw = targetHoop.rimX - hand.x;
  const dirToHoop = Math.abs(dxRaw) > 0.14 ? Math.sign(dxRaw) : player.facing;
  if (Math.abs(dxRaw) < 0.35) {
    dxRaw = dirToHoop * 0.35;
  }

  const dy = targetHoop.rimY - releaseY;
  const baseIdealTime = clamp(
    Math.sqrt(Math.max(0.75, Math.abs(dxRaw) * 1.12) / (g * 0.37)),
    0.54,
    1.56,
  );

  const idealTime = clamp(baseIdealTime * arcTimeMult, 0.45, 2.35);

  const dragComp = 1 + world.ball.airDrag * idealTime * 0.48;
  let vxBase = (dxRaw / idealTime) * dragComp;
  let vyBase = ((dy + 0.5 * g * idealTime * idealTime) / idealTime) * dragComp;

  const isGuaranteedGreen = isHumanShooter && meterEval.grade === 'PERFECT';
  if (isGuaranteedGreen) {
    // Occasionally bank a green jumper cleanly off the backboard glass instead of always direct swishing
    const canBankGreen =
      applyVariance && Math.abs(dxRaw) >= 2.1 && Math.abs(dxRaw) <= 9.6 && rng() < 0.26;
    if (canBankGreen) {
      const bankX = targetHoop.backboardX - targetHoop.side * (world.ball.radius + 0.08);
      const bankY = targetHoop.rimY + 0.68;
      const bankDx = bankX - hand.x;
      const bankDy = bankY - releaseY;
      const bankTime = clamp(idealTime * 0.96, 0.48, 2.2);
      const bankDrag = 1 + world.ball.airDrag * bankTime * 0.48;
      return {
        vx: clamp((bankDx / bankTime) * bankDrag, -22.5, 22.5),
        vy: clamp(((bankDy + 0.5 * g * bankTime * bankTime) / bankTime) * bankDrag, 5.4, 24.5),
        isDunk: false,
        layupStyle: 'none',
        isGuaranteedGreen: true,
        isBankGreen: true,
        postMove,
        contestPct: contest.percent,
        contestLabel: contest.label,
        timingGrade: 'PERFECT',
        isLongHeave: meterEval.isLongHeave,
      };
    }
    return {
      vx: clamp(vxBase, -22.5, 22.5),
      vy: clamp(vyBase, 5.4, 24.5),
      isDunk: false,
      layupStyle: 'none',
      isGuaranteedGreen: true,
      isBankGreen: false,
      postMove,
      contestPct: contest.percent,
      contestLabel: contest.label,
      timingGrade: 'PERFECT',
      isLongHeave: meterEval.isLongHeave,
    };
  }

  if (applyVariance) {
    // 1. Contest Dispersion
    let contestErrX = 0;
    let contestErrY = 0;
    if (contest.percent < 15) {
      contestErrX = 0.12;
      contestErrY = 0.12;
    } else if (contest.percent < 40) {
      contestErrX = 0.38;
      contestErrY = 0.34;
    } else if (contest.percent < 70) {
      contestErrX = 1.2;
      contestErrY = 0.98;
    } else if (contest.percent < 90) {
      contestErrX = 2.25;
      contestErrY = 1.82;
    } else {
      contestErrX = 3.35;
      contestErrY = 2.7;
    }

    // 2. Shot Meter Timing Multiplier
    let timingBaseErrX = 0;
    let timingBaseErrY = 0;
    if (meterEval.grade === 'PERFECT') {
      contestErrX *= 0.18;
      contestErrY *= 0.18;
    } else if (meterEval.grade === 'SLIGHTLY EARLY') {
      timingBaseErrX = 0.5;
      timingBaseErrY = 0.4;
    } else if (meterEval.grade === 'SLIGHTLY LATE') {
      timingBaseErrX = 0.54;
      timingBaseErrY = 0.44;
    } else if (meterEval.grade === 'EARLY') {
      vxBase *= 0.86;
      timingBaseErrX = 1.4;
      timingBaseErrY = 1.1;
    } else {
      vxBase *= 1.14;
      timingBaseErrX = 1.48;
      timingBaseErrY = 1.18;
    }

    // 3. 3/4-Court & Full-Court Heave Penalty (PWR stat reduces long-range heave scatter!)
    const pStats = getCharacterById(player.characterId).stats;
    const pwrHeaveMult = clamp(1 - pStats.pwr * 0.015, 0.7, 1.32);
    let heaveErrX = 0;
    let heaveErrY = 0;
    if (meterEval.isLongHeave) {
      const heaveExtra = clamp((meterEval.heaveRatio - 0.68) / 0.32, 0.25, 1.25);
      heaveErrX = (2.05 + heaveExtra * 1.85) * pwrHeaveMult;
      heaveErrY = (1.6 + heaveExtra * 1.4) * pwrHeaveMult;
    }

    // Apply Character SHT (Shooting Accuracy) stat multiplier!
    const shtErrMult = clamp(1 - pStats.sht * 0.02, 0.55, 1.48);
    const totalErrX = (contestErrX + timingBaseErrX + heaveErrX) * shtErrMult;
    const totalErrY = (contestErrY + timingBaseErrY + heaveErrY) * shtErrMult;
    vxBase += (rng() * 2 - 1) * totalErrX;
    vyBase += (rng() * 2 - 1) * totalErrY;

    // 4. AI Difficulty Accuracy Scaling
    if (isCpuMode(world.mode) && player.team === 'red') {
      const diff = DIFFICULTIES[world.difficulty];
      vxBase += (rng() * 2 - 1) * diff.shotErrorX;
      vyBase += (rng() * 2 - 1) * diff.shotErrorY;
    }
  }

  const pStatsCap = getCharacterById(player.characterId).stats;
  const maxShotSpeed = 18.5 * (1 + pStatsCap.pwr * 0.006);
  const massFactor = world.modifier.ballMassScale > 1.8 ? 0.92 : 1.0;
  const carriedVx = Math.sign(player.vx) === dirToHoop ? player.vx * 0.1 : player.vx * 0.02;

  let finalVx = vxBase * massFactor + carriedVx;
  if (Math.abs(dxRaw) > 0.35 && Math.sign(finalVx) !== dirToHoop) {
    finalVx = dirToHoop * Math.max(2.2, Math.abs(vxBase) * 0.65);
  }

  return {
    vx: clamp(finalVx, -maxShotSpeed, maxShotSpeed),
    vy: clamp(vyBase * massFactor + Math.max(0, player.vy) * 0.08, 5.0, maxShotSpeed),
    isDunk: false,
    layupStyle: 'none',
    isGuaranteedGreen: false,
    isBankGreen: false,
    postMove,
    contestPct: contest.percent,
    contestLabel: contest.label,
    timingGrade: meterEval.grade,
    isLongHeave: meterEval.isLongHeave,
  };
}

/**
 * Initiates an interactive AND-1 Free Throw mini-phase at the free-throw line!
 * Defender can spam Space to distract the shooter!
 */
export function startFreeThrow(
  world: PhysicsWorld,
  shooterTeam: TeamId,
  shooterId: string,
): void {
  const shooter = world.players.find((p) => p.id === shooterId);
  const defender = world.players.find((p) => p.team !== shooterTeam);
  const targetHoop = shooterTeam === 'blue' ? world.hoops[1] : world.hoops[0];
  const dir: 1 | -1 = shooterTeam === 'blue' ? 1 : -1;

  // Extended free-throw line further back for authentic half-court spacing
  const ftLineX = clamp(
    targetHoop.rimX - dir * Math.min(5.25, world.courtHalfWidth * 0.7),
    -world.courtHalfWidth + 1.4,
    world.courtHalfWidth - 1.4,
  );

  // Restore any broken hoop visuals cleanly for the Free Throw stage
  for (const h of world.hoops) {
    h.destroyed = false;
    h.destroyType = null;
  }
  world.finishingCamera = null;
  world.andOneReplay = null;

  if (shooter) {
    shooter.x = ftLineX;
    shooter.y = PLAYER_BASE_Y * shooter.heightScale;
    shooter.vx = 0;
    shooter.vy = 0;
    shooter.angle = 0;
    shooter.angVel = 0;
    shooter.ragdollMode = 'none';
    shooter.ragdollTimer = 0;
    shooter.ragdollSpin = 0;
    shooter.grounded = true;
    shooter.hasBall = true;
    shooter.dunkPhase = 'none';
    shooter.dunkAnimTimer = 0;
    shooter.layupPhase = 'none';
    shooter.layupTimer = 0;
    shooter.chargeTime = 0;
    shooter.leanArcAccum = 0;
    shooter.isHoldingAction = false;
    shooter.isTwoHandShooting = true;
    shooter.armAngle = shooter.facing * 0.24;
    shooter.offArmAngle = -shooter.facing * 0.16;
  }
  if (defender) {
    // Defender stands along the free-throw lane guidelines between the line and the rim!
    defender.x = clamp(
      ftLineX + dir * 2.15,
      -world.courtHalfWidth + 1.2,
      world.courtHalfWidth - 1.2,
    );
    defender.y = PLAYER_BASE_Y * defender.heightScale;
    defender.vx = 0;
    defender.vy = 0;
    defender.angle = 0;
    defender.angVel = 0;
    defender.ragdollMode = 'none';
    defender.ragdollTimer = 0;
    defender.ragdollSpin = 0;
    defender.grounded = true;
    defender.hasBall = false;
    defender.dunkPhase = 'none';
    defender.dunkAnimTimer = 0;
    defender.layupPhase = 'none';
    defender.layupTimer = 0;
    defender.isHoldingAction = false;
    defender.armAngle = -defender.facing * 2.86;
    defender.offArmAngle = defender.facing * 2.92;
  }

  world.ball.holderId = shooterId;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.isDunkShot = false;
  world.ball.isGreenShot = false;
  world.ball.isGuaranteedGreen = false;
  world.ball.isLayupShot = false;
  world.ball.isJellyLay = false;
  world.ball.shotWasFouled = false;
  world.ball.clearedRimTop = true;
  world.ball.enteredFromUnder = false;
  world.ball.touchedRim = false;
  world.ball.touchedBackboard = false;

  const shooterFtStat = shooter ? getCharacterById(shooter.characterId).stats.ft : 0;
  // Tighter green window overall for authentic clutch free throws
  const ftSpan = clamp(0.125 * (1 + shooterFtStat / 120), 0.065, 0.19);
  const ftSweetStart = Number((0.5 - ftSpan * 0.5).toFixed(3));
  const ftSweetEnd = Number((0.5 + ftSpan * 0.5).toFixed(3));

  const ft: FreeThrowState = {
    active: true,
    shooterTeam,
    shooterId,
    hoopSide: targetHoop.side,
    ftLineX,
    stage: 'ready',
    meterPos: 0.12,
    meterDir: 1,
    sweetStart: ftSweetStart,
    sweetEnd: ftSweetEnd,
    timer: 0,
    timeLeft: FREE_THROW_TIME_LIMIT,
    aiTriggerTimer: 1.05,
    distractionMeter: 0,
    distractCount: 0,
    distractShake: 0,
    aiDistractTimer: 0.28,
    resultText: null,
    made: null,
  };
  world.freeThrow = ft;
  world.roundResetTimer = 0;
  world.contestFeedback = null;
}

export function stepWorld(
  world: PhysicsWorld,
  rawDt: number,
  blueInput: TeamInput,
  redInput: TeamInput,
  rng: () => number = Math.random,
): void {
  const dt = Math.min(Math.max(rawDt, 0), 0.05);
  world.events.length = 0;

  world.cameraTrauma = Math.max(0, world.cameraTrauma - dt * 1.75);
  if (world.banner) {
    world.banner.timer -= dt;
    if (world.banner.timer <= 0) {
      world.banner = null;
    }
  }
  if (world.contestFeedback) {
    world.contestFeedback.timer -= dt;
    if (world.contestFeedback.timer <= 0) {
      world.contestFeedback = null;
    }
  }
  if (world.comicCallout) {
    world.comicCallout.timer -= dt;
    if (world.comicCallout.timer <= 0) {
      world.comicCallout = null;
    }
  }
  if (world.shotMeter.lastGradeTimer > 0) {
    world.shotMeter.lastGradeTimer = Math.max(0, world.shotMeter.lastGradeTimer - dt);
    if (world.shotMeter.lastGradeTimer <= 0) {
      world.shotMeter.lastGrade = null;
    }
  }

  if (world.finishingCamera && world.finishingCamera.active) {
    const fc = world.finishingCamera;
    fc.timer -= dt;
    // Void Vortex sucks the opposing player straight toward the black hole as a tumbling ragdoll!
    if (fc.finishingId === 'fin_black_hole') {
      for (const p of world.players) {
        if (p.team !== fc.scoringTeam) {
          const dx = fc.rimX - p.x;
          const dy = fc.rimY + 0.15 - p.y;
          const dist = Math.hypot(dx, dy) || 0.01;
          const pullStrength = 34.0;
          const nx = dx / dist;
          const ny = dy / dist;
          p.ragdollMode = 'vortex';
          p.ragdollTimer = Math.max(p.ragdollTimer, 0.4);
          p.ragdollLimbFlail = 1.0;
          p.ragdollSpin = fc.hoopSide * 18;
          p.grounded = false;
          // Inward pull + swirling orbit velocity
          p.vx += (nx * pullStrength - ny * 9.5) * dt;
          p.vy += (ny * pullStrength + nx * 9.5 + world.arena.gravity) * dt;
          p.vx = clamp(p.vx, -16, 16);
          p.vy = clamp(p.vy, -14, 16);
          p.x += p.vx * dt;
          p.y = clamp(p.y + p.vy * dt, 0.75, world.ceilingY - 0.6);
          p.angle += p.ragdollSpin * dt;
        }
      }
    }
    if (fc.timer <= 0) {
      if (world.mode === 'my_court') {
        for (const h of world.hoops) {
          h.destroyed = false;
          h.destroyType = null;
        }
      }
      world.finishingCamera = null;
    }
  }

  if (world.abilityCamera && world.abilityCamera.active) {
    world.abilityCamera.timer -= dt;
    const focusP = world.players.find((p) => p.id === world.abilityCamera?.playerId);
    if (focusP) {
      world.abilityCamera.focusX = focusP.x;
      world.abilityCamera.focusY = Math.max(1.4, focusP.y + 0.4);
    }
    if (world.abilityCamera.timer <= 0) {
      world.abilityCamera = null;
    }
  }

  for (const p of world.players) {
    if (p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - dt);
  }
  if (world.ball.hitFlash > 0) {
    world.ball.hitFlash = Math.max(0, world.ball.hitFlash - dt);
  }

  if (world.hitstopTimer > 0) {
    world.hitstopTimer = Math.max(0, world.hitstopTimer - dt);
    return;
  }

  if (world.winner !== null) {
    if (world.matchEndSloMoTimer > 0) {
      world.matchEndSloMoTimer = Math.max(0, world.matchEndSloMoTimer - dt);
      const slomoDt = dt * 0.24;
      stepSubPhysics(world, slomoDt, emptyInput(), emptyInput(), false, rng);
      const b = world.ball;
      b.trailHead = (b.trailHead + 1) % TRAIL_LENGTH;
      b.trailX[b.trailHead] = b.x;
      b.trailY[b.trailHead] = b.y;
      if (world.matchEndSloMoTimer <= 0) {
        world.matchEndReady = true;
      }
      return;
    }
    world.matchEndReady = true;
    stepSubPhysics(world, dt * 0.35, emptyInput(), emptyInput(), false, rng);
    return;
  }

  world.elapsedTime += dt;

  // True rewind slow-motion AND-1 replay (plays back captured pre-foul frames!)
  if (world.andOneReplay && world.andOneReplay.active) {
    const rep = world.andOneReplay;
    rep.elapsed += dt;
    if (rep.frames.length > 0) {
      const progress = clamp(rep.elapsed / Math.max(0.1, rep.duration), 0, 1);
      rep.playbackCursor = Math.min(
        rep.frames.length - 1,
        Math.floor(progress * (rep.frames.length - 1)),
      );
      const activeFrame = rep.frames[rep.playbackCursor];
      const shooterFrame = activeFrame?.players.find((pl) => pl.id === rep.shooterId);
      if (shooterFrame) {
        rep.focusX = shooterFrame.x;
        rep.focusY = Math.max(1.35, shooterFrame.y + 0.25);
      }
    } else {
      const shooter = world.players.find((p) => p.id === rep.shooterId);
      if (shooter) {
        rep.focusX = shooter.x;
        rep.focusY = Math.max(1.35, shooter.y + 0.25);
      }
      stepSubPhysics(world, dt * 0.26, emptyInput(), emptyInput(), false, rng);
    }
    if (rep.elapsed >= rep.duration) {
      const sTeam = rep.shooterTeam;
      const sId = rep.shooterId;
      world.andOneReplay = null;
      startFreeThrow(world, sTeam, sId);
    }
    return;
  }

  let simDt = dt;
  if (world.slomoTimer > 0) {
    world.slomoTimer = Math.max(0, world.slomoTimer - dt);
    simDt = dt * 0.42;
  } else if (world.abilityCamera?.active && world.abilityCamera.slomoScale < 0.99) {
    simDt = dt * world.abilityCamera.slomoScale;
  }

  if (world.posterizer && world.posterizer.active) {
    stepPosterizerCutscene(world, dt, rng);
    return;
  }

  if (world.freeThrow && world.freeThrow.active) {
    stepFreeThrowPhase(world, dt, blueInput, redInput, rng);
    return;
  }

  if (world.roundResetTimer > 0) {
    world.roundResetTimer -= dt;
    stepSubPhysics(world, dt * 0.72, emptyInput(), emptyInput(), false, rng);
    if (world.roundResetTimer <= 0) {
      resetForNextRound(world, rng);
    }
    return;
  }

  if (world.inboundCountdownTimer > 0) {
    world.inboundCountdownTimer = Math.max(0, world.inboundCountdownTimer - dt);
    const receiver =
      world.players.find((p) => p.team === world.inboundTeam) ?? world.players[0];
    for (const p of world.players) {
      p.vx = 0;
      p.vy = 0;
      p.angle *= Math.max(0, 1 - 12 * dt);
      p.angVel = 0;
      p.y = PLAYER_BASE_Y * p.heightScale;
      p.grounded = true;
      p.armAngle += (-p.facing * 2.86 - p.armAngle) * Math.min(1, 10 * dt);
      p.offArmAngle += (p.facing * 2.92 - p.offArmAngle) * Math.min(1, 10 * dt);
    }
    const dropX = receiver ? receiver.x + receiver.facing * 0.62 : 0;
    world.ball.holderId = null;
    world.ball.x = dropX;
    world.ball.y = 3.55 + Math.sin(world.elapsedTime * 7.5) * 0.12;
    world.ball.vx = 0;
    world.ball.vy = 0;
    world.ball.angVel = 2.4;
    world.ball.angle += world.ball.angVel * dt;
    world.shotMeter.active = false;
    world.contestFeedback = null;

    if (world.inboundCountdownTimer <= 0) {
      world.ball.y = 3.25;
      world.ball.vy = -1.6;
      world.ball.vx = 0;
      world.inboundTeam = null;
      world.events.push({
        type: 'bounce',
        x: world.ball.x,
        y: world.ball.y,
        intensity: 0.55,
      });
    }
    return;
  }

  if (world.tipoffFreezeTimer > 0) {
    world.tipoffFreezeTimer = Math.max(0, world.tipoffFreezeTimer - dt);
  }

  const subDt = simDt / SUBSTEPS;
  for (let s = 0; s < SUBSTEPS; s++) {
    const subBlue: TeamInput =
      s === 0
        ? blueInput
        : {
            actionHeld: blueInput.actionHeld,
            actionJustPressed: false,
            actionJustReleased: false,
            leanDir: blueInput.leanDir,
            skillJustPressed: false,
            distractJustPressed: false,
          };
    const subRed: TeamInput =
      s === 0
        ? redInput
        : {
            actionHeld: redInput.actionHeld,
            actionJustPressed: false,
            actionJustReleased: false,
            leanDir: redInput.leanDir,
            skillJustPressed: false,
            distractJustPressed: false,
          };
    stepSubPhysics(world, subDt, subBlue, subRed, true, rng);
    if (world.posterizer?.active) {
      return;
    }
  }

  updateLiveContestAndShotMeter(world);

  const b = world.ball;
  b.trailHead = (b.trailHead + 1) % TRAIL_LENGTH;
  b.trailX[b.trailHead] = b.x;
  b.trailY[b.trailHead] = b.y;

  // Record circular replay buffer for true rewind AND-1 replays
  world.replayBuffer.push(captureReplayFrame(world));
  if (world.replayBuffer.length > MAX_REPLAY_FRAMES) {
    world.replayBuffer.shift();
  }
}

/**
 * Full Cinematic Posterizer Cutscene:
 * Uses the attacker's equipped dunk animation style (Windmill, Tomahawk, Behind-Back, 360 Tornado, Two-Hand Slam)
 * & equipped Player Effect!
 */
function stepPosterizerCutscene(
  world: PhysicsWorld,
  dt: number,
  rng: () => number,
): void {
  const cut = world.posterizer!;
  const attacker = world.players.find((p) => p.id === cut.attackerId);
  const victim = world.players.find((p) => p.id === cut.victimId);
  const targetHoop = attacker?.team === 'blue' ? world.hoops[1] : world.hoops[0];
  const g = world.arena.gravity;

  cut.elapsed += dt;
  const p = clamp(cut.elapsed / cut.duration, 0, 1);

  if (p < 0.36) {
    cut.phase = 'rise';
  } else if (p < 0.54) {
    cut.phase = 'contact';
  } else if (p < 0.72) {
    cut.phase = 'slam';
  } else {
    cut.phase = 'aftermath';
  }

  if (attacker && victim) {
    const f = attacker.facing;
    if (cut.phase === 'rise') {
      const t = p / 0.36;
      const ease = 1 - Math.pow(1 - t, 2);
      attacker.x = cut.attackerStartX + (cut.rimX - f * 0.55 - cut.attackerStartX) * ease;
      attacker.y =
        cut.attackerStartY +
        (cut.rimY + 0.62 - cut.attackerStartY) * ease +
        Math.sin(t * Math.PI) * 0.58;
      attacker.angle = -f * (0.28 + t * 0.16);

      // Style-specific rise pose driven by equipped Dunk Animation!
      if (cut.dunkAnimId === 'spin_360') {
        attacker.dunkSpinAngle = t * Math.PI * 2.0 * f;
        attacker.armAngle = attacker.angle + f * (0.85 * t);
        attacker.offArmAngle = attacker.angle + f * 2.0;
      } else if (cut.dunkAnimId === 'windmill') {
        attacker.dunkSpinAngle = 0;
        attacker.armAngle = attacker.angle - f * (0.4 + t * Math.PI * 1.9);
        attacker.offArmAngle = attacker.angle + f * 2.15;
      } else if (cut.dunkAnimId === 'behind_back') {
        attacker.dunkSpinAngle = Math.sin(t * Math.PI) * 1.85 * f;
        attacker.armAngle = attacker.angle + f * (2.2 - t * 2.1);
        attacker.offArmAngle = attacker.angle - f * (1.1 - t * 1.4);
      } else if (cut.dunkAnimId === 'tomahawk') {
        attacker.dunkSpinAngle = 0;
        attacker.armAngle = attacker.angle + f * (1.65 * t);
        attacker.offArmAngle = attacker.angle + f * 2.35;
      } else {
        attacker.dunkSpinAngle = 0;
        attacker.armAngle = attacker.angle + f * (0.95 * t);
        attacker.offArmAngle = attacker.angle + f * (0.8 * t);
      }

      // Victim leaps up defensively right underneath attacker
      victim.x = cut.victimStartX + (cut.rimX - f * 0.9 - cut.victimStartX) * ease * 0.5;
      victim.y = cut.victimStartY + Math.sin(t * Math.PI * 0.8) * 0.85;
      victim.angle = f * 0.18 * t;
      victim.armAngle = -victim.facing * 0.15;

      const hand = getPlayerHandPosition(attacker, world.modifier.armLengthScale);
      world.ball.x = hand.x;
      world.ball.y = hand.y;
    } else if (cut.phase === 'contact') {
      const t = (p - 0.36) / 0.18;
      attacker.x = cut.rimX - f * (0.55 - t * 0.12);
      attacker.y = cut.rimY + 0.56 - t * 0.2;
      attacker.angle = -f * 0.36;

      if (cut.dunkAnimId === 'spin_360') {
        attacker.dunkSpinAngle = Math.PI * 2.0 * f;
        attacker.armAngle = attacker.angle + f * (0.85 - t * 2.2);
      } else if (cut.dunkAnimId === 'windmill') {
        attacker.armAngle = attacker.angle - f * (0.4 + Math.PI * 1.9 + t * 0.9);
      } else if (cut.dunkAnimId === 'behind_back') {
        attacker.dunkSpinAngle = (1 - t) * 0.4 * f;
        attacker.armAngle = attacker.angle + f * (0.1 - t * 1.45);
      } else {
        attacker.armAngle = attacker.angle + f * (1.5 - t * 2.45);
      }

      // Defender gets blasted backward & spinning off the contact!
      victim.x += f * 5.8 * dt;
      victim.y = Math.max(0.85, victim.y - 2.6 * dt);
      victim.angle = -f * (0.35 + t * 1.15);
      victim.hitFlash = 0.15;

      const hand = getPlayerHandPosition(attacker, world.modifier.armLengthScale);
      world.ball.x = hand.x;
      world.ball.y = hand.y;
    } else if (!cut.flushed) {
      // SLAM FLUSH MOMENT!
      cut.flushed = true;
      attacker.hasBall = false;
      attacker.dunkPhase = 'slam';
      attacker.dunkSpinAngle = 0;
      attacker.armAngle = attacker.angle - f * 1.35;
      attacker.hitFlash = 0.16;

      const b = world.ball;
      b.holderId = null;
      b.lastShooterId = attacker.id;
      b.lastTouchTeam = attacker.team;
      b.isDunkShot = true;
      b.isGreenShot = true; // triggers equipped Player/Green Effect aura on poster flush!
      b.clearedRimTop = true;
      b.enteredFromUnder = false;
      b.x = targetHoop.rimX;
      b.y = targetHoop.rimY + 0.26;
      b.vx = f * 0.4;
      b.vy = -10.5;
      b.angVel = -f * 18;
      b.hitFlash = 0.22;

      targetHoop.flexVel = -f * 18.0;
      world.cameraTrauma = 1.0;

      // Launch victim into a tumbling multi-limb physics ragdoll!
      victim.vx = f * 7.6;
      victim.vy = 4.6;
      victim.ragdollMode = 'poster';
      victim.ragdollTimer = 2.4;
      victim.ragdollSpin = -f * 15.5;
      victim.ragdollLimbFlail = 1.0;
      victim.grounded = false;

      world.events.push({
        type: 'posterizer',
        x: targetHoop.rimX,
        y: targetHoop.rimY,
        intensity: 1.0,
        team: attacker.team,
        isDunk: true,
        isGreen: true,
      });
      world.events.push({
        type: 'dunk',
        x: targetHoop.rimX,
        y: targetHoop.rimY,
        intensity: 1.0,
        team: attacker.team,
      });
    } else {
      // Aftermath: attacker lands cleanly while victim tumbles and bounces across the court as a ragdoll!
      attacker.x -= f * 1.8 * dt;
      attacker.y = Math.max(PLAYER_BASE_Y * attacker.heightScale, attacker.y - 4.2 * dt);
      attacker.angle *= Math.max(0, 1 - 6 * dt);

      victim.vy -= g * dt;
      victim.x = clamp(
        victim.x + victim.vx * dt,
        -world.courtHalfWidth + 0.65,
        world.courtHalfWidth - 0.65,
      );
      victim.y += victim.vy * dt;
      if (victim.y < 0.62) {
        victim.y = 0.62;
        if (Math.abs(victim.vy) > 1.4) {
          victim.vy = Math.abs(victim.vy) * 0.45;
          victim.vx *= 0.78;
          victim.ragdollSpin *= 0.82;
        } else {
          victim.vy = 0;
          victim.vx *= Math.max(0, 1 - 3.6 * dt);
        }
      }
      victim.angle += victim.ragdollSpin * dt;
      victim.headAngle = Math.sin(cut.elapsed * 22) * 0.95;
      victim.armAngle = victim.angle + Math.sin(cut.elapsed * 26) * 1.8;
      victim.offArmAngle = victim.angle - Math.cos(cut.elapsed * 24) * 1.8;
      victim.legSpread = 0.55 + Math.abs(Math.sin(cut.elapsed * 18)) * 0.45;

      const b = world.ball;
      b.prevY = b.y;
      b.vy -= g * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.angle += b.angVel * dt;
      resolveBallCourtCollisions(world);
      resolveBallHoopCollisions(world);
      for (const hoop of world.hoops) {
        updateHoopAndNet(world, hoop, dt, g);
      }

      if (world.roundResetTimer <= 0 && world.winner === null) {
        checkBasketScoring(world);
      }
    }
  }

  if (cut.elapsed >= cut.duration) {
    world.posterizer = null;
    if (attacker) {
      attacker.dunkPhase = 'none';
      attacker.dunkSpinAngle = 0;
      attacker.grabCooldown = 0.4;
    }
    if (world.winner === null && world.roundResetTimer <= 0) {
      world.roundResetTimer = 0.85;
    }
  }
}

function stepFreeThrowPhase(
  world: PhysicsWorld,
  dt: number,
  blueInput: TeamInput,
  redInput: TeamInput,
  rng: () => number,
): void {
  const ft = world.freeThrow!;
  const shooter = world.players.find((p) => p.id === ft.shooterId);
  const defender = world.players.find((p) => p.team !== ft.shooterTeam);
  const targetHoop = ft.shooterTeam === 'blue' ? world.hoops[1] : world.hoops[0];
  const g = world.arena.gravity;
  ft.timer += dt;
  ft.distractShake = Math.max(0, ft.distractShake - dt * 4.5);

  // Let defender jump/wave back down smoothly during distraction!
  if (defender) {
    if (!defender.grounded || defender.y > PLAYER_BASE_Y) {
      defender.vy -= g * dt;
      defender.y += defender.vy * dt;
      if (defender.y <= PLAYER_BASE_Y) {
        defender.y = PLAYER_BASE_Y;
        defender.vy = 0;
        defender.grounded = true;
      }
    }
    defender.angle *= Math.max(0, 1 - 7 * dt);
  }

  if (ft.stage === 'ready' && shooter) {
    // 5-second free throw shot clock countdown
    ft.timeLeft = Math.max(0, ft.timeLeft - dt);
    if (ft.timeLeft <= 0) {
      ft.stage = 'resolved';
      ft.made = false;
      ft.resultText = '5S VIOLATION · MISSED!';
      ft.timer = 0;
      shooter.hasBall = false;
      world.ball.holderId = null;
      world.ball.vx = shooter.facing * 1.4;
      world.ball.vy = 1.2;
      return;
    }

    // Subtle natural distraction decay so defender must stay active
    ft.distractionMeter = Math.max(0, ft.distractionMeter - dt * 0.08);

    const isHumanShooter = ft.shooterTeam === 'blue' || world.mode === '2p';
    const isHumanDefender =
      (ft.shooterTeam === 'red' && isCpuMode(world.mode)) || world.mode === '2p';
    const shooterInput = ft.shooterTeam === 'blue' ? blueInput : redInput;
    const defenderInput = ft.shooterTeam === 'blue' ? redInput : blueInput;

    // DEFENDER DISTRACTION: Human spams Space; CPU actively distracts on ALL difficulties!
    let triggeredDistract = false;
    if (isHumanDefender && defenderInput.distractJustPressed) {
      triggeredDistract = true;
    } else if (!isHumanDefender && isCpuMode(world.mode)) {
      ft.aiDistractTimer -= dt;
      const cap =
        world.difficulty === 'easy'
          ? 0.34
          : world.difficulty === 'normal'
            ? 0.52
            : world.difficulty === 'hard'
              ? 0.72
              : 0.9;
      if (ft.aiDistractTimer <= 0 && ft.distractionMeter < cap) {
        triggeredDistract = true;
        ft.aiDistractTimer =
          world.difficulty === 'easy'
            ? 0.56
            : world.difficulty === 'normal'
              ? 0.42
              : world.difficulty === 'hard'
                ? 0.3
                : 0.22;
      }
    }

    if (triggeredDistract) {
      ft.distractionMeter = clamp(ft.distractionMeter + 0.16, 0, 1);
      ft.distractCount += 1;
      ft.distractShake = 1.0;
      if (defender) {
        defender.vy = Math.max(defender.vy, 4.4);
        defender.grounded = false;
        defender.armAngle = -defender.facing * (0.2 + (ft.distractCount % 2) * 0.65);
        defender.offArmAngle = defender.facing * (0.2 + ((ft.distractCount + 1) % 2) * 0.65);
        defender.angle = (ft.distractCount % 2 === 0 ? 1 : -1) * 0.28;
      }
      world.events.push({
        type: 'distract',
        x: defender?.x ?? 0,
        y: (defender?.y ?? 1.5) + 0.7,
        intensity: clamp(0.45 + ft.distractionMeter * 0.55, 0.45, 1),
        team: defender?.team,
      });
    }

    // Distraction speeds up the free-throw timing bar up to 1.85x
    const meterSpeed = 1.65 * (1 + ft.distractionMeter * 0.85);
    ft.meterPos += ft.meterDir * meterSpeed * dt;
    if (ft.meterPos >= 1) {
      ft.meterPos = 1;
      ft.meterDir = -1;
    } else if (ft.meterPos <= 0) {
      ft.meterPos = 0;
      ft.meterDir = 1;
    }

    shooter.isTwoHandShooting = true;
    shooter.armAngle = shooter.facing * 0.24;
    shooter.offArmAngle = -shooter.facing * 0.16;
    const hand = getPlayerHandPosition(shooter, world.modifier.armLengthScale);
    world.ball.x = hand.x + shooter.facing * 0.14;
    world.ball.y = hand.y + 0.16;

    let triggerShot = false;
    let inGreen = false;

    if (isHumanShooter) {
      if (ft.timer > 0.2 && (shooterInput.actionJustPressed || shooterInput.actionJustReleased)) {
        triggerShot = true;
        inGreen = ft.meterPos >= ft.sweetStart && ft.meterPos <= ft.sweetEnd;
      }
    } else {
      ft.aiTriggerTimer -= dt;
      if (ft.aiTriggerTimer <= 0) {
        triggerShot = true;
        const baseAiMakeProb =
          world.difficulty === 'easy'
            ? 0.42
            : world.difficulty === 'normal'
              ? 0.6
              : world.difficulty === 'hard'
                ? 0.78
                : 0.92;
        const aiMakeProb = clamp(baseAiMakeProb - ft.distractionMeter * 0.42, 0.12, 0.92);
        inGreen = rng() < aiMakeProb;
        ft.meterPos = inGreen ? 0.5 : 0.22;
      }
    }

    if (triggerShot) {
      ft.stage = 'shooting';
      ft.made = null; // Determined strictly by whether the ball physically goes in!
      ft.timer = 0;

      // High defender distraction can rattle EVEN a green free throw (up to 38% chance)!
      const rattledByDistraction =
        inGreen && ft.distractionMeter > 0.22 && rng() < ft.distractionMeter * 0.38;

      shooter.hasBall = false;
      shooter.followThroughTimer = 0.45;
      shooter.isTwoHandShooting = true;
      shooter.armAngle = -shooter.facing * 0.55;
      shooter.offArmAngle = -shooter.facing * 0.36;

      const ball = world.ball;
      ball.holderId = null;
      ball.lastShooterId = shooter.id;
      ball.lastTouchTeam = shooter.team;
      ball.isGreenShot = inGreen && !rattledByDistraction;
      ball.isGuaranteedGreen = false;
      ball.clearedRimTop = true;
      ball.enteredFromUnder = false;
      ball.touchedRim = false;
      ball.touchedBackboard = false;

      const dx = targetHoop.rimX - ball.x;
      const dy = targetHoop.rimY - ball.y;
      const tFlight = 0.88;
      const vxIdeal = dx / tFlight;
      const vyIdeal = (dy + 0.5 * g * tFlight * tFlight) / tFlight;

      if (inGreen && !rattledByDistraction) {
        ball.vx = vxIdeal;
        ball.vy = vyIdeal;
        world.events.push({
          type: 'green_release',
          x: ball.x,
          y: ball.y,
          intensity: 1.0,
          team: shooter.team,
          isGreen: true,
        });
      } else if (rattledByDistraction) {
        // Rattled off-line by high distraction!
        const dirSign = rng() < 0.5 ? -1 : 1;
        ball.vx = vxIdeal + shooter.facing * dirSign * (0.95 + ft.distractionMeter * 0.75);
        ball.vy = vyIdeal + dirSign * 0.42;
        ft.resultText = 'RATTLED BY DISTRACTION!';
      } else {
        // Real physics offset proportional to how far off green — slightly mistimed shots can still bank/rattle in!
        const distFromGreen =
          ft.meterPos < ft.sweetStart ? ft.sweetStart - ft.meterPos : ft.meterPos - ft.sweetEnd;
        const missDir = ft.meterPos < ft.sweetStart ? -1 : 1;
        const errMag = 0.34 + distFromGreen * 2.15 + ft.distractionMeter * 0.45;
        ball.vx = vxIdeal + shooter.facing * missDir * errMag;
        ball.vy = vyIdeal + missDir * errMag * 0.36;
      }
      ball.angVel = shooter.facing * 10;

      world.events.push({
        type: 'shoot',
        x: ball.x,
        y: ball.y,
        intensity: 0.8,
        team: shooter.team,
      });
    }
    return;
  }

  // Step ball physics during free throw — ANY ball that physically goes in counts for +1!
  const subDt = dt / SUBSTEPS;
  for (let s = 0; s < SUBSTEPS; s++) {
    const b = world.ball;
    b.prevY = b.y;
    b.vy -= g * subDt;
    b.x += b.vx * subDt;
    b.y += b.vy * subDt;
    b.angle += b.angVel * subDt;
    resolveBallCourtCollisions(world);
    resolveBallHoopCollisions(world);
    updateUnderRimGuards(world);
    for (const hoop of world.hoops) {
      updateHoopAndNet(world, hoop, subDt, g);
    }

    if (ft.stage === 'shooting' && b.clearedRimTop && !b.enteredFromUnder) {
      const crossedPlane = b.prevY >= targetHoop.rimY - 0.06 && b.y < targetHoop.rimY - 0.06;
      const withinOpening = Math.abs(b.x - targetHoop.rimX) < targetHoop.rimRadius * 0.96;
      if (crossedPlane && withinOpening && b.vy < -0.25) {
        ft.stage = 'resolved';
        ft.made = true;
        ft.resultText = 'FREE THROW GOOD! +1';
        ft.timer = 0;

        if (ft.shooterTeam === 'blue') {
          world.blueScore += 1;
          world.matchStats.points += 1;
          world.matchStats.andOnes += 1;
          if (!b.touchedRim && !b.touchedBackboard) {
            world.matchStats.swishes += 1;
          }
        } else {
          world.redScore += 1;
        }

        world.banner = {
          title: 'FREE THROW GOOD! +1',
          subtitle: `AND-1 COMPLETED · HOME ${world.blueScore} - ${world.redScore} ${world.mode === '2p' ? 'AWAY' : 'CPU'}`,
          team: ft.shooterTeam,
          timer: 1.5,
        };
        world.events.push({
          type: 'and_one',
          x: targetHoop.rimX,
          y: targetHoop.rimY - 0.25,
          intensity: 1.0,
          team: ft.shooterTeam,
          points: 1,
          isAndOne: true,
        });
        if (world.finishingEffectsEnabled) {
          world.events.push({
            type: 'finishing_fx',
            x: targetHoop.rimX,
            y: targetHoop.rimY,
            intensity: 1.0,
            team: ft.shooterTeam,
            finishingId: world.activeFinishingId,
          });
        }

        const winner = checkMatchWinner(world.blueScore, world.redScore, world.targetScore);
        if (winner) {
          world.winner = winner;
          world.matchEndSloMoTimer = MATCH_END_SLOMO_DURATION;
          world.matchEndReady = false;
          world.freeThrow = null;
          world.banner = {
            title: winner === 'blue' ? 'GAME WINNER!' : 'FINAL BUZZER!',
            subtitle: `FINAL SCORE ${world.blueScore} - ${world.redScore}`,
            team: winner,
            timer: 1.6,
          };
          const breakdown = calculateMatchCoinBreakdown(
            world.difficulty,
            winner === 'blue',
            world.matchStats,
          );
          world.coinBreakdown = breakdown;
          world.coinsEarnedThisMatch = breakdown.total;
          return;
        }
      }
    }
  }

  // Update ball trail during free throw
  const b = world.ball;
  b.trailHead = (b.trailHead + 1) % TRAIL_LENGTH;
  b.trailX[b.trailHead] = b.x;
  b.trailY[b.trailHead] = b.y;

  if (
    ft.stage === 'shooting' &&
    (ft.timer > 2.05 || (world.ball.y <= world.ball.radius + 0.06 && ft.timer > 0.7))
  ) {
    ft.stage = 'resolved';
    ft.made = false;
    ft.resultText =
      ft.resultText === 'RATTLED BY DISTRACTION!'
        ? 'RATTLED! FREE THROW MISSED!'
        : 'FREE THROW MISSED!';
    ft.timer = 0;
  }

  if (ft.stage === 'resolved' && ft.timer >= 1.1) {
    world.freeThrow = null;
    resetForNextRound(world, rng);
  }
}

function updateLiveContestAndShotMeter(world: PhysicsWorld): void {
  const blue = world.players.find((p) => p.team === 'blue');
  const red = world.players.find((p) => p.team === 'red');
  if (!blue) return;

  // 1. Live Contest Bar anchored next to DEFENDING player (only when an opponent exists!)
  if (red) {
    if (blue.hasBall && blue.isHoldingAction) {
      const c = computeShotContest(world, blue);
      if (c.defender) {
        world.contestFeedback = {
          percent: c.percent,
          label: c.label,
          perspective: 'offense',
          defenderId: c.defender.id,
          defenderX: c.defender.x,
          defenderY: c.defender.y,
          timer: 0.45,
        };
      }
    } else if (
      red.hasBall &&
      (!blue.grounded || blue.isHoldingAction || Math.abs(blue.x - red.x) < 3.4)
    ) {
      const c = computeShotContest(world, red);
      if (c.defender) {
        world.contestFeedback = {
          percent: c.percent,
          label: c.label,
          perspective: 'defense',
          defenderId: c.defender.id,
          defenderX: c.defender.x,
          defenderY: c.defender.y,
          timer: 0.45,
        };
      }
    }
  } else {
    world.contestFeedback = null;
  }

  // 2. Fast Vertical Timing-Based Shot Meter (Green window at TOP!)
  const humanShooter =
    blue.hasBall && blue.isHoldingAction && blue.dunkPhase === 'none'
      ? blue
      : world.mode === '2p' && red && red.hasBall && red.isHoldingAction && red.dunkPhase === 'none'
        ? red
        : null;

  if (humanShooter) {
    const c = computeShotContest(world, humanShooter);
    const evalMeter = evaluateShotMeter(world, humanShooter, c.percent);
    world.shotMeter.active = true;
    world.shotMeter.shooterId = humanShooter.id;
    world.shotMeter.shooterX = humanShooter.x;
    world.shotMeter.shooterY = humanShooter.y;
    world.shotMeter.progress = evalMeter.progress;
    world.shotMeter.sweetStart = evalMeter.sweetStart;
    world.shotMeter.sweetEnd = evalMeter.sweetEnd;
    world.shotMeter.dribbleThreshold = MIN_SHOT_HOLD_TIME / SHOT_METER_MAX_TIME;
    world.shotMeter.readyToShoot = humanShooter.chargeTime >= MIN_SHOT_HOLD_TIME;
    world.shotMeter.isDecaying = evalMeter.isDecaying;
  } else {
    world.shotMeter.active = false;
    world.shotMeter.isDecaying = false;
  }
}

function emptyInput(): TeamInput {
  return {
    actionHeld: false,
    actionJustPressed: false,
    actionJustReleased: false,
    leanDir: 0,
  };
}

function stepSubPhysics(
  world: PhysicsWorld,
  dt: number,
  blueInput: TeamInput,
  redInput: TeamInput,
  allowScoring: boolean,
  rng: () => number,
): void {
  const g = world.arena.gravity * (world.modifier.gravityMult ?? 1.0);
  const ball = world.ball;

  if (ball.shooterIgnoreTimer > 0) {
    ball.shooterIgnoreTimer = Math.max(0, ball.shooterIgnoreTimer - dt);
  }
  if (ball.shotBlockableTimer > 0) {
    ball.shotBlockableTimer = Math.max(0, ball.shotBlockableTimer - dt);
  }
  if (ball.rimBounceTimer > 0) {
    ball.rimBounceTimer = Math.max(0, ball.rimBounceTimer - dt);
  }

  for (const player of world.players) {
    const input = player.team === 'blue' ? blueInput : redInput;
    updatePlayer(world, player, input, dt, g, rng);
    if (world.posterizer?.active) return;
  }

  resolvePlayerCollisions(world);

  ball.prevY = ball.y;
  if (ball.holderId) {
    const holder = world.players.find((p) => p.id === ball.holderId);
    if (!holder) {
      ball.holderId = null;
    } else {
      const hand = getPlayerHandPosition(holder, world.modifier.armLengthScale);
      if (holder.dunkPhase === 'windup') {
        ball.x = hand.x;
        ball.y = hand.y;
        ball.vx = holder.vx;
        ball.vy = holder.vy;
        ball.angVel = holder.facing * 12;
        ball.angle += ball.angVel * dt;
      } else if (holder.isTwoHandShooting) {
        ball.x = hand.x + holder.facing * ball.radius * 0.45;
        ball.y = hand.y + ball.radius * 0.42;
        ball.vx = holder.vx;
        ball.vy = holder.vy;
        ball.angVel = holder.armAngVel * 0.55;
        ball.angle += ball.angVel * dt;
      } else {
        const leadX = holder.facing * ball.radius * 0.52;
        ball.x = hand.x + leadX;
        ball.y = hand.y + ball.radius * 0.16;
        ball.vx = holder.vx;
        ball.vy = holder.vy;
        ball.angVel = holder.armAngVel * 0.55;
        ball.angle += ball.angVel * dt;
      }

      if (allowScoring && holder.dunkPhase === 'none') {
        const stolen = tryStealHeldBall(world, holder, rng);
        if (stolen) {
          for (const hoop of world.hoops) {
            updateHoopAndNet(world, hoop, dt, g);
          }
          return;
        }

        // Auto-initiate Dunk or Posterizer Cutscene when soaring toward the rim!
        const targetHoop = holder.team === 'blue' ? world.hoops[1] : world.hoops[0];
        const distToRim = Math.hypot(holder.x - targetHoop.rimX, holder.y - targetHoop.rimY);
        if (
          !holder.grounded &&
          distToRim < 2.35 &&
          holder.y >= targetHoop.rimY - 1.35 &&
          holder.vy > -2.5
        ) {
          const contest = computeShotContest(world, holder);
          const posterVictim = canTriggerPosterizer(world, holder);
          const posterChance = getPosterizerChance(world, holder);
          if (posterVictim && contest.percent >= 25 && rng() < posterChance) {
            startPosterizerCutscene(world, holder, posterVictim);
            return;
          }
          if (canTriggerDunk(world, holder, contest.percent, rng)) {
            startDunkWindup(world, holder);
          }
        }
      }
    }
  } else {
    ball.vy -= g * dt;
    // Court Wind chaos modifier applies shifting horizontal gusts to airborne ball
    if (world.modifier.windForce) {
      const windAccel = Math.sin(world.elapsedTime * 1.45) * world.modifier.windForce;
      ball.vx += windAccel * dt;
    }
    const dragFactor = Math.max(0, 1 - ball.airDrag * dt);
    ball.vx *= dragFactor;
    ball.vy *= dragFactor;

    // Guaranteed Green far-back swish leniency + Logo Magnet / English / Glass Magnet / Magnet Rim guidance!
    const targetHoop = ball.lastTouchTeam === 'red' ? world.hoops[0] : world.hoops[1];
    const dxToRim = targetHoop.rimX - ball.x;
    if (
      (ball.isGuaranteedGreen || ball.logoMagnet || ball.englishMagnet || ball.glassMagnet) &&
      ball.vy < 0
    ) {
      const pullRange = ball.logoMagnet ? 4.4 : targetHoop.rimRadius * 2.45;
      const pullStrength = ball.logoMagnet ? 18 : ball.englishMagnet || ball.glassMagnet ? 16 : 13;
      if (
        Math.abs(dxToRim) < pullRange &&
        ball.y > targetHoop.rimY - 0.14 &&
        ball.y < targetHoop.rimY + 3.0 &&
        (!ball.touchedBackboard || ball.glassMagnet || ball.englishMagnet)
      ) {
        ball.vx += (dxToRim * 6.8 - ball.vx) * Math.min(1, dt * pullStrength);
      }
    } else if (
      world.modifier.rimMagnet &&
      ball.vy < 0 &&
      Math.abs(dxToRim) < targetHoop.rimRadius * 2.65 &&
      ball.y > targetHoop.rimY - 0.12 &&
      ball.y < targetHoop.rimY + 2.25
    ) {
      ball.vx += (dxToRim * 5.2 - ball.vx) * Math.min(1, dt * world.modifier.rimMagnet);
    }

    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.angle += ball.angVel * dt;
    ball.angVel *= Math.max(0, 1 - 0.35 * dt);

    const wentOutOfBounds = resolveBallHoopCollisions(world, allowScoring);
    if (wentOutOfBounds) {
      return;
    }
    resolveBallCourtCollisions(world);
    updateUnderRimGuards(world);
    resolveBallPlayerInteractions(world, allowScoring);
  }

  for (const hoop of world.hoops) {
    updateHoopAndNet(world, hoop, dt, g);
  }

  if (allowScoring && world.roundResetTimer <= 0 && !ball.holderId) {
    checkBasketScoring(world);
  }
}

function updateUnderRimGuards(world: PhysicsWorld): void {
  const b = world.ball;
  let insideAnyCylinder = false;

  for (const hoop of world.hoops) {
    const horizDist = Math.abs(b.x - hoop.rimX);
    const inCylinder = horizDist < hoop.rimRadius + b.radius * 0.72;
    if (!inCylinder) continue;

    insideAnyCylinder = true;

    // Flashy Jelly Lay swoops low near the rim then arcs up & in — allow it to clear rim top!
    if (b.isJellyLay) {
      if (b.y > hoop.rimY + 0.04) {
        b.clearedRimTop = true;
        b.enteredFromUnder = false;
      }
      continue;
    }

    if (b.y < hoop.rimY - 0.02 && b.vy > 0.15) {
      b.enteredFromUnder = true;
      b.clearedRimTop = false;
      if (b.y > hoop.rimY - 0.72) {
        b.vy *= 0.86;
      }
    }

    if (!b.enteredFromUnder && b.y > hoop.rimY + 0.08) {
      b.clearedRimTop = true;
    }
  }

  if (!insideAnyCylinder) {
    if (b.enteredFromUnder) {
      b.enteredFromUnder = false;
    }
    const maxRimY = Math.max(world.hoops[0].rimY, world.hoops[1].rimY);
    if (b.y > maxRimY + 0.25) {
      b.clearedRimTop = true;
    }
  }
}

/**
 * Balanced ball stealing:
 * - Slightly harder for AI to steal (tighter reach, higher cooldown, difficulty-scaled chance).
 * - Clamp Reach skill expands steal reach while active.
 */
function tryStealHeldBall(
  world: PhysicsWorld,
  holder: RagdollPlayer,
  rng: () => number,
): boolean {
  const b = world.ball;
  if (holder.stealImmunityTimer > 0 || holder.gripLockTimer > 0) return false;

  for (const opp of world.players) {
    if (opp.team === holder.team || opp.stealCooldown > 0 || opp.grabCooldown > 0 || opp.stunTimer > 0) {
      continue;
    }
    const activelyLeaping = !opp.grounded && opp.y > PLAYER_BASE_Y * opp.heightScale + 0.28;
    const stretchActive = opp.armStretchTimer > 0 || opp.miniZipTimer > 0;
    if (!opp.isHoldingAction && !activelyLeaping && !stretchActive) continue;

    const isAiOpp = isCpuMode(world.mode) && opp.team === 'red';
    const oppStats = getCharacterById(opp.characterId).stats;
    const stealStatMult = clamp(1 + oppStats.steal * 0.015, 0.62, 1.38);
    const oppHand = getPlayerHandPosition(opp, world.modifier.armLengthScale);
    const dist = Math.hypot(b.x - oppHand.x, b.y - oppHand.y);
    const postShieldMult = holder.isPostingUp ? 0.72 : 1.0;
    const baseReach = ((isAiOpp ? 0.24 : 0.38) * stealStatMult * postShieldMult) + (stretchActive ? 0.36 : 0);
    const stealRadius = b.radius + baseReach * Math.sqrt(world.modifier.armLengthScale);

    if (dist < stealRadius) {
      const statSuccessBonus = oppStats.steal * 0.008;
      if (isAiOpp) {
        const aiSuccessProb = clamp(
          ((world.difficulty === 'easy'
            ? 0.22
            : world.difficulty === 'normal'
              ? 0.36
              : world.difficulty === 'hard'
                ? 0.54
                : 0.74) +
            statSuccessBonus) *
            (holder.isPostingUp ? 0.6 : 1.0),
          0.08,
          0.88,
        );
        if (rng() > aiSuccessProb) {
          opp.stealCooldown = 0.75;
          continue;
        }
      } else if (oppStats.steal < -4 && rng() > clamp(0.88 + statSuccessBonus * 1.4, 0.52, 0.96)) {
        opp.stealCooldown = 0.55;
        continue;
      }

      holder.hasBall = false;
      holder.grabCooldown = 0.62;
      holder.stealCooldown = 0.45;
      holder.hitFlash = 0.1;

      opp.stealCooldown = isAiOpp ? 1.45 : 0.85;
      opp.stealImmunityTimer = 0.75;
      opp.lastBlockOrStealTimer = 2.0;
      opp.hasBall = true;
      opp.chargeTime = 0;

      b.holderId = opp.id;
      b.lastTouchTeam = opp.team;
      b.isDunkShot = false;
      b.isGreenShot = false;
      b.isGuaranteedGreen = false;
      b.shotWasFouled = false;
      b.enteredFromUnder = false;
      b.hitFlash = 0.14;

      world.matchSteals += 1;
      if (opp.team === 'blue') {
        world.matchStats.steals += 1;
      }

      world.hitstopTimer = 0.04;
      world.cameraTrauma = Math.min(1, world.cameraTrauma + 0.38);
      // No comic callout on steals (requested) — crisp animated shop Effect burst only!
      world.events.push({
        type: 'steal',
        x: b.x,
        y: b.y,
        intensity: 0.95,
        team: opp.team,
      });
      return true;
    }
  }
  return false;
}

export function startDunkWindup(world: PhysicsWorld, p: RagdollPlayer): void {
  if (p.dunkPhase !== 'none') return;
  const targetHoop = p.team === 'blue' ? world.hoops[1] : world.hoops[0];
  const dunkStyle: DunkAnimId = p.team === 'blue' ? world.activeDunkAnim : 'basic_slam';

  p.dunkPhase = 'windup';
  p.dunkAnimId = dunkStyle;
  p.dunkAnimMax = dunkStyle === 'windmill' || dunkStyle === 'spin_360' ? 0.52 : 0.44;
  p.dunkAnimTimer = p.dunkAnimMax;
  p.dunkStartX = p.x;
  p.dunkStartY = p.y;
  p.dunkTargetX = targetHoop.rimX - p.facing * 0.48;
  p.dunkTargetY = targetHoop.rimY + 0.12;
  p.grounded = false;
  p.stealImmunityTimer = 0.6;
}

function finishDunkFlush(world: PhysicsWorld, p: RagdollPlayer): void {
  const ball = world.ball;
  const targetHoop = p.team === 'blue' ? world.hoops[1] : world.hoops[0];
  const contest = computeShotContest(world, p);

  if (p.team === 'blue') {
    world.matchStats.shotsAttempted += 1;
  }

  p.dunkPhase = 'slam';
  p.hasBall = false;
  p.grabCooldown = 0.4;
  p.followThroughTimer = 0.2;
  p.lastDunkTimer = 2.0;
  if (p.posterBounceArmed) {
    p.posterBounceArmed = false;
    const opp = world.players.find((o) => o.team !== p.team);
    if (opp && Math.abs(opp.x - targetHoop.rimX) < 3.6) {
      opp.flattenedTimer = 1.5;
      opp.stunTimer = 1.0;
    }
  }

  ball.holderId = null;
  ball.lastTouchTeam = p.team;
  ball.lastShooterId = p.id;
  ball.isDunkShot = true;
  ball.isGreenShot = false;
  ball.shotWasFouled = p.rammedTimer > 0 && world.mode !== 'my_court';
  ball.shotContestPct = contest.percent;
  ball.shooterIgnoreTimer = 0.26;
  ball.shotBlockableTimer = 0.1;
  ball.touchedRim = false;
  ball.touchedBackboard = false;
  ball.clearedRimTop = true;
  ball.enteredFromUnder = false;

  ball.x = targetHoop.rimX;
  ball.y = targetHoop.rimY + 0.24;
  ball.vx = p.facing * 0.45;
  ball.vy = -9.4;
  ball.angVel = -p.facing * 15;

  targetHoop.flexVel = -p.facing * 13.5;
  p.vx = -p.facing * 1.4;
  p.vy = 1.4;
  p.hitFlash = 0.12;
  ball.hitFlash = 0.12;

  world.hitstopTimer = 0.065;
  world.cameraTrauma = Math.min(1, world.cameraTrauma + 0.78);

  world.events.push({
    type: 'dunk',
    x: targetHoop.rimX,
    y: targetHoop.rimY,
    intensity: 1.0,
    team: p.team,
  });
}

function updatePlayer(
  world: PhysicsWorld,
  p: RagdollPlayer,
  input: TeamInput,
  dt: number,
  g: number,
  rng: () => number,
): void {
  if (p.grabCooldown > 0) p.grabCooldown = Math.max(0, p.grabCooldown - dt);
  if (p.stealCooldown > 0) p.stealCooldown = Math.max(0, p.stealCooldown - dt);
  if (p.stealImmunityTimer > 0) p.stealImmunityTimer = Math.max(0, p.stealImmunityTimer - dt);
  if (p.rammedTimer > 0) p.rammedTimer = Math.max(0, p.rammedTimer - dt);
  if (p.coyoteTimer > 0) p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
  if (p.jumpBufferTimer > 0) p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - dt);
  if (p.followThroughTimer > 0) p.followThroughTimer = Math.max(0, p.followThroughTimer - dt);
  if (p.layupTimer > 0) {
    p.layupTimer = Math.max(0, p.layupTimer - dt);
    if (p.layupPhase === 'jelly') {
      p.jellySwitchPhase = clamp(1 - p.layupTimer / 0.58, 0, 1);
    }
    if (p.layupTimer <= 0) {
      p.layupPhase = 'none';
      p.jellySwitchPhase = 0;
    }
  }
  if (p.abilityCooldown > 0) p.abilityCooldown = Math.max(0, p.abilityCooldown - dt);
  if (p.abilityActiveTimer > 0) p.abilityActiveTimer = Math.max(0, p.abilityActiveTimer - dt);
  if (p.stunTimer > 0) p.stunTimer = Math.max(0, p.stunTimer - dt);
  if (p.flattenedTimer > 0) p.flattenedTimer = Math.max(0, p.flattenedTimer - dt);
  if (p.armStretchTimer > 0) {
    p.armStretchTimer = Math.max(0, p.armStretchTimer - dt);
    if (p.armStretchTimer <= 0) p.armStretchScale = 1.0;
  }
  if (p.lowGravTimer > 0) p.lowGravTimer = Math.max(0, p.lowGravTimer - dt);
  if (p.hoverTimer > 0) p.hoverTimer = Math.max(0, p.hoverTimer - dt);
  if (p.anchorTimer > 0) p.anchorTimer = Math.max(0, p.anchorTimer - dt);
  if (p.surgeTimer > 0) p.surgeTimer = Math.max(0, p.surgeTimer - dt);
  if (p.heavyTimer > 0) p.heavyTimer = Math.max(0, p.heavyTimer - dt);
  if (p.gripLockTimer > 0) p.gripLockTimer = Math.max(0, p.gripLockTimer - dt);
  if (p.repelShieldTimer > 0) p.repelShieldTimer = Math.max(0, p.repelShieldTimer - dt);
  if (p.miniZipTimer > 0) p.miniZipTimer = Math.max(0, p.miniZipTimer - dt);
  if (p.freightTrainTimer > 0) p.freightTrainTimer = Math.max(0, p.freightTrainTimer - dt);
  if (p.hypeShakeTimer > 0) p.hypeShakeTimer = Math.max(0, p.hypeShakeTimer - dt);
  if (p.lastBlockOrStealTimer > 0) p.lastBlockOrStealTimer = Math.max(0, p.lastBlockOrStealTimer - dt);
  if (p.lastDunkTimer > 0) p.lastDunkTimer = Math.max(0, p.lastDunkTimer - dt);
  if (p.lastReboundTimer > 0) p.lastReboundTimer = Math.max(0, p.lastReboundTimer - dt);

  // Active Ragdoll tumble / flop / vortex / scored_on physics (clamped headAngle so heads never glitch)
  if (p.ragdollTimer > 0) {
    p.ragdollTimer = Math.max(0, p.ragdollTimer - dt);
    if (p.ragdollMode === 'vortex') {
      p.headAngle = clamp(Math.sin(world.elapsedTime * 24) * 0.78, -0.85, 0.85);
      p.armAngle = p.angle + Math.sin(world.elapsedTime * 30) * 2.1;
      p.offArmAngle = p.angle - Math.cos(world.elapsedTime * 28) * 2.1;
      p.legSpread = 0.75;
      if (p.ragdollTimer <= 0) p.ragdollMode = 'none';
      return;
    }
    if (p.ragdollMode === 'poster' || p.ragdollMode === 'scored_on') {
      p.vy -= g * dt;
      p.x = clamp(
        p.x + p.vx * dt,
        -world.courtHalfWidth + 0.65,
        world.courtHalfWidth - 0.65,
      );
      p.y += p.vy * dt;
      if (p.y < 0.62) {
        p.y = 0.62;
        if (Math.abs(p.vy) > 1.3) {
          p.vy = Math.abs(p.vy) * 0.42;
          p.vx *= 0.76;
          p.ragdollSpin *= 0.75;
        } else {
          p.vy = 0;
          p.vx *= Math.max(0, 1 - 4.0 * dt);
          p.ragdollSpin *= Math.max(0, 1 - 5.0 * dt);
        }
      }
      p.angle += p.ragdollSpin * dt;
      p.headAngle = clamp(Math.sin(world.elapsedTime * 20) * 0.72, -0.85, 0.85);
      p.armAngle = p.angle + Math.sin(world.elapsedTime * 25) * 1.85;
      p.offArmAngle = p.angle - Math.cos(world.elapsedTime * 23) * 1.85;
      p.legSpread = 0.55 + Math.abs(Math.sin(world.elapsedTime * 16)) * 0.4;
      if (p.ragdollTimer <= 0) {
        p.ragdollMode = 'none';
        p.y = PLAYER_BASE_Y * p.heightScale;
        p.angle = 0;
        p.angVel = 0;
        p.headAngle = 0;
        p.headAngVel = 0;
        p.grounded = true;
      }
      return;
    }
    // 'flop' mode (semi-ragdollish recoil during AND-1 Broadcast Replay)
    if (p.ragdollMode === 'flop') {
      p.vy -= g * 0.85 * dt;
      p.x = clamp(p.x + p.vx * dt, -world.courtHalfWidth + 0.7, world.courtHalfWidth - 0.7);
      p.y += p.vy * dt;
      const standFloor = PLAYER_BASE_Y * p.heightScale * 0.72;
      if (p.y < standFloor) {
        p.y = standFloor;
        p.vy = 0;
        p.vx *= Math.max(0, 1 - 3.5 * dt);
      }
      const flopTilt = -p.facing * 0.88;
      p.angle += (flopTilt - p.angle) * Math.min(1, 5.5 * dt);
      p.headAngle = clamp(-p.facing * 0.44 + Math.sin(world.elapsedTime * 14) * 0.16, -0.75, 0.75);
      p.armAngle = p.angle + Math.sin(world.elapsedTime * 16) * 0.95;
      p.offArmAngle = p.angle - Math.cos(world.elapsedTime * 15) * 0.95;
      p.legSpread = 0.52;
      if (p.ragdollTimer <= 0) {
        p.ragdollMode = 'none';
      }
      return;
    }
  }

  p.lastLeanDir = input.leanDir;

  if (input.skillJustPressed && p.stunTimer <= 0) {
    triggerPlayerSkill(world, p);
  }

  // Active 2-Phase Cinematic Dunk Flight!
  if (p.dunkPhase === 'windup') {
    p.dunkAnimTimer = Math.max(0, p.dunkAnimTimer - dt);
    const prog = 1 - p.dunkAnimTimer / Math.max(0.01, p.dunkAnimMax);
    const ease = 1 - Math.pow(1 - Math.min(1, prog / 0.76), 2);
    p.x = p.dunkStartX + (p.dunkTargetX - p.dunkStartX) * ease;
    p.y =
      p.dunkStartY +
      (p.dunkTargetY - p.dunkStartY) * ease +
      Math.sin(Math.min(1, prog / 0.76) * Math.PI) * 0.65;
    p.vx = (p.dunkTargetX - p.dunkStartX) * 1.4;
    p.vy = 0;
    p.angle = -p.facing * (0.18 + prog * 0.16);
    p.grounded = false;

    if (p.dunkAnimId === 'spin_360') {
      p.dunkSpinAngle = prog * Math.PI * 2.15 * p.facing;
    } else if (p.dunkAnimId === 'behind_back') {
      p.dunkSpinAngle = Math.sin(prog * Math.PI) * 1.85 * p.facing;
    } else {
      p.dunkSpinAngle = 0;
    }

    if (p.dunkAnimId === 'windmill') {
      p.armAngle = p.angle - p.facing * (0.35 + prog * Math.PI * 2.1);
      p.offArmAngle = p.angle + p.facing * 2.1;
    } else if (p.dunkAnimId === 'tomahawk') {
      const chop = prog < 0.58 ? 1.55 * (prog / 0.58) : 1.55 - ((prog - 0.58) / 0.42) * 2.95;
      p.armAngle = p.angle + p.facing * chop;
      p.offArmAngle = p.angle + p.facing * 2.35;
    } else if (p.dunkAnimId === 'behind_back') {
      p.armAngle = p.angle + p.facing * (2.35 - prog * 3.45);
      p.offArmAngle = p.angle - p.facing * (1.2 - prog * 1.8);
    } else {
      const slamSweep =
        prog < 0.55 ? 0.55 * (prog / 0.55) : 0.55 - ((prog - 0.55) / 0.45) * 1.95;
      p.armAngle = p.angle + p.facing * slamSweep;
      p.offArmAngle = p.angle + p.facing * (slamSweep - 0.12);
    }

    if (prog >= 0.74) {
      finishDunkFlush(world, p);
    }
    return;
  } else if (p.dunkPhase === 'slam') {
    p.dunkAnimTimer = Math.max(0, p.dunkAnimTimer - dt);
    if (p.dunkAnimTimer <= 0) {
      p.dunkPhase = 'none';
    }
  } else {
    p.dunkSpinAngle *= Math.max(0, 1 - 14 * dt);
  }

  const effectiveHeld = p.stunTimer > 0 ? false : input.actionHeld;
  const effectiveLean: -1 | 0 | 1 = p.stunTimer > 0 ? 0 : input.leanDir;

  p.wasHoldingAction = p.isHoldingAction;
  p.isHoldingAction = effectiveHeld;

  if (input.actionJustPressed && p.stunTimer <= 0) {
    p.jumpBufferTimer = 0.13;
  }

  if (p.isHoldingAction) {
    p.chargeTime += dt;
    // Continuous 2-second lean arc accumulation while shooting!
    if (effectiveLean !== 0) {
      p.leanArcAccum = clamp(p.leanArcAccum + effectiveLean * dt, -LEAN_ARC_MAX_TIME, LEAN_ARC_MAX_TIME);
    }
    // Holding the shot meter way too long past decay causes the player to fumble/drop the ball!
    if (p.hasBall && p.chargeTime >= SHOT_METER_FUMBLE_TIME) {
      fumbleBallFromPlayer(world, p);
      p.chargeTime = 0;
      p.leanArcAccum = 0;
      return;
    }
  } else if (p.hasBall && effectiveLean !== 0) {
    // Allow building lean arc slightly even just before release while dribbling/leaning
    p.leanArcAccum = clamp(
      p.leanArcAccum + effectiveLean * dt * 0.65,
      -LEAN_ARC_MAX_TIME,
      LEAN_ARC_MAX_TIME,
    );
  } else {
    // Gently return leanArcAccum toward 0 when neutral
    const decay = dt * 1.4;
    if (Math.abs(p.leanArcAccum) <= decay) {
      p.leanArcAccum = 0;
    } else {
      p.leanArcAccum -= Math.sign(p.leanArcAccum) * decay;
    }
  }

  if (input.actionJustReleased && p.stunTimer <= 0) {
    if (p.hasBall) {
      const contest = computeShotContest(world, p);
      const posterVictim = canTriggerPosterizer(world, p);
      const posterChance = getPosterizerChance(world, p);
      if (posterVictim && contest.percent >= 25 && rng() < posterChance) {
        startPosterizerCutscene(world, p, posterVictim);
        p.chargeTime = 0;
        p.leanArcAccum = 0;
        return;
      } else if (!p.isPostingUp && canTriggerDunk(world, p, contest.percent, rng)) {
        startDunkWindup(world, p);
      } else if (p.chargeTime < MIN_SHOT_HOLD_TIME) {
        performDribbleToss(world, p);
      } else {
        releaseBallFromPlayer(world, p, rng);
      }
    } else if (!p.grounded && p.vy > 2.5) {
      p.vy *= 0.62;
    }
    p.chargeTime = 0;
    p.leanArcAccum = 0;
  }

  // Paint Post-Up detection: near the paint with defender directly in front
  const targetHoopForPost = p.team === 'blue' ? world.hoops[1] : world.hoops[0];
  const oppForPost = world.players.find((o) => o.team !== p.team);
  const dirToPostRim: 1 | -1 = p.team === 'blue' ? 1 : -1;
  const distToPostRim = Math.abs(targetHoopForPost.rimX - p.x);
  const defenderInFront =
    oppForPost !== undefined &&
    (oppForPost.x - p.x) * dirToPostRim > 0.05 &&
    Math.abs(oppForPost.x - p.x) < 2.35 &&
    Math.abs(oppForPost.y - p.y) < 1.35;
  if (
    p.hasBall &&
    p.grounded &&
    !world.freeThrow?.active &&
    distToPostRim <= 4.35 &&
    defenderInFront
  ) {
    p.isPostingUp = true;
    p.postUpTimer += dt;
  } else {
    p.isPostingUp = false;
    p.postUpTimer = 0;
    if (p.followThroughTimer <= 0) {
      p.postMove = 'none';
    }
  }

  const pStats = getCharacterById(p.characterId).stats;
  const spdMult = 1 + pStats.spd * 0.01;
  const vrtMult = 1 + pStats.vrt * 0.0065;

  if (p.jumpBufferTimer > 0 && (p.grounded || p.coyoteTimer > 0)) {
    p.jumpBufferTimer = 0;
    p.coyoteTimer = 0;
    p.grounded = false;

    const jumpScale = (world.arena.id === 'lunar' ? 0.86 : 1.0) * (world.modifier.jumpMult ?? 1.0);
    const surgeBoost = p.surgeTimer > 0 ? 1.2 : 1.0;
    const baseJumpVy = 9.95 * jumpScale * surgeBoost * vrtMult;
    // Basket Random-style jump launch: aim your jump by leaning your body angle!
    const angleDirVx = -Math.sin(p.angle) * (p.surgeTimer > 0 ? 9.6 : 8.2);
    const leanBonusVx = effectiveLean * (p.surgeTimer > 0 ? 3.8 : 2.9);
    const postFadeBoost =
      p.isPostingUp && effectiveLean === -dirToPostRim ? -dirToPostRim * 2.2 : 0;
    const leanImpulseX = (angleDirVx + leanBonusVx + postFadeBoost) * spdMult;

    p.vy = baseJumpVy;
    p.vx = clamp(p.vx * 0.35 + leanImpulseX, -9.2 * spdMult, 9.2 * spdMult);
    p.angVel += -effectiveLean * 2.4;
    p.squashX = 0.84;
    p.squashY = 1.22;

    world.events.push({
      type: 'jump',
      x: p.x,
      y: 0.05,
      intensity: 0.6,
      team: p.team,
    });
  }

  // Basket Random-style ground leaning: DO NOT slide horizontally along the floor when grounded!
  // Instead, leaning sensitively tilts your body so you aim your jump direction.
  // While airborne, leaning still steers horizontally in mid-air.
  if (p.grounded) {
    if (effectiveLean !== 0) {
      p.angVel += -effectiveLean * 16.5 * dt;
    }
  } else if (effectiveLean !== 0) {
    const airAccel = 9.6 * (p.surgeTimer > 0 ? 1.3 : 1.0) * spdMult;
    p.vx += effectiveLean * airAccel * dt;
    p.angVel += -effectiveLean * 3.8 * dt;
  }

  // MJ Hang-Time Hover freezes gravity; Shai Silky Float halves gravity!
  if (p.hoverTimer > 0) {
    p.vy = 0;
  } else {
    const gravScale = p.lowGravTimer > 0 ? 0.48 : 1.0;
    p.vy -= g * gravScale * dt;
  }

  if (p.grounded) {
    // Grounded friction stops landing slide cleanly unless on slippery ice
    const groundStopDrag =
      world.arena.id === 'ice'
        ? Math.pow(world.arena.floorFriction, dt * 60)
        : Math.pow(0.72, dt * 60);
    p.vx *= groundStopDrag;
    if (Math.abs(p.vx) < 0.05) p.vx = 0;
  } else {
    p.vx *= Math.max(0, 1 - 0.55 * dt);
  }
  const maxVx =
    (p.surgeTimer > 0 || p.miniZipTimer > 0 || p.freightTrainTimer > 0 ? 13.5 : 9.5) * spdMult;
  p.vx = clamp(p.vx, -maxVx, maxVx);

  p.x += p.vx * dt;
  p.y += p.vy * dt;

  const minX = -world.courtHalfWidth + PLAYER_BODY_RADIUS * p.widthScale + 0.12;
  const maxX = world.courtHalfWidth - PLAYER_BODY_RADIUS * p.widthScale - 0.12;
  if (p.x < minX) {
    p.x = minX;
    p.vx = Math.abs(p.vx) * 0.45;
  } else if (p.x > maxX) {
    p.x = maxX;
    p.vx = -Math.abs(p.vx) * 0.45;
  }

  const standY = PLAYER_BASE_Y * p.heightScale;
  if (p.y <= standY) {
    if (!p.grounded && p.vy < -3.0) {
      p.squashX = 1.18;
      p.squashY = 0.85;
      // Embiid Heavy Fall shockwave!
      if (p.heavyTimer > 0) {
        p.heavyTimer = 0;
        world.cameraTrauma = Math.min(1, world.cameraTrauma + 0.85);
        for (const opp of world.players) {
          if (opp.team !== p.team && Math.abs(opp.x - p.x) < 4.5) {
            opp.grounded = false;
            opp.vy = 7.4;
            opp.vx = Math.sign(opp.x - p.x || 1) * 6.2;
            opp.angVel = Math.sign(opp.x - p.x || 1) * 10;
            opp.stunTimer = 0.55;
          }
        }
        if (!world.ball.holderId) {
          world.ball.vx = Math.sign(p.x - world.ball.x) * 4.5;
          world.ball.vy = Math.max(world.ball.vy, 4.8);
        }
      }
    }
    p.y = standY;
    p.vy = 0;
    p.grounded = true;
    p.coyoteTimer = 0.1;
  } else {
    p.grounded = false;
  }

  if (p.y > world.ceilingY - 0.8) {
    p.y = world.ceilingY - 0.8;
    p.vy = -Math.abs(p.vy) * 0.4;
  }

  if (p.anchorTimer > 0) {
    // Cade Floor General Anchor: locks ragdoll completely upright
    p.angle *= Math.max(0, 1 - 18 * dt);
    p.angVel = 0;
  } else {
    // Sensitive Basket Random lean tilt when pressing left/right so you clearly aim your jump
    const targetTilt =
      p.stunTimer > 0
        ? p.facing * 0.42
        : effectiveLean !== 0
          ? -effectiveLean * (p.grounded ? 0.62 : 0.44)
          : p.isPostingUp
            ? p.facing * 0.14
            : 0;
    const uprightStiff = p.grounded ? (effectiveLean !== 0 ? 22 : 18) : 11;
    const uprightDamp = p.grounded ? 5.8 : 4.2;
    p.angVel += ((targetTilt - p.angle) * uprightStiff - p.angVel * uprightDamp) * dt;
    if (p.hypeShakeTimer > 0) {
      p.angVel += Math.sin(world.elapsedTime * 42) * 34 * dt;
    }
    p.angle += p.angVel * dt;
    p.angle = clamp(p.angle, -0.92, 0.92);
  }

  const chargingLayup = p.hasBall && p.isHoldingAction && isInLayupZone(world, p);
  p.isTwoHandShooting =
    (p.hasBall && p.isHoldingAction && !chargingLayup && p.layupPhase === 'none') ||
    (p.followThroughTimer > 0 && p.layupPhase === 'none');

  let desiredArmAngle: number;
  let desiredOffArmAngle: number;
  let armStiff = 210;
  let armDamp = 26;

  if (p.dunkPhase === 'slam') {
    desiredArmAngle = p.angle - p.facing * 1.45;
    desiredOffArmAngle = p.angle + p.facing * 2.4;
    armStiff = 240;
    armDamp = 24;
  } else if (p.layupPhase !== 'none' && p.layupTimer > 0) {
    // One-arm layup follow-through (underhand scoop or spinning Jelly finger-roll!)
    if (p.layupPhase === 'floater') {
      desiredArmAngle = p.angle - p.facing * 0.22;
      desiredOffArmAngle = p.angle + p.facing * 2.35;
    } else if (p.layupPhase === 'jelly') {
      // Two-stage Jelly Layup: first transfer ball across body from primary hand to off-hand (0..0.45),
      // then extend off-hand up and scoop/spin it into the hoop (0.45..1.0)
      const jellyProg = clamp(1 - p.layupTimer / 0.58, 0, 1);
      p.jellySwitchPhase = jellyProg;
      if (jellyProg < 0.45) {
        const t = jellyProg / 0.45;
        desiredArmAngle = p.angle - p.facing * (1.75 - t * 0.85);
        desiredOffArmAngle = p.angle + p.facing * (2.2 - t * 1.45);
      } else {
        const t = (jellyProg - 0.45) / 0.55;
        desiredArmAngle = p.angle - p.facing * (0.9 + t * 1.25);
        desiredOffArmAngle = p.angle - p.facing * (0.35 + t * 0.95);
      }
      p.dunkSpinAngle = Math.sin(jellyProg * Math.PI) * 1.35 * p.facing;
    } else {
      // Single-arm underhand scoop rising smoothly from low hip to backboard/rim
      const underProg = clamp(1 - p.layupTimer / 0.46, 0, 1);
      desiredArmAngle = p.angle - p.facing * (1.85 - underProg * 1.35);
      desiredOffArmAngle = p.angle + p.facing * 2.5;
    }
    armStiff = 270;
    armDamp = 24;
  } else if (chargingLayup) {
    // Charging a layup: ONE arm cocked low for an underhand scoop, off-arm tucked back!
    const gather = clamp(p.chargeTime / SHOT_METER_MAX_TIME, 0, 1);
    desiredArmAngle = p.angle - p.facing * (2.3 - gather * 0.75);
    desiredOffArmAngle = p.angle + p.facing * 2.55;
    armStiff = 260;
    armDamp = 26;
  } else if (p.hasBall && p.isHoldingAction) {
    // Two-handed jump shot gather
    const gather = clamp(p.chargeTime / SHOT_METER_MAX_TIME, 0, 1);
    desiredArmAngle = p.angle + p.facing * (0.18 + gather * 0.26);
    desiredOffArmAngle = p.angle - p.facing * (0.12 + gather * 0.16);
    armStiff = 285;
    armDamp = 28;
  } else if (p.followThroughTimer > 0) {
    desiredArmAngle = p.angle - p.facing * 0.62;
    desiredOffArmAngle = p.angle - p.facing * 0.34;
    armStiff = 230;
    armDamp = 25;
  } else if (p.isHoldingAction) {
    desiredArmAngle = p.angle + p.facing * 0.08;
    desiredOffArmAngle = p.angle + p.facing * 2.25;
    armStiff = 270;
    armDamp = 29;
  } else if (p.hasBall) {
    desiredArmAngle = p.angle - p.facing * 2.15;
    desiredOffArmAngle = p.angle + p.facing * 2.45;
    armStiff = 185;
    armDamp = 26;
  } else {
    desiredArmAngle = p.angle - p.facing * 2.86;
    desiredOffArmAngle = p.angle + p.facing * 2.92;
    armStiff = 200;
    armDamp = 27;
  }

  p.armAngVel += ((desiredArmAngle - p.armAngle) * armStiff - p.armAngVel * armDamp) * dt;
  p.armAngle += p.armAngVel * dt;

  p.offArmAngVel += ((desiredOffArmAngle - p.offArmAngle) * armStiff - p.offArmAngVel * armDamp) * dt;
  p.offArmAngle += p.offArmAngVel * dt;

  // Critically damped bobblehead spring strictly clamped so player heads never glitch or spin wildly
  const headTarget = clamp(p.angle * 0.65 - clamp(p.vx * 0.032, -0.18, 0.18), -0.38, 0.38);
  p.headAngVel += ((headTarget - p.headAngle) * 54 - p.headAngVel * 10.5) * dt;
  p.headAngVel = clamp(p.headAngVel, -6.5, 6.5);
  p.headAngle = clamp(p.headAngle + p.headAngVel * dt, -0.42, 0.42);

  if (p.grounded) {
    p.legPhase += p.vx * dt * 2.8;
    p.legSpread += (Math.min(0.45, Math.abs(p.vx) * 0.08 + 0.12) - p.legSpread) * Math.min(1, dt * 10);
  } else {
    p.legSpread += (0.42 - p.legSpread) * Math.min(1, dt * 8);
  }

  const squashRate = 1 - Math.exp(-14 * dt);
  p.squashX += (1 - p.squashX) * squashRate;
  p.squashY += (1 - p.squashY) * squashRate;
}

function performDribbleToss(world: PhysicsWorld, p: RagdollPlayer): void {
  const ball = world.ball;
  p.hasBall = false;
  p.grabCooldown = 0.22;
  p.followThroughTimer = 0;

  ball.holderId = null;
  ball.lastTouchTeam = p.team;
  ball.lastShooterId = p.id;
  ball.isDunkShot = false;
  ball.isGreenShot = false;
  ball.isGuaranteedGreen = false;
  ball.isLayupShot = false;
  ball.isJellyLay = false;
  ball.shotWasFouled = false;
  ball.shooterIgnoreTimer = 0.2;
  ball.shotBlockableTimer = 0;
  ball.clearedRimTop = false;
  ball.enteredFromUnder = false;

  ball.x = p.x + p.facing * 0.65;
  ball.y = Math.max(ball.radius + 0.2, p.y - 0.15);
  ball.vx = p.facing * 4.4 + p.vx * 0.35;
  ball.vy = 2.8;
  ball.angVel = -p.facing * 9;

  world.events.push({
    type: 'dribble_toss',
    x: ball.x,
    y: ball.y,
    intensity: 0.4,
    team: p.team,
  });
}

function fumbleBallFromPlayer(world: PhysicsWorld, p: RagdollPlayer): void {
  const ball = world.ball;
  p.hasBall = false;
  p.grabCooldown = 0.68;
  p.followThroughTimer = 0;
  p.isTwoHandShooting = false;
  p.hitFlash = 0.14;

  ball.holderId = null;
  ball.lastTouchTeam = p.team;
  ball.lastShooterId = p.id;
  ball.isDunkShot = false;
  ball.isGreenShot = false;
  ball.isGuaranteedGreen = false;
  ball.isLayupShot = false;
  ball.isJellyLay = false;
  ball.shotWasFouled = false;
  ball.shooterIgnoreTimer = 0.5;
  ball.shotBlockableTimer = 0;
  ball.clearedRimTop = false;
  ball.enteredFromUnder = false;

  ball.x = p.x + p.facing * 0.45;
  ball.y = Math.max(ball.radius + 0.18, p.y - 0.1);
  ball.vx = p.facing * 1.45 + p.vx * 0.25;
  ball.vy = 0.6;
  ball.angVel = -p.facing * 6;

  world.shotMeter.active = false;
  world.shotMeter.isDecaying = false;
  world.shotMeter.lastGrade = 'LATE';
  world.shotMeter.lastGradeTimer = 1.1;
  world.events.push({
    type: 'fumble',
    x: ball.x,
    y: ball.y,
    intensity: 0.65,
    team: p.team,
  });
}

function releaseBallFromPlayer(
  world: PhysicsWorld,
  p: RagdollPlayer,
  rng: () => number,
): void {
  const ball = world.ball;
  const shot = computeShotVelocity(world, p, true, rng);

  if (shot.isDunk) {
    startDunkWindup(world, p);
    return;
  }

  const isGreen = shot.timingGrade === 'PERFECT';
  const isLayup = shot.layupStyle !== 'none';
  const isJelly = shot.layupStyle === 'jelly';
  const defender = world.players.find((o) => o.team !== p.team);

  if (p.team === 'blue') {
    world.matchStats.shotsAttempted += 1;
    world.shotMeter.lastGrade = shot.timingGrade;
    world.shotMeter.lastGradeTimer = 1.1;
    if (defender) {
      world.contestFeedback = {
        percent: shot.contestPct,
        label: shot.contestLabel,
        perspective: 'offense',
        defenderId: defender.id,
        defenderX: defender.x,
        defenderY: defender.y,
        timer: 1.45,
      };
    }
  } else if (defender) {
    world.contestFeedback = {
      percent: shot.contestPct,
      label: shot.contestLabel,
      perspective: 'defense',
      defenderId: defender.id,
      defenderX: defender.x,
      defenderY: defender.y,
      timer: 1.45,
    };
  }

  p.hasBall = false;
  p.grabCooldown = 0.34;
  p.followThroughTimer = isLayup ? 0.44 : 0.34;
  p.postMove = shot.postMove;
  if (shot.postMove === 'fadeaway') {
    p.vx = -p.facing * 4.4;
    p.vy = Math.max(p.vy, 5.4);
    p.grounded = false;
    p.angle = p.facing * 0.46;
  } else if (shot.postMove === 'hook') {
    p.vy = Math.max(p.vy, 3.8);
    p.grounded = false;
    p.armAngle = -p.facing * 0.12;
  }
  const targetHoop = p.team === 'blue' ? world.hoops[1] : world.hoops[0];
  const distToRim = Math.hypot(targetHoop.rimX - p.x, targetHoop.rimY - p.y);
  const isBankLayup = isLayup && !isJelly && distToRim <= 3.55;
  if (isLayup) {
    p.layupPhase = shot.layupStyle;
    p.layupTimer = isJelly ? 0.58 : 0.46;
    p.jellySwitchPhase = 0;
  }

  ball.holderId = null;
  ball.lastTouchTeam = p.team;
  ball.lastShooterId = p.id;
  ball.isDunkShot = false;
  ball.isGreenShot = isGreen;
  ball.isGuaranteedGreen = shot.isGuaranteedGreen;
  ball.isLayupShot = isLayup;
  ball.isBankLayup = isBankLayup;
  ball.isJellyLay = isJelly;
  ball.isHeatCheckBall = p.heatCheckArmed;
  ball.englishMagnet = false;
  ball.glassMagnet = shot.isBankGreen;
  ball.chaosCurve = false;
  ball.pinballFlick = false;
  ball.unblockableShot = false;
  ball.logoMagnet = false;
  ball.mass = world.modifier.ballMassScale;
  p.heatCheckArmed = false;
  ball.shotWasFouled = p.rammedTimer > 0 && world.mode !== 'my_court';
  ball.shotContestPct = shot.contestPct;
  ball.shooterIgnoreTimer = 0.24;
  ball.shotBlockableTimer = isBankLayup ? 0.74 : isJelly ? 0.4 : 0.65;
  ball.touchedRim = false;
  ball.touchedBackboard = false;
  ball.clearedRimTop = false;
  ball.enteredFromUnder = false;

  if (shot.postMove === 'hook') {
    ball.y += 0.32;
  }

  // Reset trail buffer cleanly to release position so Green Shot Trail starts crisply from hand
  for (let i = 0; i < ball.trailX.length; i++) {
    ball.trailX[i] = ball.x;
    ball.trailY[i] = ball.y;
  }

  ball.vx = shot.vx;
  ball.vy = shot.vy;
  ball.angVel = isJelly ? -p.facing * 24 : p.facing * 11.5;
  p.armAngVel = -p.facing * (isJelly ? 15 : 11);
  p.offArmAngVel = -p.facing * 9.5;

  if (isJelly) {
    world.events.push({
      type: 'jelly_lay',
      x: ball.x,
      y: ball.y,
      intensity: 1.0,
      team: p.team,
      isGreen: true,
    });
  } else if (isLayup) {
    world.events.push({
      type: 'layup',
      x: ball.x,
      y: ball.y,
      intensity: 0.85,
      team: p.team,
      isGreen,
    });
  }

  if (isGreen && (p.team === 'blue' || world.mode === '2p')) {
    world.events.push({
      type: 'green_release',
      x: ball.x,
      y: ball.y,
      intensity: 1.0,
      team: p.team,
      isGreen: true,
    });
  }

  world.events.push({
    type: 'shoot',
    x: ball.x,
    y: ball.y,
    intensity: isGreen ? 0.95 : 0.75,
    team: p.team,
    isGreen,
  });
}

/**
 * Smoother Physics-Based Player-to-Player Collisions (Torso + Head capsule separation) & STRICT AND-1 detector:
 * - Smooth, jitter-free separation with crisp mid-air body bump momentum transfer.
 * - Only crazy high-speed rams that genuinely knock into the shooter trigger AND-1!
 */
function resolvePlayerCollisions(world: PhysicsWorld): void {
  const players = world.players;
  const minHeadDist = PLAYER_BASE_HEAD_RADIUS * world.modifier.headScale * 2.05;

  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];

      // Muggsy Pocket Rocket zips cleanly underneath taller defenders!
      if (a.miniZipTimer > 0 || b.miniZipTimer > 0) {
        continue;
      }

      const minTorsoDist = PLAYER_BODY_RADIUS * (a.widthScale + b.widthScale) * 1.06;

      // 1. Torso-to-Torso smooth capsule collision
      const dx = b.x - a.x;
      const dy = (b.y - a.y) * 0.82;
      const dist = Math.hypot(dx, dy);

      if (dist > 0.0001 && dist < minTorsoDist) {
        const nx = dx / dist;
        const ny = dy / dist;
        const overlap = (minTorsoDist - dist) * 0.56;
        if (a.dunkPhase === 'none' && a.anchorTimer <= 0) {
          a.x -= nx * overlap;
          a.y = Math.max(PLAYER_BASE_Y * a.heightScale, a.y - ny * overlap * 0.34);
        }
        if (b.dunkPhase === 'none' && b.anchorTimer <= 0) {
          b.x += nx * overlap;
          b.y = Math.max(PLAYER_BASE_Y * b.heightScale, b.y + ny * overlap * 0.34);
        }

        // Harden Repel Shield launches touching defenders backward!
        if (a.repelShieldTimer > 0 && b.anchorTimer <= 0) {
          b.vx += nx * 7.8;
          b.vy = Math.max(b.vy, 2.8);
          b.angVel -= nx * 7.5;
        }
        if (b.repelShieldTimer > 0 && a.anchorTimer <= 0) {
          a.vx -= nx * 7.8;
          a.vy = Math.max(a.vy, 2.8);
          a.angVel += nx * 7.5;
        }

        const rvx = b.vx - a.vx;
        const rvy = b.vy - a.vy;
        const vn = rvx * nx + rvy * ny;
        if (vn < 0) {
          const impactSpeed = -vn;
          const restitution = impactSpeed > 3.2 ? 0.42 : 0.14;
          const impulse = impactSpeed * (0.52 + restitution * 0.32);
          const bRammingIntoA = -(b.vx * nx + b.vy * ny);
          const aRammingIntoB = a.vx * nx + a.vy * ny;

          if (a.dunkPhase === 'none' && a.anchorTimer <= 0) {
            const bulkResistA = clamp(b.widthScale / Math.max(0.7, a.widthScale), 0.72, 1.38);
            a.vx -= nx * impulse * bulkResistA;
            a.vy -= ny * impulse * 0.42;
            a.angVel += nx * clamp(impulse * 0.42 * bulkResistA, -3.5, 3.5);
          }
          if (b.dunkPhase === 'none' && b.anchorTimer <= 0) {
            const bulkResistB = clamp(a.widthScale / Math.max(0.7, b.widthScale), 0.72, 1.38);
            b.vx += nx * impulse * bulkResistB;
            b.vy += ny * impulse * 0.42;
            b.angVel -= nx * clamp(impulse * 0.42 * bulkResistB, -3.5, 3.5);
          }

          // Strict physics threshold: crazy high relative collision speed (>= 7.6 m/s) AND
          // defender visibly charging/knocking into the shooter (>= 5.2 m/s toward them)!
          const isShootingA =
            a.isTwoHandShooting ||
            (a.hasBall && a.isHoldingAction && a.chargeTime >= MIN_SHOT_HOLD_TIME) ||
            a.layupTimer > 0 ||
            (world.ball.lastShooterId === a.id &&
              !world.ball.holderId &&
              world.ball.shotBlockableTimer > 0.25);
          if (impactSpeed >= 7.6 && bRammingIntoA >= 5.2 && impulse >= 4.8 && isShootingA) {
            a.rammedTimer = 0.65;
            a.hitFlash = 0.14;
            if (world.ball.lastShooterId === a.id && !world.ball.holderId) {
              world.ball.shotWasFouled = true;
            }
          }

          const isShootingB =
            b.isTwoHandShooting ||
            (b.hasBall && b.isHoldingAction && b.chargeTime >= MIN_SHOT_HOLD_TIME) ||
            b.layupTimer > 0 ||
            (world.ball.lastShooterId === b.id &&
              !world.ball.holderId &&
              world.ball.shotBlockableTimer > 0.25);
          if (impactSpeed >= 7.6 && aRammingIntoB >= 5.2 && impulse >= 4.8 && isShootingB) {
            b.rammedTimer = 0.65;
            b.hitFlash = 0.14;
            if (world.ball.lastShooterId === b.id && !world.ball.holderId) {
              world.ball.shotWasFouled = true;
            }
          }
        }
      }

      // 2. Head-to-Head gentle separation so jumping players never clip heads
      const headA = getPlayerHeadPosition(a);
      const headB = getPlayerHeadPosition(b);
      const hdx = headB.x - headA.x;
      const hdy = headB.y - headA.y;
      const hDist = Math.hypot(hdx, hdy);
      if (hDist > 0.0001 && hDist < minHeadDist) {
        const hnx = hdx / hDist;
        const hOverlap = (minHeadDist - hDist) * 0.38;
        if (a.dunkPhase === 'none') {
          a.x -= hnx * hOverlap;
          a.headAngVel -= hnx * 2.2;
        }
        if (b.dunkPhase === 'none') {
          b.x += hnx * hOverlap;
          b.headAngVel += hnx * 2.2;
        }
      }
    }
  }
}

function resolveBallCourtCollisions(world: PhysicsWorld): void {
  const b = world.ball;
  if (b.y - b.radius < 0) {
    b.y = b.radius;
    b.isDunkShot = false;
    b.isGreenShot = false;
    b.shotBlockableTimer = 0;
    b.shotWasFouled = false;
    b.clearedRimTop = false;
    b.enteredFromUnder = false;
    const impactSpeed = -b.vy;
    if (impactSpeed > 0.85) {
      b.vy = impactSpeed * b.restitution;
      const surfaceVel = b.vx + b.angVel * b.radius;
      const frictionImpulse = surfaceVel * (1 - world.arena.floorFriction * 0.88);
      b.vx -= frictionImpulse * 0.45;
      b.angVel = -b.vx / Math.max(0.15, b.radius);

      world.events.push({
        type: 'bounce',
        x: b.x,
        y: 0.02,
        intensity: clamp(impactSpeed / 12, 0.15, 1),
      });
    } else {
      b.vy = 0;
      b.vx *= world.arena.floorFriction;
      b.angVel = -b.vx / Math.max(0.15, b.radius);
    }
  }

  if (b.y + b.radius > world.ceilingY) {
    b.y = world.ceilingY - b.radius;
    b.vy = -Math.abs(b.vy) * 0.65;
    if (b.chaosCurve || b.pinballFlick) {
      const targetHoop = b.lastTouchTeam === 'red' ? world.hoops[0] : world.hoops[1];
      b.vx = clamp((targetHoop.rimX - b.x) * 1.45, -11, 11);
    }
  }

  if (b.x - b.radius < -world.courtHalfWidth) {
    b.x = -world.courtHalfWidth + b.radius;
    b.vx = Math.abs(b.vx) * 0.72;
    if (b.chaosCurve || b.pinballFlick) {
      const targetHoop = b.lastTouchTeam === 'red' ? world.hoops[0] : world.hoops[1];
      b.vx = Math.max(4.5, (targetHoop.rimX - b.x) * 1.15);
      b.vy = Math.max(b.vy, 5.2);
    }
    world.events.push({ type: 'bounce', x: -world.courtHalfWidth, y: b.y, intensity: 0.45 });
  } else if (b.x + b.radius > world.courtHalfWidth) {
    b.x = world.courtHalfWidth - b.radius;
    b.vx = -Math.abs(b.vx) * 0.72;
    if (b.chaosCurve || b.pinballFlick) {
      const targetHoop = b.lastTouchTeam === 'red' ? world.hoops[0] : world.hoops[1];
      b.vx = Math.min(-4.5, (targetHoop.rimX - b.x) * 1.15);
      b.vy = Math.max(b.vy, 5.2);
    }
    world.events.push({ type: 'bounce', x: world.courtHalfWidth, y: b.y, intensity: 0.45 });
  }
}

/**
 * Triggers Out-of-Bounds turnover when a ball is thrown WAY over the backboard!
 */
function handleOutOfBounds(world: PhysicsWorld, hoop: HoopState): void {
  const b = world.ball;
  const offendingTeam = b.lastTouchTeam ?? (hoop.team === 'red' ? 'blue' : 'red');
  const nextTeam: TeamId =
    world.mode === 'my_court' ? 'blue' : offendingTeam === 'blue' ? 'red' : 'blue';

  world.events.push({
    type: 'out_of_bounds',
    x: b.x,
    y: b.y,
    intensity: 0.9,
    team: nextTeam,
  });

  // Reset positions cleanly and start a 3-2-1 inbound countdown before dropping the ball live!
  const spawnX = COURT_SIZES[world.courtSize].spawnOffset;
  const receiver = world.players.find((p) => p.team === nextTeam) ?? world.players[0];
  for (const p of world.players) {
    p.x = world.mode === 'my_court' ? -1.4 : p.team === 'blue' ? -spawnX * 0.7 : spawnX * 0.7;
    p.y = PLAYER_BASE_Y * p.heightScale;
    p.vx = 0;
    p.vy = 0;
    p.angle = 0;
    p.angVel = 0;
    p.grounded = true;
    p.hasBall = false;
    p.dunkPhase = 'none';
    p.chargeTime = 0;
    p.grabCooldown = 0;
    p.stealImmunityTimer = 0.55;
  }

  b.holderId = null;
  b.x = receiver ? receiver.x + receiver.facing * 0.62 : 0;
  b.y = 3.55;
  b.vx = 0;
  b.vy = 0;
  b.angVel = 0;
  b.isDunkShot = false;
  b.isGreenShot = false;
  b.isGuaranteedGreen = false;
  b.shotWasFouled = false;
  b.clearedRimTop = false;
  b.enteredFromUnder = false;
  world.inboundCountdownTimer = OOB_INBOUND_COUNTDOWN;
  world.inboundTeam = nextTeam;
  world.contestFeedback = null;
}

/**
 * Clean Backboard & Rim Collisions:
 * - Removes the glitch where shots snagged/launched off the top of the backboard!
 * - Slightly over the backboard (<= 0.78m above top) -> clean bounce off top edge back into play.
 * - Thrown WAY over the backboard (> 0.78m above top and past backboard X) -> OUT OF BOUNDS!
 */
function resolveBallHoopCollisions(world: PhysicsWorld, allowOutOfBounds = false): boolean {
  const b = world.ball;

  for (const hoop of world.hoops) {
    const boardHalfThick = 0.08;
    const courtFrontX = hoop.backboardX - hoop.side * (boardHalfThick + b.radius);

    // 1. WAY OVER THE BACKBOARD -> OUT OF BOUNDS!
    if (
      allowOutOfBounds &&
      hoop.side * b.x > hoop.side * hoop.backboardX + 0.16 &&
      b.y > hoop.backboardTopY + 0.78
    ) {
      handleOutOfBounds(world, hoop);
      return true;
    }

    // 2. SLIGHTLY OVER THE BACKBOARD (between top and top + 0.78m) -> clean bounce back onto court!
    if (
      b.y > hoop.backboardTopY &&
      b.y <= hoop.backboardTopY + 0.78 &&
      hoop.side * (b.x - courtFrontX) > 0
    ) {
      b.x = courtFrontX;
      b.vx = -hoop.side * Math.max(1.8, Math.abs(b.vx) * 0.56);
      b.vy = Math.max(0.8, b.vy * 0.45);
      b.touchedBackboard = true;
      world.events.push({
        type: 'backboard_hit',
        x: hoop.backboardX,
        y: hoop.backboardTopY,
        intensity: 0.4,
      });
    }

    // 3. CLEAN FRONT BACKBOARD GLASS FACE (zero top-edge launch glitch!)
    if (
      b.y <= hoop.backboardTopY &&
      b.y >= hoop.backboardBottomY - b.radius * 0.45 &&
      hoop.side * (b.x - courtFrontX) > 0
    ) {
      b.x = courtFrontX;
      const speed = Math.abs(b.vx);
      b.vx = -hoop.side * Math.max(1.25, speed * 0.66);
      b.vy *= 0.94;
      b.angVel *= -0.5;
      b.touchedBackboard = true;
      b.rimBounceTimer = 1.35;
      if (b.glassMagnet || b.englishMagnet || b.isBankLayup) {
        // Authentic backboard bank kiss right into the hoop!
        b.vx = (hoop.rimX - b.x) * (b.isBankLayup ? 3.2 : 3.8);
        b.vy = Math.min(b.vy, b.isBankLayup ? -0.95 : -1.2);
      }
      if (speed > 0.9) {
        world.events.push({
          type: 'backboard_hit',
          x: hoop.backboardX,
          y: b.y,
          intensity: clamp(speed / 11, 0.2, 1),
        });
      }
    }

    // 4. Keep ball from ever slipping behind the stanchion below the backboard
    if (b.y < hoop.backboardBottomY - b.radius * 0.45 && hoop.side * (b.x - courtFrontX) > 0.05) {
      b.x = courtFrontX;
      b.vx = -hoop.side * Math.max(1.6, Math.abs(b.vx) * 0.62);
    }

    // 5. Front & Back Rim Steel Collisions
    const rimPoints: Array<[number, number]> = [
      [hoop.frontRimX, hoop.rimY],
      [hoop.backRimX, hoop.rimY],
    ];
    for (const [rx, ry] of rimPoints) {
      const dx = b.x - rx;
      const dy = b.y - ry;
      const dist = Math.hypot(dx, dy);
      const minDist = b.radius + RIM_TUBE_RADIUS;
      if (dist > 0.0001 && dist < minDist) {
        const nx = dx / dist;
        const ny = dy / dist;
        b.x = rx + nx * minDist;
        b.y = ry + ny * minDist;

        const vn = b.vx * nx + b.vy * ny;
        if (vn < 0) {
          const rimBounce = Math.min(0.74, b.restitution * 0.88);
          const j = -(1 + rimBounce) * vn;
          b.vx += nx * j;
          b.vy += ny * j;
          if (b.englishMagnet) {
            b.vx = (hoop.rimX - b.x) * 4.2;
            b.vy = Math.min(b.vy, -1.8);
          }
          const tx = -ny;
          const ty = nx;
          const vt = b.vx * tx + b.vy * ty;
          b.angVel = clamp(-vt / Math.max(0.15, b.radius), -18, 18);
          b.touchedRim = true;
          b.rimBounceTimer = 1.35;
          if (b.vy > 0.5) {
            b.isDunkShot = false;
          }

          const hitStrength = Math.abs(vn);
          if (hitStrength > 0.8) {
            hoop.flexVel +=
              -hoop.side * clamp(hitStrength * 0.75, 0.5, 7.5) * world.modifier.ballMassScale;
            world.events.push({
              type: 'rim_hit',
              x: rx,
              y: ry,
              intensity: clamp(hitStrength / 10, 0.2, 1),
            });
          }
        }
      }
    }
  }
  return false;
}

function resolveBallPlayerInteractions(world: PhysicsWorld, allowGrab: boolean): void {
  const b = world.ball;
  const headRadius = PLAYER_BASE_HEAD_RADIUS * world.modifier.headScale;

  for (const p of world.players) {
    if (b.lastShooterId === p.id && b.shooterIgnoreTimer > 0) {
      continue;
    }

    const hand = getPlayerHandPosition(p, world.modifier.armLengthScale);

    // 1. CATCHABLE GREEN SHOTS & SHOT BLOCKING CHECK!
    // Defenders can snatch/catch green shots right out of the air OR swat normal shots (unless unblockableShot)!
    const stretchActive = p.armStretchTimer > 0;
    if (
      allowGrab &&
      !b.holderId &&
      !b.unblockableShot &&
      b.lastShooterId !== null &&
      b.lastShooterId !== p.id &&
      p.stunTimer <= 0 &&
      (!p.grounded || p.isHoldingAction || stretchActive)
    ) {
      const pStatsBlk = getCharacterById(p.characterId).stats;
      const blockStatMult = clamp(1 + pStatsBlk.block * 0.014, 0.65, 1.38);
      const blockDist = Math.hypot(b.x - hand.x, b.y - hand.y);
      const blockRadius =
        b.radius +
        (0.54 * blockStatMult + (stretchActive ? 0.34 : 0)) *
          Math.sqrt(world.modifier.armLengthScale);

      // Clean mid-air CATCH of a green shot (or descending shot) right into the defender's hands!
      // Acrobatic Jelly layups tuck the ball around the defender right at release before becoming blockable.
      const jellyGrace = b.isJellyLay && b.shooterIgnoreTimer > 0.14;
      if (!jellyGrace && (b.isGreenShot || b.isBankLayup) && p.grabCooldown <= 0 && blockDist < blockRadius + 0.14) {
        b.holderId = p.id;
        p.hasBall = true;
        p.stealImmunityTimer = 0.65;
        p.lastBlockOrStealTimer = 2.0;
        p.lastReboundTimer = 2.0;
        p.chargeTime = 0;
        p.hitFlash = 0.16;
        b.lastTouchTeam = p.team;
        b.isDunkShot = false;
        b.isGreenShot = false;
        b.isGuaranteedGreen = false;
        b.isLayupShot = false;
        b.isBankLayup = false;
        b.isJellyLay = false;
        b.shotWasFouled = false;
        b.shotBlockableTimer = 0;
        b.hitFlash = 0.2;
        if (p.team === 'blue') {
          world.matchStats.blocks += 1;
        }
        world.hitstopTimer = 0.055;
        world.cameraTrauma = Math.min(1, world.cameraTrauma + 0.55);
        world.events.push({
          type: 'block',
          x: b.x,
          y: b.y,
          intensity: 1.0,
          team: p.team,
        });
        return;
      }

      if (!jellyGrace && b.shotBlockableTimer > 0 && b.vy > -3.8 && blockDist < blockRadius) {
        b.vx = p.facing * 7.2 + p.vx * 0.35;
        b.vy = 3.9;
        b.angVel = p.facing * 18;
        b.isDunkShot = false;
        b.isGreenShot = false;
        b.isGuaranteedGreen = false;
        b.isLayupShot = false;
        b.isBankLayup = false;
        b.isJellyLay = false;
        b.shotWasFouled = false;
        b.shotBlockableTimer = 0;
        b.lastTouchTeam = p.team;
        b.hitFlash = 0.24;
        p.hitFlash = 0.14;
        p.grabCooldown = 0.28;
        p.lastBlockOrStealTimer = 2.0;

        if (p.team === 'blue') {
          world.matchStats.blocks += 1;
        }

        world.hitstopTimer = 0.06;
        world.cameraTrauma = Math.min(1, world.cameraTrauma + 0.65);
        world.events.push({
          type: 'block',
          x: b.x,
          y: b.y,
          intensity: 1.0,
          team: p.team,
        });
        return;
      }
    }

    // 2. ENHANCED PICKUP REACH (also catches green shots if they hit the defender's hands/chest!)
    if (allowGrab && p.grabCooldown <= 0 && !b.holderId && !b.unblockableShot) {
      const reachScale = Math.sqrt(world.modifier.armLengthScale);
      const handDist = Math.hypot(b.x - hand.x, b.y - hand.y);
      const chestDist = Math.hypot(b.x - (p.x + p.facing * 0.38), b.y - (p.y + 0.05));
      const scoopDist = Math.hypot(
        b.x - (p.x + p.facing * 0.42),
        b.y - Math.max(0.42, p.y - 0.62),
      );
      const catchRadius = b.radius + 0.48 * reachScale;
      if (handDist < catchRadius || chestDist < b.radius + 0.44 || scoopDist < b.radius + 0.5) {
        b.holderId = p.id;
        p.hasBall = true;
        p.stealImmunityTimer = 0.36;
        p.lastReboundTimer = 2.2;
        b.lastTouchTeam = p.team;
        b.isDunkShot = false;
        b.isGreenShot = false;
        b.isGuaranteedGreen = false;
        b.shotWasFouled = false;
        b.shotBlockableTimer = 0;
        b.touchedRim = false;
        b.touchedBackboard = false;
        b.enteredFromUnder = false;
        p.chargeTime = 0;
        return;
      }
    }

    // 3. Head bounce collision
    const head = getPlayerHeadPosition(p);
    const hdx = b.x - head.x;
    const hdy = b.y - head.y;
    const hDist = Math.hypot(hdx, hdy);
    const hMin = b.radius + headRadius;
    if (hDist > 0.0001 && hDist < hMin) {
      const nx = hdx / hDist;
      const ny = hdy / hDist;
      b.x = head.x + nx * hMin;
      b.y = head.y + ny * hMin;
      const rvx = b.vx - p.vx;
      const rvy = b.vy - p.vy;
      const vn = rvx * nx + rvy * ny;
      if (vn < 0) {
        const j = -(1 + 0.78) * vn;
        b.vx += nx * j;
        b.vy += ny * j;
        p.headAngVel = clamp(p.headAngVel + nx * 4.2, -6.5, 6.5);
        p.angVel -= nx * 1.4;
        b.lastTouchTeam = p.team;
        world.events.push({ type: 'bounce', x: b.x, y: b.y, intensity: 0.45 });
      }
    }

    // 4. Torso bounce collision
    const tdx = b.x - p.x;
    const tdy = b.y - p.y;
    const tDist = Math.hypot(tdx, tdy);
    const tMin = b.radius + PLAYER_BODY_RADIUS;
    if (tDist > 0.0001 && tDist < tMin) {
      const nx = tdx / tDist;
      const ny = tdy / tDist;
      b.x = p.x + nx * tMin;
      b.y = p.y + ny * tMin;
      const rvx = b.vx - p.vx;
      const rvy = b.vy - p.vy;
      const vn = rvx * nx + rvy * ny;
      if (vn < 0) {
        const j = -(1 + 0.65) * vn;
        b.vx += nx * j;
        b.vy += ny * j;
        b.lastTouchTeam = p.team;
      }
    }
  }
}

function updateHoopAndNet(
  world: PhysicsWorld,
  hoop: HoopState,
  dt: number,
  g: number,
): void {
  const rimStiff = 120;
  const rimDamp = 9.5;
  hoop.flexVel += (-hoop.flexAngle * rimStiff - hoop.flexVel * rimDamp) * dt;
  hoop.flexAngle += hoop.flexVel * dt;
  hoop.flexAngle = clamp(hoop.flexAngle, -0.42, 0.42);
  hoop.rimY = hoop.baseRimY + Math.sin(hoop.flexAngle) * 0.16;

  const nodes = hoop.netNodes;
  const ball = world.ball;
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    if (n.pinned) {
      const sideSign = i % 2 === 0 ? -1 : 1;
      n.x = hoop.rimX + sideSign * hoop.rimRadius;
      n.y = hoop.rimY;
      n.oldX = n.x;
      n.oldY = n.y;
      continue;
    }
    const vx = (n.x - n.oldX) * 0.96;
    const vy = (n.y - n.oldY) * 0.96;
    n.oldX = n.x;
    n.oldY = n.y;
    n.x += vx;
    n.y += vy - g * 0.45 * dt * dt;

    const dx = n.x - ball.x;
    const dy = n.y - ball.y;
    const dist = Math.hypot(dx, dy);
    const netPushDist = ball.radius + 0.12;
    if (dist > 0.001 && dist < netPushDist) {
      const push = (netPushDist - dist) * 0.65;
      n.x += (dx / dist) * push + ball.vx * dt * 0.25;
      n.y += (dy / dist) * push + ball.vy * dt * 0.25;
      ball.vx *= 0.985;
      ball.vy *= 0.985;
    }
  }

  const segH = 0.34;
  for (let iter = 0; iter < 3; iter++) {
    satisfyNetConstraint(nodes[0], nodes[2], segH);
    satisfyNetConstraint(nodes[2], nodes[4], segH);
    satisfyNetConstraint(nodes[1], nodes[3], segH);
    satisfyNetConstraint(nodes[3], nodes[5], segH);
    satisfyNetConstraint(nodes[2], nodes[3], hoop.rimRadius * 1.56);
    satisfyNetConstraint(nodes[4], nodes[5], hoop.rimRadius * 1.18);
  }
}

function satisfyNetConstraint(
  a: HoopState['netNodes'][number],
  b: HoopState['netNodes'][number],
  restLen: number,
): void {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy) || 0.0001;
  const diff = (dist - restLen) / dist;
  if (!a.pinned && !b.pinned) {
    a.x += dx * diff * 0.5;
    a.y += dy * diff * 0.5;
    b.x -= dx * diff * 0.5;
    b.y -= dy * diff * 0.5;
  } else if (a.pinned && !b.pinned) {
    b.x -= dx * diff;
    b.y -= dy * diff;
  } else if (!a.pinned && b.pinned) {
    a.x += dx * diff;
    a.y += dy * diff;
  }
}

function checkBasketScoring(world: PhysicsWorld): void {
  const b = world.ball;
  if (b.vy >= -0.3 || !b.clearedRimTop || b.enteredFromUnder) return;

  for (const hoop of world.hoops) {
    const crossedPlane = b.prevY >= hoop.rimY - 0.06 && b.y < hoop.rimY - 0.06;
    const effectiveOpening = b.isHeatCheckBall ? hoop.rimRadius * 1.24 : hoop.rimRadius * 0.92;
    const withinOpening = Math.abs(b.x - hoop.rimX) < effectiveOpening;

    if (crossedPlane && withinOpening) {
      const scoringTeam: TeamId =
        world.mode === 'my_court' ? 'blue' : hoop.team === 'red' ? 'blue' : 'red';
      const isSwish = !b.touchedRim && !b.touchedBackboard;
      const shooter = world.players.find((p) => p.id === b.lastShooterId);

      const isDunk = b.isDunkShot && shooter?.team === scoringTeam;
      const isJelly = b.isJellyLay && shooter?.team === scoringTeam;
      const isAndOne =
        world.mode !== 'my_court' && b.shotWasFouled && shooter?.team === scoringTeam;
      const isGreen = b.isGreenShot;

      const points = isDunk ? world.modifier.dunkPoints : 1;

      if (scoringTeam === 'blue') {
        world.blueScore += points;
        world.matchStats.points += points;
        world.matchStats.shotsMade += 1;
        if (isDunk) world.matchStats.dunks += 1;
        if (isSwish) world.matchStats.swishes += 1;
      } else {
        world.redScore += points;
      }

      if (isDunk) world.matchDunks += 1;
      if (isSwish) world.matchSwishes += 1;

      b.isDunkShot = false;
      b.isGreenShot = false;
      b.isGuaranteedGreen = false;
      b.isLayupShot = false;
      b.isJellyLay = false;
      b.shotWasFouled = false;

      for (const n of hoop.netNodes) {
        if (!n.pinned) {
          n.oldY += 0.12;
        }
      }

      const teamLabel = scoringTeam === 'blue' ? 'HOME' : world.mode === '2p' ? 'AWAY' : 'CPU';
      const title = world.posterizer?.active
        ? `POSTERIZED! +${points}`
        : isAndOne
          ? `AND-1! FREE THROW!`
          : isDunk
            ? `SLAM DUNK! +${points}`
            : isJelly
              ? `JELLY LAY! +${points}`
              : isGreen && isSwish
                ? `GREEN SWISH! +${points}`
                : isSwish
                  ? `PURE SWISH! +${points}`
                  : `${teamLabel} SCORES! +${points}`;

      world.banner = {
        title,
        subtitle:
          world.mode === 'my_court'
            ? `PRACTICE BUCKETS: ${world.blueScore}`
            : isAndOne
              ? 'MAKE THE FREE THROW FOR +1 BONUS'
              : `HOME ${world.blueScore} - ${world.redScore} ${world.mode === '2p' ? 'AWAY' : 'CPU'}`,
        team: scoringTeam,
        timer: 1.55,
      };

      if (isAndOne) {
        world.comicCallout = {
          text: 'AND-1!',
          subtext: 'SHOOT THE FREE THROW!',
          variant: 'and1',
          timer: 1.35,
          maxTimer: 1.35,
        };
      }

      world.cameraTrauma = Math.min(1, world.cameraTrauma + (isDunk || isAndOne ? 0.78 : 0.36));

      world.events.push({
        type: isAndOne ? 'and_one' : isSwish ? 'swish' : 'score',
        x: hoop.rimX,
        y: hoop.rimY - 0.3,
        intensity: isDunk || isAndOne ? 1.0 : 0.85,
        team: scoringTeam,
        points,
        isDunk,
        isSwish,
        isAndOne,
        isGreen,
      });

      // Hoop-Destroying Finishing Effects + Zoomed Score Camera!
      if (world.finishingEffectsEnabled) {
        const fxDuration = world.mode === 'my_court' ? 1.35 : 1.72;
        hoop.destroyed = true;
        hoop.destroyType = world.activeFinishingId;
        world.finishingCamera = {
          active: true,
          hoopSide: hoop.side,
          rimX: hoop.rimX,
          rimY: hoop.rimY,
          finishingId: world.activeFinishingId,
          timer: fxDuration,
          duration: fxDuration,
          scoringTeam,
        };
        world.events.push({
          type: 'finishing_fx',
          x: hoop.rimX,
          y: hoop.rimY,
          intensity: 1.0,
          team: scoringTeam,
          finishingId: world.activeFinishingId,
        });
      }

      // After scoring, turn the opposing player ragdolly so they tumble/flop!
      if (world.mode !== 'my_court') {
        const opp = world.players.find((pl) => pl.team !== scoringTeam);
        if (opp && opp.ragdollMode !== 'vortex' && opp.ragdollMode !== 'poster') {
          const knockDir = scoringTeam === 'blue' ? 1 : -1;
          opp.ragdollMode = 'scored_on';
          opp.ragdollTimer = 1.65;
          opp.vx = knockDir * 4.3;
          opp.vy = 4.6;
          opp.ragdollSpin = knockDir * 11.2;
          opp.ragdollLimbFlail = 1.0;
          opp.grounded = false;
        }
      }

      if (world.mode === 'my_court') {
        b.clearedRimTop = false;
        return;
      }

      const winner = checkMatchWinner(world.blueScore, world.redScore, world.targetScore);
      if (winner) {
        world.winner = winner;
        world.roundResetTimer = 0;
        world.matchEndSloMoTimer = MATCH_END_SLOMO_DURATION;
        world.matchEndReady = false;
        world.banner = {
          title: winner === 'blue' ? 'GAME WINNER' : 'FINAL BUZZER',
          subtitle: `FINAL SCORE ${world.blueScore} - ${world.redScore}`,
          team: winner,
          timer: 1.8,
        };
        const breakdown = calculateMatchCoinBreakdown(
          world.difficulty,
          winner === 'blue',
          world.matchStats,
        );
        world.coinBreakdown = breakdown;
        world.coinsEarnedThisMatch = breakdown.total;
      } else if (isAndOne && shooter) {
        // Trigger true rewind AND-1 replay using captured pre-foul frames!
        const rewindFrames = world.replayBuffer.slice(-175);
        world.andOneReplay = {
          active: true,
          shooterTeam: scoringTeam,
          shooterId: shooter.id,
          focusX: shooter.x,
          focusY: Math.max(1.35, shooter.y + 0.25),
          elapsed: 0,
          duration: AND_ONE_REPLAY_DURATION,
          frames: rewindFrames,
          playbackCursor: 0,
        };
        shooter.ragdollMode = 'flop';
        shooter.ragdollTimer = AND_ONE_REPLAY_DURATION;
        shooter.vx = -shooter.facing * 2.6;
        shooter.vy = 2.4;
      } else {
        world.roundResetTimer = world.finishingEffectsEnabled ? 1.8 : 1.55;
      }
      return;
    }
  }
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}
