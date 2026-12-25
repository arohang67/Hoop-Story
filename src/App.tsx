import { useCallback, useEffect, useRef, useState } from 'react';
import { DungeonView } from './components/DungeonView';
import { HudOverlay } from './components/HudOverlay';
import { ShopModal, type StoreViewMode } from './components/ShopModal';
import { StatusModal } from './components/StatusModal';
import { StoryDialogueModal } from './components/StoryDialogueModal';
import { StoryMapView } from './components/StoryMapView';
import { TitleOverlay } from './components/TitleOverlay';
import { TwoPlayerSelectModal } from './components/TwoPlayerSelectModal';
import { SoundEngine } from './game/audio';
import { getCharacterById } from './game/characters';
import {
  awardCoins,
  grantCosmeticOrRefund,
  loadShopCodeUnlocked,
  loadShopState,
  purchaseDirectShopItem,
  purchaseOrEquipCosmetic,
  saveShopCodeUnlocked,
  saveShopState,
  spinLottery,
} from './game/cosmetics';
import { ARENAS, MODIFIERS } from './game/modifiers';
import { canActivateCharacterAbility, createWorld, stepWorld } from './game/physics';
import {
  computeAiTeamInput,
  loadCameraMode,
  loadCareerStats,
  loadGraphicsQuality,
  loadShotMeterEnabled,
  loadSkillsEnabled,
  loadTargetScore,
  recordMatchStats,
  saveCameraMode,
  saveCareerStats,
  saveGraphicsQuality,
  saveShotMeterEnabled,
  saveSkillsEnabled,
  saveTargetScore,
} from './game/rules';
import { BasketballScene } from './game/scene';
import {
  getDungeonFloorConfig,
  loadDungeonProgress,
  loadStoryProgress,
  recordStoryStageClear,
  rollDungeonReward,
  saveDungeonProgress,
  saveStoryProgress,
  STORY_TARGET_SCORE,
} from './game/story';
import type {
  ArenaId,
  CameraMode,
  CareerStats,
  CharacterId,
  CosmeticId,
  CourtSizeId,
  DifficultyId,
  DungeonLootDrop,
  DungeonProgress,
  GameMode,
  GamePhase,
  GraphicsQuality,
  HudSnapshot,
  LotteryPoolType,
  LotteryPullResult,
  ModifierId,
  PhysicsWorld,
  ShopState,
  StoryProgress,
  StoryStageNode,
  StoryVictoryOutcome,
  TargetScoreOption,
  TeamInput,
} from './game/types';

function makeHudSnapshot(
  world: PhysicsWorld,
  phase: GamePhase,
  renderer?: BasketballScene | null,
  storyStageTitle?: string,
  dungeonFloor?: number,
): HudSnapshot {
  let contestScreenPos = null;
  if (world.contestFeedback && renderer) {
    const def = world.players.find((p) => p.id === world.contestFeedback?.defenderId);
    const dx = def ? def.x : world.contestFeedback.defenderX;
    const dy = def ? def.y : world.contestFeedback.defenderY;
    const sideOffset = def ? -def.facing * 1.15 : 1.1;
    contestScreenPos = renderer.projectWorldToScreen(dx + sideOffset, dy + 1.05, 0);
  }

  let shotMeterScreenPos = null;
  if ((world.shotMeter.active || world.shotMeter.lastGradeTimer > 0) && renderer) {
    const shooter = world.players.find((p) => p.id === world.shotMeter.shooterId);
    const sx = shooter ? shooter.x : world.shotMeter.shooterX;
    const sy = shooter ? shooter.y : world.shotMeter.shooterY;
    const sideOffset = shooter ? -shooter.facing * 1.05 : -1.05;
    shotMeterScreenPos = renderer.projectWorldToScreen(sx + sideOffset, sy + 0.65, 0);
  }

  const bluePlayer = world.players.find((p) => p.team === 'blue');
  const redPlayer = world.players.find((p) => p.team === 'red');
  const p1MaxCd = getCharacterById(world.activeCharacterId).abilityCooldown;
  const p2MaxCd = getCharacterById(world.p2CharacterId).abilityCooldown;
  const abilityCheck = bluePlayer
    ? canActivateCharacterAbility(world, bluePlayer)
    : { ready: false, reason: null };
  const p2AbilityCheck = redPlayer
    ? canActivateCharacterAbility(world, redPlayer)
    : { ready: false, reason: null };

  return {
    phase,
    mode: world.mode,
    difficulty: world.difficulty,
    courtSize: world.courtSize,
    chaosEnabled: world.chaosEnabled,
    shotMeterEnabled: world.shotMeterEnabled,
    skillsEnabled: world.skillsEnabled,
    finishingEffectsEnabled: world.finishingEffectsEnabled,
    activeCharacterId: world.activeCharacterId,
    p2CharacterId: world.p2CharacterId,
    abilityCooldown: bluePlayer ? bluePlayer.abilityCooldown : 0,
    abilityMaxCooldown: p1MaxCd,
    abilityActiveTimer: bluePlayer ? bluePlayer.abilityActiveTimer : 0,
    abilityReady: abilityCheck.ready,
    abilityReason: abilityCheck.reason,
    p2AbilityCooldown: redPlayer ? redPlayer.abilityCooldown : 0,
    p2AbilityMaxCooldown: p2MaxCd,
    p2AbilityReady: p2AbilityCheck.ready,
    slomoActive: world.slomoTimer > 0,
    blueScore: world.blueScore,
    redScore: world.redScore,
    targetScore: world.targetScore,
    roundNumber: world.roundNumber,
    arenaName: world.arena.name,
    modifierName: world.modifier.name,
    modifierDesc: world.modifier.shortDesc,
    banner: world.banner ? { ...world.banner } : null,
    contestFeedback: world.contestFeedback ? { ...world.contestFeedback } : null,
    contestScreenPos,
    shotMeter: { ...world.shotMeter },
    shotMeterScreenPos,
    freeThrow: world.freeThrow ? { ...world.freeThrow } : null,
    andOneReplay: world.andOneReplay ? { ...world.andOneReplay } : null,
    abilityCamera: world.abilityCamera ? { ...world.abilityCamera } : null,
    postUpActive: Boolean(bluePlayer?.isPostingUp && bluePlayer.hasBall),
    inboundCountdownTimer: world.inboundCountdownTimer,
    inboundTeam: world.inboundTeam,
    posterizerActive: Boolean(world.posterizer?.active),
    comicCallout: world.comicCallout ? { ...world.comicCallout } : null,
    winner: world.winner,
    matchDunks: world.matchDunks,
    matchSwishes: world.matchSwishes,
    matchSteals: world.matchSteals,
    matchStats: { ...world.matchStats },
    coinBreakdown: world.coinBreakdown ? { ...world.coinBreakdown } : null,
    coinsEarnedThisMatch: world.coinsEarnedThisMatch,
    elapsedSeconds: Math.floor(world.elapsedTime),
    storyStageTitle,
    dungeonFloor,
  };
}

function getInitialPhase(): GamePhase {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      return 'playing';
    }
  }
  return 'title';
}

