export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type GameMode = '1p' | '2p' | 'my_court' | 'story' | 'dungeon';

export type CameraMode = 'broadcast' | 'follow';

export type DifficultyId = 'easy' | 'normal' | 'hard' | 'extreme';

export type CourtSizeId = 'short' | 'medium' | 'long';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export type CharacterPosition = 'PG' | 'SG' | 'SF' | 'PF' | 'C';

export type TeamId = 'blue' | 'red';

export type PlayerRole = 'striker';

export type ArenaId = 'gym' | 'rooftop' | 'ice' | 'beach' | 'lunar' | 'dungeon';

export type TargetScoreOption = 3 | 5 | 10 | 15;

export type ModifierId =
  | 'standard'
  | 'tall_rim'
  | 'short_rim'
  | 'medium_rim'
  | 'giant_ball'
  | 'steel_ball'
  | 'beach_ball'
  | 'long_arms'
  | 'big_heads'
  | 'wind_gust'
  | 'moon_boots'
  | 'magnet_rim'
  | 'tiny_ball'
  | 'double_rim';

export type CosmeticRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'mythic';

export type LotteryPoolType = 'character' | 'gear_fx';

export interface LotteryPullResult {
  itemId: CosmeticId;
  category: CosmeticCategory;
  name: string;
  rarity: CosmeticRarity;
  isDuplicate: boolean;
  refundCoins: number;
  swatchPrimary: string;
  swatchSecondary: string;
  swatchAccent?: string;
}

export type CosmeticCategory =
  | 'character'
  | 'finishing'
  | 'effect'
  | 'trail'
  | 'dunk'
  | 'headgear'
  | 'ball'
  | 'sneaker';

export interface CharacterStats {
  spd: number; // Speed / Horizontal Jump (-25 to +20%)
  steal: number; // Internal Steal Rating (-25 to +25%)
  block: number; // Internal Block Rating (-25 to +25%)
  cnt: number; // Internal Contest Strength (-25 to +25%)
  sht: number; // Shooting Accuracy (-40 to +20%)
  arc: number; // Shooting Grip / Arc Intensity & Control (-25 to +25)
  lay: number; // Layup Accuracy (-20 to +25%)
  dnk: number; // Dunk Accuracy (-20 to +30%)
  grn: number; // Perfect Shot Meter / Green Window (-20 to +10%)
  pwr: number; // Shot/Throw Power (-20 to +20%)
  vrt: number; // Vertical Jump Height (-20 to +20%)
  ft: number; // Free Throw Accuracy (-50 to +50%)
}

export type CharacterId =
  | 'char_custom'
  // Modern Stars (23)
  | 'char_wemby'
  | 'char_luka'
  | 'char_shai'
  | 'char_giannis'
  | 'char_jokic'
  | 'char_curry'
  | 'char_lebron'
  | 'char_kd'
  | 'char_tatum'
  | 'char_ant'
  | 'char_flagg'
  | 'char_brunson'
  | 'char_cade'
  | 'char_kat'
  | 'char_booker'
  | 'char_ad'
  | 'char_embiid'
  | 'char_jb'
  | 'char_kyrie'
  | 'char_trae'
  | 'char_lamelo'
  | 'char_kawhi'
  | 'char_harden'
  // All-Time Legends (21)
  | 'char_mj'
  | 'char_kobe'
  | 'char_shaq'
  | 'char_kareem'
  | 'char_magic'
  | 'char_bird'
  | 'char_duncan'
  | 'char_wilt'
  | 'char_russell'
  | 'char_hakeem'
  | 'char_ai'
  | 'char_dirk'
  | 'char_wade'
  | 'char_westbrook'
  | 'char_rodman'
  | 'char_pippen'
  | 'char_drj'
  | 'char_nash'
  | 'char_cp3'
  | 'char_kg'
  | 'char_muggsy'
  // Role Players (16: 10 Common + 6 Uncommon)
  | 'char_caruso'
  | 'char_mcconnell'
  | 'char_reaves'
  | 'char_grayson'
  | 'char_dfs'
  | 'char_hart'
  | 'char_portis'
  | 'char_grantw'
  | 'char_looney'
  | 'char_adams'
  | 'char_dwhite'
  | 'char_jrsmith'
  | 'char_mikal'
  | 'char_agordon'
  | 'char_naz'
  | 'char_blopez';