interface MatchOverrides {
  overrideP1Char?: CharacterId;
  overrideP2Char?: CharacterId;
  overrideTargetScore?: number;
  overrideArenaId?: ArenaId;
  overrideModifierId?: ModifierId;
  storyStage?: StoryStageNode | null;
  dungeonFloor?: number | null;
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<BasketballScene | null>(null);
  const soundRef = useRef<SoundEngine | null>(null);
  const phaseRef = useRef<GamePhase>(getInitialPhase());
  const modeRef = useRef<GameMode>('1p');
  const difficultyRef = useRef<DifficultyId>('normal');
  const courtSizeRef = useRef<CourtSizeId>('medium');
  const targetScoreRef = useRef<TargetScoreOption>(loadTargetScore());
  const cameraModeRef = useRef<CameraMode>(loadCameraMode());
  const chaosRef = useRef<boolean>(true);
  const shotMeterEnabledRef = useRef<boolean>(loadShotMeterEnabled());
  const skillsEnabledRef = useRef<boolean>(loadSkillsEnabled());
  const finishingEffectsEnabledRef = useRef<boolean>(true);
  const qualityRef = useRef<GraphicsQuality>(loadGraphicsQuality());

  // Overlay open guards for keyboard shortcut suppression
  const shopOpenRef = useRef<boolean>(false);
  const twoPlayerSelectOpenRef = useRef<boolean>(false);
  const storyMapOpenRef = useRef<boolean>(false);
  const storyDialogueOpenRef = useRef<boolean>(false);
  const dungeonOpenRef = useRef<boolean>(false);

  const [shopState, setShopState] = useState<ShopState>(() => loadShopState());
  const shopStateRef = useRef<ShopState>(shopState);
  shopStateRef.current = shopState;
  const equippedRef = useRef(shopState.equipped);
  equippedRef.current = shopState.equipped;

  const [shopCodeUnlocked, setShopCodeUnlocked] = useState<boolean>(() => loadShopCodeUnlocked());
  const [storyProgress, setStoryProgress] = useState<StoryProgress>(() => loadStoryProgress());
  const storyProgressRef = useRef<StoryProgress>(storyProgress);
  storyProgressRef.current = storyProgress;

  const [dungeonProgress, setDungeonProgress] = useState<DungeonProgress>(() =>
    loadDungeonProgress(),
  );
  const dungeonProgressRef = useRef<DungeonProgress>(dungeonProgress);
  dungeonProgressRef.current = dungeonProgress;

  const [storyMapOpen, setStoryMapOpen] = useState<boolean>(false);
  const [storyDialogueStage, setStoryDialogueStage] = useState<StoryStageNode | null>(null);
  const [storyShopTitle, setStoryShopTitle] = useState<string>('STORY SHOP LOTTERY');
  const [storyOutcome, setStoryOutcome] = useState<StoryVictoryOutcome | null>(null);
  const activeStoryStageRef = useRef<StoryStageNode | null>(null);

  const [dungeonOpen, setDungeonOpen] = useState<boolean>(false);
  const [dungeonFloor, setDungeonFloor] = useState<number>(1);
  const [dungeonLoot, setDungeonLoot] = useState<DungeonLootDrop | null>(null);
  const activeDungeonFloorRef = useRef<number | null>(null);

  const p2CharacterIdRef = useRef<CharacterId>('char_custom');

  const worldRef = useRef<PhysicsWorld>(
    createWorld({
      mode: modeRef.current,
      difficulty: difficultyRef.current,
      courtSize: courtSizeRef.current,
      activeCharacterId: equippedRef.current.character,
      p2CharacterId: p2CharacterIdRef.current,
      activeDunkAnim: equippedRef.current.dunk,
      activeEffectId: equippedRef.current.effect,
      activeFinishingId: equippedRef.current.finishing,
      chaosEnabled: chaosRef.current,
      shotMeterEnabled: shotMeterEnabledRef.current,
      skillsEnabled: skillsEnabledRef.current,
      finishingEffectsEnabled: finishingEffectsEnabledRef.current,
      targetScore: targetScoreRef.current,
    }),
  );
  const recordedWinRef = useRef<boolean>(false);
  const matchEndModalShownRef = useRef<boolean>(false);

  // Unified input tracking (held vs edge-triggered)
  const keysHeldRef = useRef<Set<string>>(new Set());
  const touchHeldRef = useRef<{ blue: boolean; red: boolean }>({ blue: false, red: false });
  const prevActionHeldRef = useRef<{ blue: boolean; red: boolean }>({
    blue: false,
    red: false,
  });
  const skillTriggerQueueRef = useRef<{ blue: boolean; red: boolean }>({
    blue: false,
    red: false,
  });
  const distractTriggerQueueRef = useRef<{ blue: boolean; red: boolean }>({
    blue: false,
    red: false,
  });

  const [phase, setPhase] = useState<GamePhase>(phaseRef.current);
  const [mode, setMode] = useState<GameMode>(modeRef.current);
  const [difficulty, setDifficulty] = useState<DifficultyId>(difficultyRef.current);
  const [courtSize, setCourtSize] = useState<CourtSizeId>(courtSizeRef.current);
  const [targetScore, setTargetScore] = useState<TargetScoreOption>(targetScoreRef.current);
  const [cameraMode, setCameraMode] = useState<CameraMode>(cameraModeRef.current);
  const [chaosEnabled, setChaosEnabled] = useState<boolean>(chaosRef.current);
  const [shotMeterEnabled, setShotMeterEnabled] = useState<boolean>(shotMeterEnabledRef.current);
  const [skillsEnabled, setSkillsEnabled] = useState<boolean>(skillsEnabledRef.current);
  const [finishingEffectsEnabled, setFinishingEffectsEnabled] = useState<boolean>(
    finishingEffectsEnabledRef.current,
  );
  const [quality, setQuality] = useState<GraphicsQuality>(qualityRef.current);
  const [p2CharacterId, setP2CharacterId] = useState<CharacterId>(p2CharacterIdRef.current);
  const [twoPlayerSelectOpen, setTwoPlayerSelectOpen] = useState<boolean>(false);
  const [muted, setMuted] = useState<boolean>(false);
  const [shopOpen, setShopOpen] = useState<boolean>(false);
  const [shopInitialMode, setShopInitialMode] = useState<StoreViewMode>('featured_shop');
  const [stats, setStats] = useState<CareerStats>(() => loadCareerStats());
  const [hud, setHud] = useState<HudSnapshot>(() =>
    makeHudSnapshot(worldRef.current, phaseRef.current),
  );

  useEffect(() => {
    shopOpenRef.current = shopOpen;
  }, [shopOpen]);

  useEffect(() => {
    twoPlayerSelectOpenRef.current = twoPlayerSelectOpen;
  }, [twoPlayerSelectOpen]);

  useEffect(() => {
    storyMapOpenRef.current = storyMapOpen;
  }, [storyMapOpen]);

  useEffect(() => {
    storyDialogueOpenRef.current = storyDialogueStage !== null;
    if (storyDialogueStage) {
      sceneRef.current?.setPreviewArena(storyDialogueStage.arenaId);
    } else if (phaseRef.current === 'title') {
      sceneRef.current?.setPreviewArena(null);
    }
  }, [storyDialogueStage]);

  useEffect(() => {
    dungeonOpenRef.current = dungeonOpen;
  }, [dungeonOpen]);

  // Apply equipped cosmetics, 61-star characters, finishing FX & player FX live
  useEffect(() => {
    sceneRef.current?.applyCosmetics(shopState.equipped);
    worldRef.current.activeCharacterId = shopState.equipped.character;
    worldRef.current.activeDunkAnim = shopState.equipped.dunk;
    worldRef.current.activeEffectId = shopState.equipped.effect;
    worldRef.current.activeFinishingId = shopState.equipped.finishing;
    const blueP = worldRef.current.players.find((p) => p.team === 'blue');
    if (blueP) {
      const ch = getCharacterById(shopState.equipped.character);
      blueP.characterId = ch.id;
      blueP.heightScale = ch.heightScale;
      blueP.widthScale = ch.widthScale;
      blueP.jerseyNumber = ch.jerseyNumber;
    }
  }, [shopState.equipped]);

  const syncBodyState = useCallback((nextPhase: GamePhase) => {
    phaseRef.current = nextPhase;
    document.body.dataset.state = nextPhase;
    setPhase(nextPhase);
  }, []);

  const clearInputs = useCallback(() => {
    keysHeldRef.current.clear();
    touchHeldRef.current.blue = false;
    touchHeldRef.current.red = false;
    prevActionHeldRef.current.blue = false;
    prevActionHeldRef.current.red = false;
    skillTriggerQueueRef.current.blue = false;
    skillTriggerQueueRef.current.red = false;
    distractTriggerQueueRef.current.blue = false;
    distractTriggerQueueRef.current.red = false;
  }, []);

  const openShopModal = useCallback((initialMode: StoreViewMode, title?: string) => {
    if (title) setStoryShopTitle(title);
    setShopInitialMode(initialMode);
    setShopOpen(true);
  }, []);

  const startNewMatch = useCallback(
    (
      nextMode?: GameMode,
      nextChaos?: boolean,
      nextDiff?: DifficultyId,
      nextCourtSize?: CourtSizeId,
      overrides?: MatchOverrides,
    ) => {
      const activeMode = nextMode ?? modeRef.current;
      const activeChaos =
        activeMode === 'story' || activeMode === 'dungeon'
          ? false
          : (nextChaos ?? chaosRef.current);
      const activeDiff = nextDiff ?? difficultyRef.current;
      const activeSize = nextCourtSize ?? courtSizeRef.current;
      const activeP1 = overrides?.overrideP1Char ?? equippedRef.current.character;
      const activeP2 = overrides?.overrideP2Char ?? p2CharacterIdRef.current;

      if (activeMode === '1p' || activeMode === '2p') {
        modeRef.current = activeMode;
        setMode(activeMode);
      }
      if (activeMode !== 'story' && activeMode !== 'dungeon') {
        chaosRef.current = activeChaos;
        difficultyRef.current = activeDiff;
        courtSizeRef.current = activeSize;
      }

      p2CharacterIdRef.current = activeP2;
      setP2CharacterId(activeP2);

      if (activeMode === 'story') {
        activeStoryStageRef.current = overrides?.storyStage ?? activeStoryStageRef.current;
        activeDungeonFloorRef.current = null;
      } else if (activeMode === 'dungeon') {
        activeDungeonFloorRef.current = overrides?.dungeonFloor ?? activeDungeonFloorRef.current ?? 1;
        activeStoryStageRef.current = null;
      } else {
        activeStoryStageRef.current = null;
        activeDungeonFloorRef.current = null;
      }

      setStoryOutcome(null);
      setDungeonLoot(null);
      recordedWinRef.current = false;
      matchEndModalShownRef.current = false;

      shopOpenRef.current = false;
      twoPlayerSelectOpenRef.current = false;
      storyMapOpenRef.current = false;
      storyDialogueOpenRef.current = false;
      dungeonOpenRef.current = false;
      setShopOpen(false);
      setTwoPlayerSelectOpen(false);
      setStoryMapOpen(false);
      setStoryDialogueStage(null);
      setDungeonOpen(false);
      sceneRef.current?.setPreviewArena(null);

      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      clearInputs();

      const resolvedArena = overrides?.overrideArenaId
        ? ARENAS[overrides.overrideArenaId]
        : activeMode === 'dungeon'
          ? ARENAS.dungeon
          : undefined;
      const resolvedLockedArenaId =
        overrides?.overrideArenaId ??
        (activeMode === 'dungeon'
          ? 'dungeon'
          : activeMode === 'story' && activeStoryStageRef.current
            ? activeStoryStageRef.current.arenaId
            : null);
      const resolvedModifier = overrides?.overrideModifierId
        ? MODIFIERS[overrides.overrideModifierId]
        : undefined;
      const resolvedTarget =
        activeMode === 'story'
          ? STORY_TARGET_SCORE
          : (overrides?.overrideTargetScore ?? targetScoreRef.current);

      worldRef.current = createWorld({
        mode: activeMode,
        difficulty: activeDiff,
        courtSize: activeSize,
        activeCharacterId: activeP1,
        p2CharacterId: activeP2,
        activeDunkAnim: equippedRef.current.dunk,
        activeEffectId: equippedRef.current.effect,
        activeFinishingId: equippedRef.current.finishing,
        chaosEnabled: activeChaos,
        shotMeterEnabled: shotMeterEnabledRef.current,
        skillsEnabled: skillsEnabledRef.current,
        finishingEffectsEnabled: finishingEffectsEnabledRef.current,
        targetScore: resolvedTarget,
        arena: resolvedArena,
        lockedArenaId: resolvedLockedArenaId,
        modifier: resolvedModifier,
      });

      syncBodyState('playing');
      setHud(
        makeHudSnapshot(
          worldRef.current,
          'playing',
          sceneRef.current,
          activeStoryStageRef.current?.title,
          activeDungeonFloorRef.current ?? undefined,
        ),
      );

      soundRef.current?.unlock();
      soundRef.current?.playWhistle();
    },
    [clearInputs, syncBodyState],
  );

  const handleRestartCurrentMatch = useCallback(() => {
    const curMode = worldRef.current.mode;
    if (curMode === 'story' && activeStoryStageRef.current) {
      const st = activeStoryStageRef.current;
      startNewMatch('story', false, st.difficulty, 'medium', {
        overrideP2Char: st.rivalId,
        overrideTargetScore: STORY_TARGET_SCORE,
        overrideArenaId: st.arenaId,
        overrideModifierId: st.modifierId,
        storyStage: st,
      });
      return;
    }
    if (curMode === 'dungeon' && activeDungeonFloorRef.current) {
      const floor = activeDungeonFloorRef.current;
      const cfg = getDungeonFloorConfig(floor);
      startNewMatch('dungeon', false, cfg.difficulty, 'medium', {
        overrideP2Char: cfg.rivalId,
        overrideTargetScore: cfg.targetScore,
        overrideArenaId: 'dungeon',
        overrideModifierId: cfg.modifierId,
        dungeonFloor: floor,
      });
      return;
    }
    startNewMatch(curMode);
  }, [startNewMatch]);