export type FinishingEffectId =
  | 'fin_rim_inferno'
  | 'fin_lightning_strike'
  | 'fin_black_hole'
  | 'fin_ice_shatter'
  | 'fin_confetti_cannon'
  | 'fin_meteor_boom';

export type HeadgearCosmeticId =
  | 'headband'
  | 'afro'
  | 'goggles'
  | 'cap'
  | 'crown';

export type BallCosmeticId =
  | 'classic_90s'
  | 'aba_tricolor'
  | 'blacktop_gold'
  | 'fireball'
  | 'pixel_diamond';

export type SneakerCosmeticId =
  | 'retro_white'
  | 'bred_1s'
  | 'neon_volt'
  | 'gold_shimmer';

export type DunkAnimId =
  | 'basic_slam'
  | 'tomahawk'
  | 'windmill'
  | 'behind_back'
  | 'spin_360';

export type EffectCosmeticId =
  | 'fx_classic'
  | 'fx_electric'
  | 'fx_inferno'
  | 'fx_cosmic'
  | 'fx_gold_crown';

export type TrailCosmeticId =
  | 'trail_emerald'
  | 'trail_flame'
  | 'trail_lightning'
  | 'trail_rainbow'
  | 'trail_stardust';

export type CosmeticId =
  | CharacterId
  | FinishingEffectId
  | HeadgearCosmeticId
  | BallCosmeticId
  | SneakerCosmeticId
  | DunkAnimId
  | EffectCosmeticId
  | TrailCosmeticId;

export interface CosmeticItem {
  id: CosmeticId;
  category: CosmeticCategory;
  name: string;
  desc: string;
  price: number;
  rarity: CosmeticRarity;
  featured?: boolean;
  badgeText?: string;
  swatchPrimary: string;
  swatchSecondary: string;
  swatchAccent?: string;
}

export interface PlayerCosmetics {
  character: CharacterId;
  finishing: FinishingEffectId;
  headgear: HeadgearCosmeticId;
  ball: BallCosmeticId;
  sneaker: SneakerCosmeticId;
  dunk: DunkAnimId;
  effect: EffectCosmeticId;
  trail: TrailCosmeticId;
}

export interface ShopState {
  coins: number;
  ownedIds: CosmeticId[];
  equipped: PlayerCosmetics;
}

export interface CourtSizeConfig {
  id: CourtSizeId;
  label: string;
  shortDesc: string;
  halfWidth: number;
  spawnOffset: number;
}

export interface DifficultyConfig {
  id: DifficultyId;
  label: string;
  shortDesc: string;
  thinkMin: number;
  thinkMax: number;
  tipoffDelay: number;
  shotErrorX: number;
  shotErrorY: number;
  blockChance: number;
  stealChance: number;
  dunkAggression: number;
  canDunk: boolean;
  winCoins: number;
}

export type ContestLabel =
  | 'WIDE OPEN'
  | 'OPEN'
  | 'CONTESTED'
  | 'HEAVILY CONTESTED'
  | 'SMOTHERED';

export type ShotTimingGrade =
  | 'PERFECT'
  | 'SLIGHTLY EARLY'
  | 'SLIGHTLY LATE'
  | 'EARLY'
  | 'LATE';

export interface ContestFeedback {
  percent: number;
  label: ContestLabel;
  perspective: 'offense' | 'defense';
  defenderId: string;
  defenderX: number;
  defenderY: number;
  timer: number;
}

export interface ShotMeterState {
  active: boolean;
  shooterId: string;
  shooterX: number;
  shooterY: number;
  progress: number;
  sweetStart: number;
  sweetEnd: number;
  dribbleThreshold: number;
  readyToShoot: boolean;
  isDecaying: boolean;
  lastGrade: ShotTimingGrade | null;
  lastGradeTimer: number;
}