  const handleOpenTwoPlayerSelect = useCallback(() => {
    modeRef.current = '2p';
    setMode('2p');
    twoPlayerSelectOpenRef.current = true;
    setTwoPlayerSelectOpen(true);
  }, []);

  const handleConfirmTwoPlayer = useCallback(
    (p1Char: CharacterId, p2Char: CharacterId) => {
      if (p1Char !== equippedRef.current.character) {
        setShopState((prev) => {
          if (!prev.ownedIds.includes(p1Char)) return prev;
          const next: ShopState = {
            ...prev,
            equipped: { ...prev.equipped, character: p1Char },
          };
          saveShopState(next);
          equippedRef.current = next.equipped;
          return next;
        });
      }
      startNewMatch('2p', chaosRef.current, difficultyRef.current, courtSizeRef.current, {
        overrideP1Char: p1Char,
        overrideP2Char: p2Char,
      });
    },
    [startNewMatch],
  );

  const handleStartFromTitle = useCallback(() => {
    if (modeRef.current === '2p') {
      handleOpenTwoPlayerSelect();
    } else {
      startNewMatch('1p');
    }
  }, [handleOpenTwoPlayerSelect, startNewMatch]);

  const handleStartMyCourt = useCallback(() => {
    startNewMatch('my_court', chaosRef.current, difficultyRef.current, courtSizeRef.current);
  }, [startNewMatch]);

  // Story Mode Handlers
  const handleOpenStoryMap = useCallback(() => {
    clearInputs();
    sceneRef.current?.setPreviewArena(null);
    setStoryOutcome(null);
    setStoryDialogueStage(null);
    setDungeonOpen(false);
    setShopOpen(false);
    syncBodyState('title');
    setStoryMapOpen(true);
  }, [clearInputs, syncBodyState]);

  const handleSelectStoryStagePlay = useCallback((stage: StoryStageNode) => {
    activeStoryStageRef.current = stage;
    setStoryMapOpen(false);
    setStoryDialogueStage(stage);
    sceneRef.current?.setPreviewArena(stage.arenaId);
  }, []);

  const handleLaunchStoryBattle = useCallback(() => {
    const stage = storyDialogueStage ?? activeStoryStageRef.current;
    if (!stage) return;
    startNewMatch('story', false, stage.difficulty, 'medium', {
      overrideP2Char: stage.rivalId,
      overrideTargetScore: STORY_TARGET_SCORE,
      overrideArenaId: stage.arenaId,
      overrideModifierId: stage.modifierId,
      storyStage: stage,
    });
  }, [startNewMatch, storyDialogueStage]);

  const handleEnterStoryShopNode = useCallback(
    (shopNode: StoryStageNode) => {
      openShopModal('story_lottery', shopNode.title);
    },
    [openShopModal],
  );

  // Dungeon / Endless Mode Handlers
  const handleOpenDungeonHub = useCallback(() => {
    clearInputs();
    sceneRef.current?.setPreviewArena('dungeon');
    setStoryMapOpen(false);
    setStoryDialogueStage(null);
    setShopOpen(false);
    setDungeonLoot(null);
    syncBodyState('title');
    setDungeonOpen(true);
  }, [clearInputs, syncBodyState]);

  const handleStartDungeonFloor = useCallback(
    (floor: number) => {
      const cfg = getDungeonFloorConfig(floor);
      setDungeonFloor(floor);
      activeDungeonFloorRef.current = floor;
      startNewMatch('dungeon', false, cfg.difficulty, 'medium', {
        overrideP2Char: cfg.rivalId,
        overrideTargetScore: cfg.targetScore,
        overrideArenaId: 'dungeon',
        overrideModifierId: cfg.modifierId,
        dungeonFloor: floor,
      });
    },
    [startNewMatch],
  );

  const handlePause = useCallback(() => {
    if (phaseRef.current !== 'playing') return;
    clearInputs();
    syncBodyState('paused');
    setHud(
      makeHudSnapshot(
        worldRef.current,
        'paused',
        sceneRef.current,
        activeStoryStageRef.current?.title,
        activeDungeonFloorRef.current ?? undefined,
      ),
    );
  }, [clearInputs, syncBodyState]);

  const handleResume = useCallback(() => {
    if (phaseRef.current !== 'paused') return;
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    clearInputs();
    syncBodyState('playing');
    setHud(
      makeHudSnapshot(
        worldRef.current,
        'playing',
        sceneRef.current,
        activeStoryStageRef.current?.title,
        activeDungeonFloorRef.current ?? undefined,
      ),
    );
    soundRef.current?.unlock();
  }, [clearInputs, syncBodyState]);

  const handleReturnTitle = useCallback(() => {
    clearInputs();
    recordedWinRef.current = false;
    matchEndModalShownRef.current = false;
    shopOpenRef.current = false;
    twoPlayerSelectOpenRef.current = false;
    storyMapOpenRef.current = false;
    storyDialogueOpenRef.current = false;
    dungeonOpenRef.current = false;
    activeStoryStageRef.current = null;
    activeDungeonFloorRef.current = null;
    setShopOpen(false);
    setTwoPlayerSelectOpen(false);
    setStoryMapOpen(false);
    setStoryDialogueStage(null);
    setDungeonOpen(false);
    setDungeonLoot(null);
    setStoryOutcome(null);
    sceneRef.current?.setPreviewArena(null);
    const titleMode: GameMode = modeRef.current === '2p' ? '2p' : '1p';
    worldRef.current = createWorld({
      mode: titleMode,
      difficulty: difficultyRef.current,
      courtSize: courtSizeRef.current,
      activeCharacterId: equippedRef.current.character,
      p2CharacterId: p2CharacterIdRef.current,
      activeDunkAnim: equippedRef.current.dunk,
      activeEffectId: equippedRef.current.effect,
      activeFinishingId: equippedRef.current.finishing,
      chaosEnabled: chaosRef.current,
      shotMeterEnabled: shotMeterEnabledRef.current,
      skillsEnabled: skillsEnabledRef.current,
      finishingEffectsEnabled: finishingEffectsEnabledRef.current,
      targetScore: targetScoreRef.current,
    });
    syncBodyState('title');
    setHud(makeHudSnapshot(worldRef.current, 'title'));
  }, [clearInputs, syncBodyState]);

  const handleToggleMute = useCallback(() => {
    if (!soundRef.current) return;
    const nextMuted = soundRef.current.toggleMute();
    setMuted(nextMuted);
  }, []);

  const handleSelectMode = useCallback((nextMode: GameMode) => {
    modeRef.current = nextMode;
    setMode(nextMode);
    worldRef.current.mode = nextMode;
  }, []);

  const handleSelectDifficulty = useCallback((nextDiff: DifficultyId) => {
    difficultyRef.current = nextDiff;
    setDifficulty(nextDiff);
    worldRef.current.difficulty = nextDiff;
  }, []);

  const handleSelectCourtSize = useCallback((nextSize: CourtSizeId) => {
    courtSizeRef.current = nextSize;
    setCourtSize(nextSize);
    if (phaseRef.current === 'title') {
      worldRef.current = createWorld({
        mode: modeRef.current,
        difficulty: difficultyRef.current,
        courtSize: nextSize,
        activeCharacterId: equippedRef.current.character,
        p2CharacterId: p2CharacterIdRef.current,
        activeDunkAnim: equippedRef.current.dunk,
        activeEffectId: equippedRef.current.effect,
        activeFinishingId: equippedRef.current.finishing,
        chaosEnabled: chaosRef.current,
        shotMeterEnabled: shotMeterEnabledRef.current,
        skillsEnabled: skillsEnabledRef.current,
        finishingEffectsEnabled: finishingEffectsEnabledRef.current,
        targetScore: targetScoreRef.current,
      });
    }
  }, []);

  const handleSelectTargetScore = useCallback((nextTarget: TargetScoreOption) => {
    targetScoreRef.current = nextTarget;
    setTargetScore(nextTarget);
    saveTargetScore(nextTarget);
    if (worldRef.current.mode !== 'story' && worldRef.current.mode !== 'dungeon') {
      worldRef.current.targetScore = nextTarget;
    }
    setHud(
      makeHudSnapshot(
        worldRef.current,
        phaseRef.current,
        sceneRef.current,
        activeStoryStageRef.current?.title,
        activeDungeonFloorRef.current ?? undefined,
      ),
    );
  }, []);

  const handleSelectCameraMode = useCallback((nextCam: CameraMode) => {
    cameraModeRef.current = nextCam;
    setCameraMode(nextCam);
    saveCameraMode(nextCam);
    sceneRef.current?.setCameraMode(nextCam);
  }, []);

  const handleToggleChaos = useCallback((enabled: boolean) => {
    chaosRef.current = enabled;
    setChaosEnabled(enabled);
    worldRef.current.chaosEnabled = enabled;
  }, []);

  const handleToggleShotMeter = useCallback((enabled: boolean) => {
    shotMeterEnabledRef.current = enabled;
    setShotMeterEnabled(enabled);
    worldRef.current.shotMeterEnabled = enabled;
    saveShotMeterEnabled(enabled);
    setHud(
      makeHudSnapshot(
        worldRef.current,
        phaseRef.current,
        sceneRef.current,
        activeStoryStageRef.current?.title,
        activeDungeonFloorRef.current ?? undefined,
      ),
    );
  }, []);

  const handleToggleSkills = useCallback((enabled: boolean) => {
    skillsEnabledRef.current = enabled;
    setSkillsEnabled(enabled);
    worldRef.current.skillsEnabled = enabled;
    saveSkillsEnabled(enabled);
    setHud(
      makeHudSnapshot(
        worldRef.current,
        phaseRef.current,
        sceneRef.current,
        activeStoryStageRef.current?.title,
        activeDungeonFloorRef.current ?? undefined,
      ),
    );
  }, []);

  const handleSelectQuality = useCallback((nextQuality: GraphicsQuality) => {
    qualityRef.current = nextQuality;
    setQuality(nextQuality);
    saveGraphicsQuality(nextQuality);
    sceneRef.current?.setQuality(nextQuality);
  }, []);

  const handleToggleFinishingFx = useCallback(() => {
    const next = !finishingEffectsEnabledRef.current;
    finishingEffectsEnabledRef.current = next;
    setFinishingEffectsEnabled(next);
    worldRef.current.finishingEffectsEnabled = next;
    setHud(
      makeHudSnapshot(
        worldRef.current,
        phaseRef.current,
        sceneRef.current,
        activeStoryStageRef.current?.title,
        activeDungeonFloorRef.current ?? undefined,
      ),
    );
  }, []);

  const handleTriggerSkill = useCallback((team: 'blue' | 'red' = 'blue') => {
    soundRef.current?.unlock();
    skillTriggerQueueRef.current[team] = true;
  }, []);

  const handlePurchaseOrEquip = useCallback((itemId: CosmeticId) => {
    soundRef.current?.unlock();
    setShopState((prev) => {
      const result = purchaseOrEquipCosmetic(prev, itemId);
      if (result.action === 'insufficient') {
        return prev;
      }
      saveShopState(result.next);
      if (result.action === 'purchased') {
        soundRef.current?.playVictoryFanfare();
      } else {
        soundRef.current?.playWhistle();
      }
      return result.next;
    });
  }, []);

  const handleBuyDirectShopItem = useCallback((itemId: CosmeticId) => {
    soundRef.current?.unlock();
    setShopState((prev) => {
      const result = purchaseDirectShopItem(prev, itemId);
      if (result.action === 'insufficient') {
        return prev;
      }
      saveShopState(result.next);
      if (result.action === 'purchased') {
        soundRef.current?.playVictoryFanfare();
      } else {
        soundRef.current?.playWhistle();
      }
      return result.next;
    });
  }, []);

  const handleUnlockShopCode = useCallback(() => {
    setShopCodeUnlocked(true);
    saveShopCodeUnlocked(true);
    soundRef.current?.playVictoryFanfare();
  }, []);

  const handleSpinLottery = useCallback((pool: LotteryPoolType): LotteryPullResult[] | null => {
    soundRef.current?.unlock();
    const result = spinLottery(shopStateRef.current, pool, 1);
    if (!result.ok) return null;
    saveShopState(result.next);
    shopStateRef.current = result.next;
    setShopState(result.next);
    const hasBigPull = result.pulls.some(
      (p) => p.rarity === 'mythic' || p.rarity === 'legendary' || p.rarity === 'epic',
    );
    if (hasBigPull) {
      soundRef.current?.playVictoryFanfare();
    } else {
      soundRef.current?.playWhistle();
    }
    return result.pulls;
  }, []);

  // Mount 3D Three.js BasketballScene and input listeners ONCE
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    document.body.dataset.state = phaseRef.current;
    const sound = new SoundEngine();
    soundRef.current = sound;
    const renderer = new BasketballScene(container);
    sceneRef.current = renderer;
    renderer.setQuality(qualityRef.current);
    renderer.setCameraMode(cameraModeRef.current);
    renderer.applyCosmetics(equippedRef.current);