export interface FreeThrowState {
  active: boolean;
  shooterTeam: TeamId;
  shooterId: string;
  hoopSide: -1 | 1;
  ftLineX: number;
  stage: 'ready' | 'shooting' | 'resolved';
  meterPos: number;
  meterDir: 1 | -1;
  sweetStart: number;
  sweetEnd: number;
  timer: number;
  timeLeft: number;
  aiTriggerTimer: number;
  distractionMeter: number;
  distractCount: number;
  distractShake: number;
  aiDistractTimer: number;
  resultText: string | null;
  made: boolean | null;
}

export interface ReplayPlayerFrame {
  id: string;
  x: number;
  y: number;
  angle: number;
  facing: 1 | -1;
  headAngle: number;
  armAngle: number;
  offArmAngle: number;
  legPhase: number;
  legSpread: number;
  squashX: number;
  squashY: number;
  dunkSpinAngle: number;
  isTwoHandShooting: boolean;
  ragdollMode: 'none' | 'poster' | 'flop' | 'vortex' | 'scored_on';
  ragdollTimer: number;
  ragdollLimbFlail: number;
  heightScale: number;
  widthScale: number;
  isPostingUp: boolean;
}

export interface ReplayFrameSnapshot {
  players: ReplayPlayerFrame[];
  ballX: number;
  ballY: number;
  ballAngle: number;
  ballRadius: number;
  ballIsGreen: boolean;
  hoopFlex: [number, number];
}

export interface AndOneReplayState {
  active: boolean;
  shooterTeam: TeamId;
  shooterId: string;
  focusX: number;
  focusY: number;
  elapsed: number;
  duration: number;
  frames: ReplayFrameSnapshot[];
  playbackCursor: number;
}

export interface AbilityCameraCutscene {
  active: boolean;
  characterId: CharacterId;
  characterName: string;
  abilityName: string;
  accentHex: string;
  playerId: string;
  focusX: number;
  focusY: number;
  zoom: number;
  timer: number;
  duration: number;
  slomoScale: number;
}

export interface PosterizerCutscene {
  active: boolean;
  attackerId: string;
  victimId: string;
  dunkAnimId: DunkAnimId;
  effectId: EffectCosmeticId;
  rimX: number;
  rimY: number;
  elapsed: number;
  duration: number;
  phase: 'rise' | 'contact' | 'slam' | 'aftermath';
  attackerStartX: number;
  attackerStartY: number;
  victimStartX: number;
  victimStartY: number;
  flushed: boolean;
}

export interface FinishingCameraState {
  active: boolean;
  hoopSide: -1 | 1;
  rimX: number;
  rimY: number;
  finishingId: FinishingEffectId;
  timer: number;
  duration: number;
  scoringTeam: TeamId;
}

export interface ComicCallout {
  text: string;
  subtext?: string;
  variant: 'and1' | 'dunk' | 'posterizer' | 'jelly';
  timer: number;
  maxTimer: number;
}

export interface MatchStats {
  points: number;
  blocks: number;
  steals: number;
  dunks: number;
  shotsMade: number;
  shotsAttempted: number;
  swishes: number;
  andOnes: number;
}

export interface CoinBreakdown {
  pointsCoins: number;
  blocksCoins: number;
  stealsCoins: number;
  dunksCoins: number;
  accuracyCoins: number;
  andOneCoins: number;
  winCoins: number;
  total: number;
}

export interface ArenaConfig {
  id: ArenaId;
  name: string;
  subtitle: string;
  gravity: number;
  floorFriction: number;
  ballRestitution: number;
  skyTopHex: number;
  skyBottomHex: number;
  fogHex: number;
  fogNear: number;
  fogFar: number;
  floorBaseHex: number;
  floorAccentHex: number;
  keyLightHex: number;
  keyLightIntensity: number;
  hemiSkyHex: number;
  hemiGroundHex: number;
  hemiIntensity: number;
}