    const resizeObserver = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect) {
        renderer.resize(rect.width, rect.height);
      }
    });
    resizeObserver.observe(container);

    const onKeyDown = (e: KeyboardEvent) => {
      const code = e.code;

      // Ignore global game hotkeys when typing in an input (e.g. Shop Code 0821)
      if (
        document.activeElement instanceof HTMLInputElement ||
        document.activeElement instanceof HTMLTextAreaElement
      ) {
        if (code === 'Escape' && shopOpenRef.current) {
          shopOpenRef.current = false;
          setShopOpen(false);
        }
        return;
      }

      if (shopOpenRef.current || twoPlayerSelectOpenRef.current) {
        if (code === 'Escape') {
          shopOpenRef.current = false;
          twoPlayerSelectOpenRef.current = false;
          setShopOpen(false);
          setTwoPlayerSelectOpen(false);
        }
        return;
      }

      if (storyMapOpenRef.current || storyDialogueOpenRef.current || dungeonOpenRef.current) {
        if (code === 'Escape' && storyMapOpenRef.current) {
          setStoryMapOpen(false);
        } else if (code === 'Escape' && dungeonOpenRef.current) {
          setDungeonOpen(false);
          sceneRef.current?.setPreviewArena(null);
        }
        return;
      }

      if (
        code === 'Space' ||
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight'
      ) {
        e.preventDefault();
      }

      sound.unlock();

      if (phaseRef.current === 'title') {
        if (code === 'Enter' || code === 'Space') {
          if (modeRef.current === '2p') {
            handleOpenTwoPlayerSelect();
          } else {
            startNewMatch();
          }
        }
        return;
      }

      if (code === 'KeyM') {
        setMuted(sound.toggleMute());
        return;
      }

      if (code === 'KeyP' || code === 'Escape') {
        if (phaseRef.current === 'playing') {
          handlePause();
        } else if (phaseRef.current === 'paused') {
          handleResume();
        }
        return;
      }

      if (code === 'KeyR' && (phaseRef.current === 'playing' || phaseRef.current === 'paused')) {
        handleRestartCurrentMatch();
        return;
      }

      if (phaseRef.current === 'gameover' && (code === 'Enter' || code === 'Space')) {
        handleRestartCurrentMatch();
        return;
      }

      // Edge-triggered Skill Activation: S for P1 (and ArrowDown in 1P/Story/Dungeon/My Court), ArrowDown for P2 in 2P
      if (!e.repeat && phaseRef.current === 'playing') {
        const is2p = worldRef.current.mode === '2p';
        if (code === 'KeyS' || (!is2p && code === 'ArrowDown')) {
          skillTriggerQueueRef.current.blue = true;
        }
        if (is2p && code === 'ArrowDown') {
          skillTriggerQueueRef.current.red = true;
        }

        // Free Throw Space-Spam Distraction by the defending player
        const ft = worldRef.current.freeThrow;
        if (code === 'Space' && ft?.active && ft.stage === 'ready') {
          if (ft.shooterTeam === 'red') {
            distractTriggerQueueRef.current.blue = true;
          } else if (is2p && ft.shooterTeam === 'blue') {
            distractTriggerQueueRef.current.red = true;
          }
        }
      }

      keysHeldRef.current.add(code);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysHeldRef.current.delete(e.code);
    };

    const onWindowBlur = () => {
      clearInputs();
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        clearInputs();
      }
    };

    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onWindowBlur);
    document.addEventListener('visibilitychange', onVisibilityChange);

    const buildTeamInput = (team: 'blue' | 'red'): TeamInput => {
      const keys = keysHeldRef.current;
      const is1P = worldRef.current.mode !== '2p';

      let held = false;
      let leanDir: -1 | 0 | 1 = 0;

      if (team === 'blue') {
        const cpuShootingFt =
          worldRef.current.freeThrow?.active && worldRef.current.freeThrow.shooterTeam === 'red';
        held =
          keys.has('KeyW') ||
          (is1P && ((!cpuShootingFt && keys.has('Space')) || keys.has('ArrowUp'))) ||
          touchHeldRef.current.blue;

        const left = keys.has('KeyA') || (is1P && keys.has('ArrowLeft'));
        const right = keys.has('KeyD') || (is1P && keys.has('ArrowRight'));
        if (left && !right) leanDir = -1;
        else if (right && !left) leanDir = 1;
      } else {
        held = keys.has('ArrowUp') || touchHeldRef.current.red;
        const left = keys.has('ArrowLeft');
        const right = keys.has('ArrowRight');
        if (left && !right) leanDir = -1;
        else if (right && !left) leanDir = 1;
      }

      const prev = prevActionHeldRef.current[team];
      prevActionHeldRef.current[team] = held;

      const skillJustPressed = skillTriggerQueueRef.current[team];
      skillTriggerQueueRef.current[team] = false;

      const distractJustPressed = distractTriggerQueueRef.current[team];
      distractTriggerQueueRef.current[team] = false;

      return {
        actionHeld: held,
        actionJustPressed: held && !prev,
        actionJustReleased: !held && prev,
        leanDir,
        skillJustPressed,
        distractJustPressed,
      };
    };

    const afterDraw = (fn: () => void) =>
      renderer.isSoftwareGl ? window.setTimeout(fn, 0) : requestAnimationFrame(fn);

    let lastHudKey = '';
    let lastTime = performance.now();
    let frameHandle = 0;
    let disposed = false;

    const tick = () => {
      if (disposed) return;

      const now = performance.now();
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

      const currentPhase = phaseRef.current;
      const world = worldRef.current;

      if (currentPhase === 'title') {
        const blueAi = computeAiTeamInput(world, 'blue', dt);
        const redAi = computeAiTeamInput(world, 'red', dt);
        stepWorld(world, dt, blueAi, redAi);
        renderer.handlePhysicsEvents(world.events, world);
        if (world.winner !== null && world.matchEndReady) {
          worldRef.current = createWorld({
            mode: modeRef.current,
            difficulty: difficultyRef.current,
            courtSize: courtSizeRef.current,
            activeCharacterId: equippedRef.current.character,
            p2CharacterId: p2CharacterIdRef.current,
            activeDunkAnim: equippedRef.current.dunk,
            activeEffectId: equippedRef.current.effect,
            activeFinishingId: equippedRef.current.finishing,
            chaosEnabled: chaosRef.current,
            shotMeterEnabled: shotMeterEnabledRef.current,
            skillsEnabled: skillsEnabledRef.current,
            finishingEffectsEnabled: finishingEffectsEnabledRef.current,
            targetScore: targetScoreRef.current,
          });
        }
      } else if (currentPhase === 'playing') {
        const blueInput = buildTeamInput('blue');
        const redInput: TeamInput =
          world.mode === 'my_court'
            ? { actionHeld: false, actionJustPressed: false, actionJustReleased: false, leanDir: 0 }
            : world.mode === '2p'
              ? buildTeamInput('red')
              : computeAiTeamInput(world, 'red', dt);

        stepWorld(world, dt, blueInput, redInput);
        sound.playEvents(world.events);
        renderer.handlePhysicsEvents(world.events, world);

        // Record career stats, coins, Story progress & Dungeon loot on match win
        if (world.winner !== null && !recordedWinRef.current) {
          recordedWinRef.current = true;
          const playerWon = world.winner === 'blue';

          if (world.mode === '1p' || world.mode === 'story' || world.mode === 'dungeon') {
            const updatedStats = recordMatchStats(
              loadCareerStats(),
              playerWon,
              world.matchStats,
            );
            saveCareerStats(updatedStats);
            setStats(updatedStats);
          }

          if (world.mode === '1p') {
            if (world.coinsEarnedThisMatch > 0) {
              const updatedShop = awardCoins(loadShopState(), world.coinsEarnedThisMatch);
              saveShopState(updatedShop);
              shopStateRef.current = updatedShop;
              setShopState(updatedShop);
            }
          } else if (world.mode === 'story' && playerWon && activeStoryStageRef.current) {
            const stage = activeStoryStageRef.current;
            const prevProg = storyProgressRef.current;
            const firstClear = !prevProg.clearedStageIds.includes(stage.id);
            const coinsAwarded = firstClear ? stage.firstClearCoins : stage.repeatCoins;

            const nextProg = recordStoryStageClear(prevProg, stage.id);
            saveStoryProgress(nextProg);
            storyProgressRef.current = nextProg;
            setStoryProgress(nextProg);

            let nextShop = awardCoins(loadShopState(), coinsAwarded);
            const bossDropRolled = stage.bossDropChance > 0;
            let bossDropWon = false;
            let bossDuplicateRefund = 0;

            if (bossDropRolled && Math.random() < stage.bossDropChance) {
              bossDropWon = true;
              const grant = grantCosmeticOrRefund(nextShop, stage.rivalId);
              nextShop = grant.next;
              bossDuplicateRefund = grant.refundCoins;
            }

            saveShopState(nextShop);
            shopStateRef.current = nextShop;
            setShopState(nextShop);

            setStoryOutcome({
              stageId: stage.id,
              stageTitle: stage.title,
              firstClear,
              coinsAwarded,
              bossDropRolled,
              bossDropWon,
              bossCharId: bossDropRolled ? stage.rivalId : null,
              bossDuplicateRefund,
            });
          } else if (world.mode === 'dungeon' && playerWon && activeDungeonFloorRef.current) {
            const clearedFloor = activeDungeonFloorRef.current;
            const curShop = loadShopState();
            const loot = rollDungeonReward(clearedFloor, curShop.ownedIds);
            let nextShop = awardCoins(curShop, loot.coins);
            if (loot.itemId) {
              const grant = grantCosmeticOrRefund(nextShop, loot.itemId);
              nextShop = grant.next;
            }
            saveShopState(nextShop);
            shopStateRef.current = nextShop;
            setShopState(nextShop);

            const prevD = dungeonProgressRef.current;
            const nextD: DungeonProgress = {
              bestFloor: Math.max(prevD.bestFloor, clearedFloor),
              totalFloorsCleared: prevD.totalFloorsCleared + 1,
            };
            saveDungeonProgress(nextD);
            dungeonProgressRef.current = nextD;
            setDungeonProgress(nextD);

            setDungeonLoot(loot);
            setDungeonFloor(clearedFloor + 1);
          }
        }

        // Wait for the 1.55s dramatic post-match slow-mo finale to finish BEFORE showing Victory/Defeat modal
        if (world.winner !== null && world.matchEndReady && !matchEndModalShownRef.current) {
          matchEndModalShownRef.current = true;
          if (world.mode === 'dungeon' && world.winner === 'blue') {
            sound.playVictoryFanfare();
            syncBodyState('title');
            sceneRef.current?.setPreviewArena('dungeon');
            setDungeonOpen(true);
          } else {
            if (world.mode !== '2p') {
              if (world.winner === 'blue') sound.playVictoryFanfare();
              else sound.playDefeatSting();
            } else {
              sound.playVictoryFanfare();
            }
            syncBodyState('gameover');
          }
        }

        const blueP = world.players.find((p) => p.team === 'blue');
        const redP = world.players.find((p) => p.team === 'red');
        const abCheck = blueP
          ? canActivateCharacterAbility(world, blueP)
          : { ready: false, reason: null };
        const p2AbCheck = redP
          ? canActivateCharacterAbility(world, redP)
          : { ready: false, reason: null };
        const bannerKey = world.banner ? `${world.banner.title}|${world.banner.subtitle}` : '';
        const contestKey = world.contestFeedback
          ? `${world.contestFeedback.perspective}|${Math.round(world.contestFeedback.percent)}|${Math.round(world.contestFeedback.defenderX * 8)}|${Math.round(world.contestFeedback.defenderY * 8)}`
          : '';
        const meterKey = world.shotMeter.active
          ? `1|${Math.round(world.shotMeter.progress * 100)}|${world.shotMeter.isDecaying ? 1 : 0}|${Math.round(world.shotMeter.sweetStart * 40)}|${Math.round(world.shotMeter.shooterX * 8)}|${Math.round(world.shotMeter.shooterY * 8)}`
          : `0|${world.shotMeter.lastGrade ?? ''}`;
        const ftKey = world.freeThrow?.active
          ? `${world.freeThrow.stage}|${Math.round(world.freeThrow.meterPos * 50)}|${Math.round(world.freeThrow.timeLeft * 10)}|${Math.round(world.freeThrow.distractionMeter * 40)}|${Math.round(world.freeThrow.distractShake * 20)}|${world.freeThrow.resultText ?? ''}`
          : '';
        const replayKey = world.andOneReplay?.active
          ? `1|${Math.floor(world.andOneReplay.elapsed * 20)}`
          : '0';
        const abilityCamKey = world.abilityCamera?.active
          ? `1|${world.abilityCamera.characterId}`
          : '0';
        const postUpKey = blueP?.isPostingUp && blueP.hasBall ? '1' : '0';
        const posterKey = world.posterizer?.active ? `1|${world.posterizer.phase}` : '0';
        const comicKey = world.comicCallout
          ? `${world.comicCallout.text}|${world.comicCallout.variant}`
          : '';
        const skillKey = `${world.skillsEnabled}|${world.activeCharacterId}|${world.p2CharacterId}|${Math.round((blueP?.abilityCooldown ?? 0) * 10)}|${Math.round((blueP?.abilityActiveTimer ?? 0) * 10)}|${abCheck.ready ? 1 : 0}|${abCheck.reason ?? ''}|${Math.round((redP?.abilityCooldown ?? 0) * 10)}|${p2AbCheck.ready ? 1 : 0}|${world.slomoTimer > 0 ? 1 : 0}|${world.finishingEffectsEnabled}|${world.matchEndReady}|${Math.ceil(world.inboundCountdownTimer * 10)}|${world.inboundTeam ?? ''}`;
        const hudKey = `${phaseRef.current}|${world.mode}|${world.difficulty}|${world.courtSize}|${world.targetScore}|${world.shotMeterEnabled}|${world.blueScore}|${world.redScore}|${world.roundNumber}|${world.arena.id}|${world.modifier.id}|${bannerKey}|${contestKey}|${meterKey}|${ftKey}|${replayKey}|${abilityCamKey}|${postUpKey}|${posterKey}|${comicKey}|${skillKey}|${world.winner ?? ''}|${world.coinsEarnedThisMatch}|${world.matchStats.blocks}|${world.matchStats.steals}|${world.matchStats.shotsAttempted}`;
        if (hudKey !== lastHudKey) {
          lastHudKey = hudKey;
          setHud(
            makeHudSnapshot(
              world,
              phaseRef.current,
              renderer,
              activeStoryStageRef.current?.title,
              activeDungeonFloorRef.current ?? undefined,
            ),
          );
        }
      } else if (currentPhase === 'gameover') {
        stepWorld(
          world,
          dt,
          { actionHeld: false, actionJustPressed: false, actionJustReleased: false, leanDir: 0 },
          { actionHeld: false, actionJustPressed: false, actionJustReleased: false, leanDir: 0 },
        );
      }

      const isTitleOrPreview = currentPhase === 'title' || storyDialogueOpenRef.current;
      renderer.syncAndRender(worldRef.current, dt, isTitleOrPreview);
      frameHandle = afterDraw(tick);
    };

    frameHandle = afterDraw(tick);

    return () => {
      disposed = true;
      sceneRef.current = null;
      if (renderer.isSoftwareGl) {
        window.clearTimeout(frameHandle);
      } else {
        cancelAnimationFrame(frameHandle);
      }
      resizeObserver.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onWindowBlur);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      renderer.dispose();
    };
  }, [
    clearInputs,
    handleOpenTwoPlayerSelect,
    handlePause,
    handleRestartCurrentMatch,
    handleResume,
    startNewMatch,
    syncBodyState,
  ]);

  const handleTouchTeamDown = useCallback((team: 'blue' | 'red') => {
    soundRef.current?.unlock();
    touchHeldRef.current[team] = true;
  }, []);

  const handleTouchTeamUp = useCallback((team: 'blue' | 'red') => {
    touchHeldRef.current[team] = false;
  }, []);

  const anyMenuOverlayOpen =
    shopOpen || twoPlayerSelectOpen || storyMapOpen || storyDialogueStage !== null || dungeonOpen;

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#05070c]">
      {/* Isolated 3D WebGL canvas container, never torn down by HUD updates */}
      <div
        ref={mountRef}
        data-testid="game-canvas-container"
        className="pixel-canvas fixed inset-0 h-full w-full"
        onPointerDown={(e) => {
          if (phase !== 'playing' || shopOpen) return;
          soundRef.current?.unlock();
          const rect = e.currentTarget.getBoundingClientRect();
          const isRightHalf = e.clientX > rect.left + rect.width * 0.5;
          if (mode === '2p' && isRightHalf) {
            touchHeldRef.current.red = true;
          } else {
            touchHeldRef.current.blue = true;
          }
        }}
        onPointerUp={() => {
          touchHeldRef.current.blue = false;
          touchHeldRef.current.red = false;
        }}
        onPointerCancel={() => {
          touchHeldRef.current.blue = false;
          touchHeldRef.current.red = false;
        }}
      />

      {phase === 'title' && !anyMenuOverlayOpen && (
        <TitleOverlay
          mode={mode}
          difficulty={difficulty}
          courtSize={courtSize}
          targetScore={targetScore}
          cameraMode={cameraMode}
          chaosEnabled={chaosEnabled}
          shotMeterEnabled={shotMeterEnabled}
          skillsEnabled={skillsEnabled}
          quality={quality}
          coins={shopState.coins}
          stats={stats}
          onSelectMode={handleSelectMode}
          onSelectDifficulty={handleSelectDifficulty}
          onSelectCourtSize={handleSelectCourtSize}
          onSelectTargetScore={handleSelectTargetScore}
          onSelectCameraMode={handleSelectCameraMode}
          onToggleChaos={handleToggleChaos}
          onToggleShotMeter={handleToggleShotMeter}
          onToggleSkills={handleToggleSkills}
          onSelectQuality={handleSelectQuality}
          onOpenShop={() => openShopModal('featured_shop')}
          onOpenInventory={() => openShopModal('inventory')}
          onOpenStory={handleOpenStoryMap}
          onOpenDungeon={handleOpenDungeonHub}
          onStart={handleStartFromTitle}
          onStartTwoPlayer={handleOpenTwoPlayerSelect}
          onStartMyCourt={handleStartMyCourt}
        />
      )}

      {storyMapOpen && !shopOpen && (
        <StoryMapView
          progress={storyProgress}
          shop={shopState}
          onSelectStagePlay={handleSelectStoryStagePlay}
          onEnterShopNode={handleEnterStoryShopNode}
          onOpenInventory={() => openShopModal('inventory')}
          onBack={() => {
            setStoryMapOpen(false);
            sceneRef.current?.setPreviewArena(null);
          }}
        />
      )}

      {storyDialogueStage && !shopOpen && (
        <StoryDialogueModal
          stage={storyDialogueStage}
          shop={shopState}
          onStartBattle={handleLaunchStoryBattle}
          onBackToMap={() => {
            setStoryDialogueStage(null);
            sceneRef.current?.setPreviewArena(null);
            setStoryMapOpen(true);
          }}
        />
      )}

      {dungeonOpen && !shopOpen && (
        <DungeonView
          currentFloor={dungeonFloor}
          progress={dungeonProgress}
          shop={shopState}
          victoryLoot={dungeonLoot}
          onStartFloor={handleStartDungeonFloor}
          onResetRun={() => {
            setDungeonLoot(null);
            setDungeonFloor(1);
          }}
          onEquipLootItem={(item) => handlePurchaseOrEquip(item.id)}
          onBack={() => {
            setDungeonOpen(false);
            setDungeonLoot(null);
            sceneRef.current?.setPreviewArena(null);
          }}
        />
      )}

      {phase !== 'title' && (
        <HudOverlay
          hud={hud}
          muted={muted}
          onToggleMute={handleToggleMute}
          onPause={handlePause}
          onRestart={handleRestartCurrentMatch}
          onTriggerSkill={handleTriggerSkill}
          onToggleFinishingFx={handleToggleFinishingFx}
          onTouchTeamDown={handleTouchTeamDown}
          onTouchTeamUp={handleTouchTeamUp}
        />
      )}

      {(phase === 'paused' || phase === 'gameover') && !shopOpen && (
        <StatusModal
          hud={hud}
          stats={stats}
          coins={shopState.coins}
          targetScore={targetScore}
          cameraMode={cameraMode}
          shotMeterEnabled={shotMeterEnabled}
          skillsEnabled={skillsEnabled}
          quality={quality}
          storyOutcome={storyOutcome}
          onSelectTargetScore={handleSelectTargetScore}
          onSelectCameraMode={handleSelectCameraMode}
          onToggleShotMeter={handleToggleShotMeter}
          onToggleSkills={handleToggleSkills}
          onSelectQuality={handleSelectQuality}
          onResume={handleResume}
          onRestart={handleRestartCurrentMatch}
          onOpenShop={() => openShopModal('featured_shop')}
          onReturnStoryMap={handleOpenStoryMap}
          onReturnDungeon={handleOpenDungeonHub}
          onReturnTitle={handleReturnTitle}
        />
      )}

      {twoPlayerSelectOpen && (
        <TwoPlayerSelectModal
          shop={shopState}
          initialP1={shopState.equipped.character}
          initialP2={p2CharacterId}
          onConfirm={handleConfirmTwoPlayer}
          onCancel={() => {
            twoPlayerSelectOpenRef.current = false;
            setTwoPlayerSelectOpen(false);
          }}
        />
      )}

      <ShopModal
        open={shopOpen}
        initialView={shopInitialMode}
        shop={shopState}
        shopCodeUnlocked={shopCodeUnlocked}
        shopTitle={storyShopTitle}
        onUnlockShopCode={handleUnlockShopCode}
        onBuyDirect={(item) => handleBuyDirectShopItem(item.id)}
        onBuyOrEquip={(item) => handlePurchaseOrEquip(item.id)}
        onSpinLottery={handleSpinLottery}
        onOpenInventory={() => setShopInitialMode('inventory')}
        onClose={() => setShopOpen(false)}
      />
    </main>
  );
}