export interface RoundModifier {
  id: ModifierId;
  name: string;
  shortDesc: string;
  ballRadiusScale: number;
  ballMassScale: number;
  ballRestitutionDelta: number;
  ballAirDrag: number;
  ballStyle: 'classic' | 'steel' | 'beach' | 'gold';
  armLengthScale: number;
  headScale: number;
  hoopHeightOffset: number;
  dunkPoints: number;
  windForce?: number;
  jumpMult?: number;
  gravityMult?: number;
  rimMagnet?: number;
}

export interface CharacterAbilityCheck {
  ready: boolean;
  reason: string | null;
}

export interface RagdollPlayer {
  id: string;
  team: TeamId;
  role: PlayerRole;
  jerseyNumber: number;
  characterId: CharacterId;
  heightScale: number;
  widthScale: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  angVel: number;
  facing: 1 | -1;
  grounded: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  headAngle: number;
  headAngVel: number;
  armAngle: number;
  armAngVel: number;
  offArmAngle: number;
  offArmAngVel: number;
  followThroughTimer: number;
  isTwoHandShooting: boolean;
  lastLeanDir: -1 | 0 | 1;
  leanArcAccum: number; // Continuous 2-second arc lean accumulator (-2.0..+2.0)
  legSpread: number;
  legPhase: number;
  squashX: number;
  squashY: number;
  hitFlash: number;
  hasBall: boolean;
  grabCooldown: number;
  stealCooldown: number;
  stealImmunityTimer: number;
  rammedTimer: number;
  chargeTime: number;
  isHoldingAction: boolean;
  wasHoldingAction: boolean;
  // Ragdoll knockdown / flop / vortex / scored_on state
  ragdollTimer: number;
  ragdollMode: 'none' | 'poster' | 'flop' | 'vortex' | 'scored_on';
  ragdollSpin: number;
  ragdollLimbFlail: number;
  // Dunk playback
  dunkAnimTimer: number;
  dunkAnimMax: number;
  dunkAnimId: DunkAnimId;
  dunkSpinAngle: number;
  dunkPhase: 'none' | 'windup' | 'slam';
  dunkStartX: number;
  dunkStartY: number;
  dunkTargetX: number;
  dunkTargetY: number;
  // Layup / Jelly Lay animation state
  layupPhase: 'none' | 'floater' | 'underhand' | 'jelly';
  layupTimer: number;
  jellySwitchPhase: number;
  // Paint Post-Up state
  isPostingUp: boolean;
  postUpTimer: number;
  postMove: 'none' | 'fadeaway' | 'hook';
  // Character Signature Ability System (10s CD)
  abilityCooldown: number;
  abilityActiveTimer: number;
  stunTimer: number;
  flattenedTimer: number;
  armStretchTimer: number;
  armStretchScale: number;
  lowGravTimer: number;
  hoverTimer: number;
  anchorTimer: number;
  surgeTimer: number;
  heavyTimer: number;
  gripLockTimer: number;
  repelShieldTimer: number;
  miniZipTimer: number;
  heatCheckArmed: boolean;
  freightTrainTimer: number;
  posterBounceArmed: boolean;
  hypeShakeTimer: number;
  lastBlockOrStealTimer: number;
  lastDunkTimer: number;
  lastReboundTimer: number;
  // AI internal timers
  aiThinkTimer: number;
  aiTargetHold: number;
  aiLeanDir: number;
}

export interface BallState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  mass: number;
  angle: number;
  angVel: number;
  restitution: number;
  airDrag: number;
  holderId: string | null;
  lastTouchTeam: TeamId | null;
  lastShooterId: string | null;
  isDunkShot: boolean;
  isGreenShot: boolean;
  isGuaranteedGreen: boolean;
  isLayupShot: boolean;
  isBankLayup: boolean;
  isJellyLay: boolean;
  // Character ability ball modifiers
  isHeatCheckBall: boolean;
  englishMagnet: boolean;
  glassMagnet: boolean;
  chaosCurve: boolean;
  pinballFlick: boolean;
  unblockableShot: boolean;
  logoMagnet: boolean;
  rimBounceTimer: number;
  shotWasFouled: boolean;
  shotContestPct: number;
  shooterIgnoreTimer: number;
  shotBlockableTimer: number;
  touchedRim: boolean;
  touchedBackboard: boolean;
  clearedRimTop: boolean;
  enteredFromUnder: boolean;
  prevY: number;
  trailX: number[];
  trailY: number[];
  trailHead: number;
  hitFlash: number;
}

export interface HoopState {
  team: TeamId;
  side: -1 | 1;
  rimX: number;
  rimY: number;
  baseRimY: number;
  rimRadius: number;
  frontRimX: number;
  backRimX: number;
  backboardX: number;
  backboardBottomY: number;
  backboardTopY: number;
  flexAngle: number;
  flexVel: number;
  destroyed: boolean;
  destroyType: FinishingEffectId | 'shaq_shatter' | null;
  netNodes: Array<{ x: number; y: number; oldX: number; oldY: number; pinned: boolean }>;
}

export type PhysicsEventType =
  | 'bounce'
  | 'rim_hit'
  | 'backboard_hit'
  | 'jump'
  | 'shoot'
  | 'green_release'
  | 'dribble_toss'
  | 'fumble'
  | 'steal'
  | 'block'
  | 'score'
  | 'dunk'
  | 'posterizer'
  | 'and_one'
  | 'out_of_bounds'
  | 'swish'
  | 'skill'
  | 'layup'
  | 'jelly_lay'
  | 'finishing_fx'
  | 'distract';

export interface PhysicsEvent {
  type: PhysicsEventType;
  x: number;
  y: number;
  intensity: number;
  team?: TeamId;
  points?: number;
  isDunk?: boolean;
  isSwish?: boolean;
  isAndOne?: boolean;
  isGreen?: boolean;
  finishingId?: FinishingEffectId;
  characterId?: CharacterId;
}

export interface TeamInput {
  actionHeld: boolean;
  actionJustPressed: boolean;
  actionJustReleased: boolean;
  leanDir: -1 | 0 | 1;
  skillJustPressed?: boolean;
  distractJustPressed?: boolean;
}

export interface ScoreBanner {
  title: string;
  subtitle: string;
  team: TeamId | 'neutral';
  timer: number;
}

export interface PhysicsWorld {
  courtSize: CourtSizeId;
  courtHalfWidth: number;
  ceilingY: number;
  arena: ArenaConfig;
  modifier: RoundModifier;
  chaosEnabled: boolean;
  shotMeterEnabled: boolean;
  skillsEnabled: boolean;
  finishingEffectsEnabled: boolean;
  mode: GameMode;
  difficulty: DifficultyId;
  activeCharacterId: CharacterId;
  p2CharacterId: CharacterId;
  activeDunkAnim: DunkAnimId;
  activeEffectId: EffectCosmeticId;
  activeFinishingId: FinishingEffectId;
  targetScore: number;
  blueScore: number;
  redScore: number;
  roundNumber: number;
  roundResetTimer: number;
  tipoffFreezeTimer: number;
  inboundCountdownTimer: number;
  inboundTeam: TeamId | null;
  hitstopTimer: number;
  slomoTimer: number;
  matchEndSloMoTimer: number;
  matchEndReady: boolean;
  backboardShatteredSide: -1 | 1 | null;
  finishingCamera: FinishingCameraState | null;
  andOneReplay: AndOneReplayState | null;
  abilityCamera: AbilityCameraCutscene | null;
  replayBuffer: ReplayFrameSnapshot[];
  lockedArenaId: ArenaId | null;
  cameraTrauma: number;
  matchDunks: number;
  matchSwishes: number;
  matchSteals: number;
  matchStats: MatchStats;
  coinBreakdown: CoinBreakdown | null;
  coinsEarnedThisMatch: number;
  contestFeedback: ContestFeedback | null;
  shotMeter: ShotMeterState;
  freeThrow: FreeThrowState | null;
  posterizer: PosterizerCutscene | null;
  comicCallout: ComicCallout | null;
  elapsedTime: number;
  winner: TeamId | null;
  players: RagdollPlayer[];
  ball: BallState;
  hoops: [HoopState, HoopState];
  events: PhysicsEvent[];
  banner: ScoreBanner | null;
}

export interface ScreenPoint {
  x: number;
  y: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  mode: GameMode;
  difficulty: DifficultyId;
  courtSize: CourtSizeId;
  chaosEnabled: boolean;
  shotMeterEnabled: boolean;
  skillsEnabled: boolean;
  finishingEffectsEnabled: boolean;
  activeCharacterId: CharacterId;
  p2CharacterId: CharacterId;
  abilityCooldown: number;
  abilityMaxCooldown: number;
  abilityActiveTimer: number;
  abilityReady: boolean;
  abilityReason: string | null;
  p2AbilityCooldown: number;
  p2AbilityMaxCooldown: number;
  p2AbilityReady: boolean;
  slomoActive: boolean;
  blueScore: number;
  redScore: number;
  targetScore: number;
  roundNumber: number;
  arenaName: string;
  modifierName: string;
  modifierDesc: string;
  banner: ScoreBanner | null;
  contestFeedback: ContestFeedback | null;
  contestScreenPos: ScreenPoint | null;
  shotMeter: ShotMeterState;
  shotMeterScreenPos: ScreenPoint | null;
  freeThrow: FreeThrowState | null;
  andOneReplay: AndOneReplayState | null;
  abilityCamera: AbilityCameraCutscene | null;
  postUpActive: boolean;
  inboundCountdownTimer: number;
  inboundTeam: TeamId | null;
  posterizerActive: boolean;
  comicCallout: ComicCallout | null;
  winner: TeamId | null;
  matchDunks: number;
  matchSwishes: number;
  matchSteals: number;
  matchStats: MatchStats;
  coinBreakdown: CoinBreakdown | null;
  coinsEarnedThisMatch: number;
  elapsedSeconds: number;
  storyStageTitle?: string;
  dungeonFloor?: number;
}

export interface CareerStats {
  wins: number;
  matches: number;
  winStreak: number;
  bestStreak: number;
  totalPoints: number;
  totalBlocks: number;
  totalSteals: number;
  totalDunks: number;
  totalSwishes: number;
  totalShotsMade: number;
  totalShotsAttempted: number;
  totalAndOnes: number;
}

export type StoryNodeKind = 'stage' | 'boss' | 'shop';

export interface StoryDialogueLine {
  speaker: 'player' | 'rival';
  text: string;
}

export interface StoryStageNode {
  id: string;
  code: string;
  title: string;
  subtitle: string;
  kind: StoryNodeKind;
  mapX: number; // 0..100 percentage on DS World 1 map
  mapY: number; // 0..100 percentage on DS World 1 map
  requiresStageId: string | null;
  arenaId: ArenaId;
  rivalId: CharacterId;
  difficulty: DifficultyId;
  modifierId: ModifierId;
  firstClearCoins: number;
  repeatCoins: number;
  bossDropChance: number; // 0 for normal stages, 0.05..0.20 for boss/mini-boss stages
  dialogue: StoryDialogueLine[];
}

export interface StoryProgress {
  clearedStageIds: string[];
  currentNodeId: string;
}

export interface StoryVictoryOutcome {
  stageId: string;
  stageTitle: string;
  firstClear: boolean;
  coinsAwarded: number;
  bossDropRolled: boolean;
  bossDropWon: boolean;
  bossCharId: CharacterId | null;
  bossDuplicateRefund: number;
}

export interface DungeonLootDrop {
  floor: number;
  coins: number;
  itemId: CosmeticId | null;
  itemName: string | null;
  itemCategory: CosmeticCategory | null;
  itemRarity: CosmeticRarity | null;
  isDuplicate: boolean;
  duplicateRefund: number;
}

export interface DungeonProgress {
  bestFloor: number;
  totalFloorsCleared: number;
}
