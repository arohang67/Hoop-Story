import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { getCharacterById } from './characters';
import { ARENAS } from './modifiers';
import {
  computeShotVelocity,
  COURT_HALF_WIDTH,
  getPlayerHandPosition,
  PLAYER_BASE_ARM_LEN,
  PLAYER_BASE_HEAD_RADIUS,
  RIM_OPENING_RADIUS,
} from './physics';
import {
  createImpactBurstTexture,
  createPixelArenaBackdrop,
  createSunlitGymBackdropTexture,
} from './pixelArt';
import {
  createBasketballTextures,
  createContactShadowTexture,
  createCourtTexture,
  createPixelFaceTexture,
  createPixelJerseyTexture,
  createSkyGradientTexture,
  createStarSkinJerseyTexture,
  resolveBallTextureKey,
} from './textures';
import {
  createGlowingTrailMaterial,
  createPlayerAuraMaterial,
  createShockwaveBurstMaterial,
  createVortexPlasmaMaterial,
} from './vfxShaders';
import type {
  ArenaId,
  CameraMode,
  CharacterId,
  EffectCosmeticId,
  FinishingEffectId,
  GraphicsQuality,
  HeadgearCosmeticId,
  HoopState,
  PhysicsEvent,
  PhysicsWorld,
  PlayerCosmetics,
  RagdollPlayer,
  SneakerCosmeticId,
  TrailCosmeticId,
} from './types';

const EFFECT_PALETTES: Record<
  EffectCosmeticId,
  {
    block: [number, number, number];
    steal: [number, number, number];
    green: [number, number, number];
    poster: [number, number, number];
  }
> = {
  fx_classic: {
    block: [0xf97316, 0xfde047, 0xffffff],
    steal: [0x38bdf8, 0xc084fc, 0xffffff],
    green: [0x22c55e, 0x86efac, 0xffffff],
    poster: [0xf97316, 0xfacc15, 0xef4444],
  },
  fx_electric: {
    block: [0x22d3ee, 0x3b82f6, 0xffffff],
    steal: [0x06b6d4, 0xa855f7, 0xe0f2fe],
    green: [0x34d399, 0x22d3ee, 0xffffff],
    poster: [0x38bdf8, 0xc084fc, 0xffffff],
  },
  fx_inferno: {
    block: [0xef4444, 0xf97316, 0xfef08a],
    steal: [0xf97316, 0xf43f5e, 0xfde047],
    green: [0xf59e0b, 0xfef08a, 0xef4444],
    poster: [0xdc2626, 0xf97316, 0xfef08a],
  },
  fx_cosmic: {
    block: [0x8b5cf6, 0xf472b6, 0x38bdf8],
    steal: [0xa855f7, 0xec4899, 0xe0e7ff],
    green: [0xc084fc, 0x38bdf8, 0xf472b6],
    poster: [0x7c3aed, 0xf472b6, 0xfef08a],
  },
  fx_gold_crown: {
    block: [0xf59e0b, 0xfef08a, 0xffffff],
    steal: [0xeab308, 0xfde68a, 0xffffff],
    green: [0xfacc15, 0x4ade80, 0xffffff],
    poster: [0xf59e0b, 0xfef08a, 0xffffff],
  },
};

const TRAIL_PALETTES: Record<TrailCosmeticId, number[]> = {
  trail_emerald: [0x22c55e, 0x4ade80, 0x86efac, 0xffffff],
  trail_flame: [0xef4444, 0xf97316, 0xfacc15, 0xfef9c3],
  trail_lightning: [0x0284c7, 0x22d3ee, 0xc084fc, 0xffffff],
  trail_rainbow: [0xef4444, 0xf97316, 0xfacc15, 0x22c55e, 0x38bdf8, 0xa855f7, 0xec4899],
  trail_stardust: [0xd97706, 0xf59e0b, 0xfde047, 0xffffff],
};

const GREEN_TRAIL_NODES = 18;

interface PlayerRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headPivot: THREE.Group;
  shootArmPivot: THREE.Group;
  shootForearmGroup: THREE.Group;
  offArmPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  shadowDisc: THREE.Mesh;
  activeRing: THREE.Mesh;
  jerseyMat: THREE.MeshStandardMaterial;
  shortsMat: THREE.MeshStandardMaterial;
  skinMat: THREE.MeshStandardMaterial;
  faceMat: THREE.MeshStandardMaterial;
  hairMat: THREE.MeshStandardMaterial;
  bandMat: THREE.MeshStandardMaterial;
  sneakerMat: THREE.MeshStandardMaterial;
  baseHairMesh: THREE.Mesh;
  tallHairMesh: THREE.Mesh;
  beardMesh: THREE.Mesh;
  goateeMesh: THREE.Mesh;
  heightScale: number;
  widthScale: number;
  headgearGroups: Record<HeadgearCosmeticId, THREE.Group>;
  auraMesh: THREE.Mesh;
  auraMat: THREE.ShaderMaterial;
}

interface ArenaCrowdRig {
  torsoMesh: THREE.InstancedMesh;
  headMesh: THREE.InstancedMesh;
  armsMesh: THREE.InstancedMesh;
  positions: Array<{ x: number; y: number; z: number; phase: number; scale: number }>;
}

interface HoopRig {
  root: THREE.Group;
  boardAssembly: THREE.Group;
  rimPivot: THREE.Group;
  glassBoard: THREE.Mesh;
  shooterSquareGroup: THREE.Group;
  rimTorus: THREE.Mesh;
  shatteredFrameGroup: THREE.Group;
  brokenRimLeft: THREE.Mesh;
  brokenRimRight: THREE.Mesh;
  icicleRimGroup: THREE.Group;
  smokePlumeGroup: THREE.Group;
  glassMat: THREE.MeshStandardMaterial;
  rimMat: THREE.MeshStandardMaterial;
  iceEncaseMesh: THREE.Mesh;
  netGeometry: THREE.BufferGeometry;
  netLine: THREE.LineSegments;
}

interface AbilityVfxSlot {
  root: THREE.Group;
  ringA: THREE.Mesh;
  ringB: THREE.Mesh;
  beam: THREE.Mesh;
  ghostA: THREE.Mesh;
  ghostB: THREE.Mesh;
  cone: THREE.Mesh;
  reticle: THREE.Mesh;
  crack: THREE.Mesh;
  shield: THREE.Mesh;
  timer: number;
  maxTime: number;
  charId: CharacterId;
  facing: 1 | -1;
  originX: number;
  originY: number;
}

interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  color: THREE.Color;
}

interface ShockwaveSlot {
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  timer: number;
  maxTime: number;
  baseScale: number;
}

const MAX_PARTICLES = 180;
const AIM_DOT_COUNT = 10;

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _whiteCol = new THREE.Color(0xffffff);
const _projVec = new THREE.Vector3();

export function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class BasketballScene {
  public readonly isSoftwareGl: boolean;
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;

  private readonly keyLight: THREE.DirectionalLight;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly rimLight: THREE.DirectionalLight;

  private readonly courtMesh: THREE.Mesh;
  private readonly apronMesh: THREE.Mesh;
  private readonly courtMaterials: Record<ArenaId, THREE.MeshStandardMaterial>;
  private readonly skyMaterials: Record<ArenaId, THREE.CanvasTexture>;
  private readonly arenaGroups: Record<ArenaId, THREE.Group>;
  private readonly gymBackdropMesh: THREE.Mesh;
  private readonly gymFlashBulbs: THREE.Mesh[] = [];
  private readonly gymBanners: THREE.Mesh[] = [];
  private readonly gymLedLights: THREE.Mesh[] = [];
  private readonly gymWaveFans: THREE.InstancedMesh;
  private readonly gymWaveFanBaseY: number[] = [];
  private readonly gymWaveFanX: number[] = [];
  private readonly arenaCrowds: Partial<Record<ArenaId, ArenaCrowdRig>> = {};
  private readonly dungeonTorches: THREE.Mesh[] = [];
  private readonly parallaxMidLayers: Partial<Record<ArenaId, THREE.Mesh>> = {};
  private readonly parallaxCloudLayers: Partial<Record<ArenaId, THREE.Mesh[]>> = {};
  private readonly iceSnowMesh: THREE.InstancedMesh;
  private readonly beachWaves: THREE.Mesh[] = [];
  private readonly beachGulls: THREE.Group[] = [];
  private readonly blockImpactGroup: THREE.Group;
  private readonly blockImpactCore: THREE.Mesh;
  private readonly blockImpactRing: THREE.Mesh;
  private readonly blockImpactSparks: THREE.Mesh[] = [];
  private blockImpactTimer = 0;
  private blockImpactMaxTime = 0.26;
  private blockImpactScaleMult = 1.0;
  private readonly stealImpactGroup: THREE.Group;
  private readonly stealImpactCore: THREE.Mesh;
  private readonly stealImpactRing: THREE.Mesh;
  private readonly stealImpactSparks: THREE.Mesh[] = [];
  private stealImpactTimer = 0;
  private stealImpactMaxTime = 0.22;

  // Crazy Hoop Finishing Effects (6 Roblox 2D Basketball style score effects!)
  private readonly finishingFxGroup: THREE.Group;
  private readonly finFlamePillars: THREE.Mesh[] = [];
  private readonly finLightningBolts: THREE.Mesh[] = [];
  private readonly finShockRing: THREE.Mesh;
  private readonly finVortexCore: THREE.Mesh;
  private readonly finVortexRing: THREE.Mesh;
  private readonly finIceSpikes: THREE.Mesh[] = [];
  private readonly finSpotlightLeft: THREE.Mesh;
  private readonly finSpotlightRight: THREE.Mesh;
  private readonly finDragonPillar: THREE.Mesh;
  private readonly finDragonRings: THREE.Mesh[] = [];
  private readonly finDragonHeadGroup: THREE.Group;
  private readonly finDragonFireCone: THREE.Mesh;
  private readonly finSmokePuffs: THREE.Mesh[] = [];
  private readonly finFireworkBursts: THREE.Mesh[] = [];
  private readonly finPlasmaDisk: THREE.Mesh;
  private readonly finPlasmaMat: THREE.ShaderMaterial;
  private readonly shockwavePool: ShockwaveSlot[] = [];
  private shockwaveCursor = 0;
  private readonly abilityVfxPool: AbilityVfxSlot[] = [];
  private abilityVfxCursor = 0;
  private readonly ftStageGroup: THREE.Group;
  private readonly ftHalfCourtSlab: THREE.Mesh;
  private readonly ftLineBar: THREE.Mesh;
  private readonly ftKeyFill: THREE.Mesh;
  private readonly ftLaneTop: THREE.Mesh;
  private readonly ftLaneBot: THREE.Mesh;
  private finishingFxTimer = 0;
  private finishingFxDuration = 1.65;
  private finishingFxActiveId: FinishingEffectId = 'fin_rim_inferno';
  private finishingFxHoopSide: -1 | 1 = 1;
  private finishingFxShattered = false;
  private finishingFxX = 0;
  private finishingFxY = 3.55;

  private crowdCheerTimer = 0;
  private currentCourtHalfWidth = COURT_HALF_WIDTH;

  private readonly ballMesh: THREE.Mesh;
  private readonly ballMat: THREE.MeshStandardMaterial;
  private readonly ballShadow: THREE.Mesh;
  private readonly ballTextures: ReturnType<typeof createBasketballTextures>;

  private readonly jerseyTextures: Record<'cpu_white' | 'cpu_red', THREE.CanvasTexture>;
  private readonly starJerseyTextures: Map<CharacterId, THREE.CanvasTexture> = new Map();
  private readonly starFaceTextures: Map<string, THREE.CanvasTexture> = new Map();
  private readonly playerRigs: Map<string, PlayerRig> = new Map();
  private readonly hoopRigs: [HoopRig, HoopRig];

  private readonly particleMesh: THREE.InstancedMesh;
  private readonly particles: ParticleSlot[] = [];
  private particleCursor = 0;

  private readonly aimDotMesh: THREE.InstancedMesh;
  private readonly greenTrailOuterMesh: THREE.Mesh;
  private readonly greenTrailOuterGeo: THREE.BufferGeometry;
  private readonly greenTrailOuterMat: THREE.ShaderMaterial;
  private readonly greenTrailCoreMesh: THREE.Mesh;
  private readonly greenTrailCoreGeo: THREE.BufferGeometry;
  private readonly greenTrailCoreMat: THREE.ShaderMaterial;

  private quality: GraphicsQuality = 'medium';
  private cameraMode: CameraMode = 'broadcast';
  private previewArenaId: ArenaId | null = null;
  private particleBudgetMult = 0.72;
  private activeP2CharacterId: CharacterId | null = null;
  private currentArenaId: ArenaId = 'gym';
  private equippedCosmetics: PlayerCosmetics = {
    character: 'char_custom',
    finishing: 'fin_rim_inferno',
    headgear: 'headband',
    ball: 'classic_90s',
    sneaker: 'retro_white',
    dunk: 'basic_slam',
    effect: 'fx_classic',
    trail: 'trail_emerald',
  };
  private camX = 0;
  private camY = 3.55;
  private camZ = 22.6;
  private lookX = 0;
  private lookY = 2.65;
  private contextLost = false;

  private readonly onContextLostBound: (e: Event) => void;
  private readonly onContextRestoredBound: () => void;

  constructor(container: HTMLElement) {
    this.isSoftwareGl = detectSoftwareWebGL();

    this.renderer = new THREE.WebGLRenderer({
      antialias: false, // Crisp 16-bit pixel edge aesthetic!
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.setPixelRatio(1); // Crisp retro pixel density
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.BasicShadowMap;

    const width = container.clientWidth || window.innerWidth || 1280;
    const height = container.clientHeight || window.innerHeight || 720;
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(31, width / height, 0.5, 160);
    this.camera.position.set(this.camX, this.camY, this.camZ);
    this.camera.lookAt(this.lookX, this.lookY, 0);

    // Warm/cool 3-point arcade stadium lighting rig
    this.hemiLight = new THREE.HemisphereLight(0xfff4dc, 0x5c3a1a, 1.05);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff4df, 2.2);
    this.keyLight.position.set(5, 14, 12);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 38;
    this.keyLight.shadow.camera.left = -11;
    this.keyLight.shadow.camera.right = 11;
    this.keyLight.shadow.camera.top = 10;
    this.keyLight.shadow.camera.bottom = -4;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0x93c5fd, 0.55);
    this.rimLight.position.set(-8, 10, -10);
    this.scene.add(this.rimLight);

    // Pre-generate crisp 16-bit pixel-art court & sky textures
    this.courtMaterials = {} as Record<ArenaId, THREE.MeshStandardMaterial>;
    this.skyMaterials = {} as Record<ArenaId, THREE.CanvasTexture>;
    const arenaIds: ArenaId[] = ['gym', 'rooftop', 'ice', 'beach', 'lunar', 'dungeon'];
    for (const id of arenaIds) {
      const cfg = ARENAS[id];
      const tex = createCourtTexture(id);
      this.courtMaterials[id] = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: tex.map,
        bumpMap: tex.bumpMap,
        bumpScale: id === 'ice' ? 0.008 : 0.018,
        roughness: id === 'ice' ? 0.16 : id === 'gym' ? 0.24 : id === 'dungeon' ? 0.62 : 0.74,
        metalness: id === 'gym' ? 0.06 : 0.02,
      });
      this.skyMaterials[id] = createSkyGradientTexture(cfg.skyTopHex, cfg.skyBottomHex);
    }

    // Main court deck slab (flush at y = 0)
    const courtGeo = new THREE.BoxGeometry(COURT_HALF_WIDTH * 2 + 2.2, 0.4, 9.2);
    this.courtMesh = new THREE.Mesh(courtGeo, this.courtMaterials.gym);
    this.courtMesh.position.set(0, -0.2, 0);
    this.courtMesh.receiveShadow = true;
    this.scene.add(this.courtMesh);

    // Grounded dark hardwood-espresso sideline foundation below court floor (no sky peeking underneath!)
    this.apronMesh = new THREE.Mesh(
      new THREE.BoxGeometry(COURT_HALF_WIDTH * 2 + 14.0, 5.4, 16.0),
      new THREE.MeshStandardMaterial({ color: 0x221710, roughness: 0.92 }),
    );
    this.apronMesh.position.set(0, -2.76, 0);
    this.scene.add(this.apronMesh);

    // Build all 6 animated 3D arenas + visible cheering 3D crowds on EVERY map!
    const gymBuild = this.build16BitGymEnvironment();
    this.gymBackdropMesh = gymBuild.backdropMesh;
    this.gymWaveFans = gymBuild.waveFans;

    const rooftopGroup = this.buildPixelArtArenaEnvironment('rooftop');
    const iceBuild = this.buildIceEnvironment();
    this.iceSnowMesh = iceBuild.snowMesh;
    const beachGroup = this.buildBeachEnvironment();
    const lunarGroup = this.buildPixelArtArenaEnvironment('lunar');
    const dungeonGroup = this.buildDungeonEnvironment();

    this.arenaGroups = {
      gym: gymBuild.group,
      rooftop: rooftopGroup,
      ice: iceBuild.group,
      beach: beachGroup,
      lunar: lunarGroup,
      dungeon: dungeonGroup,
    };
    for (const id of arenaIds) {
      this.arenaGroups[id].visible = id === 'gym';
      this.scene.add(this.arenaGroups[id]);
    }

    // Calmer, crisper Starburst Impact VFX for Shot BLOCKS & STEALS (never obscures the player!)
    const blockVfx = this.buildImpactVfx('orange');
    this.blockImpactGroup = blockVfx.group;
    this.blockImpactCore = blockVfx.core;
    this.blockImpactRing = blockVfx.ring;
    this.blockImpactSparks.push(...blockVfx.sparks);
    this.scene.add(this.blockImpactGroup);

    const stealVfx = this.buildImpactVfx('blue');
    this.stealImpactGroup = stealVfx.group;
    this.stealImpactCore = stealVfx.core;
    this.stealImpactRing = stealVfx.ring;
    this.stealImpactSparks.push(...stealVfx.sparks);
    this.scene.add(this.stealImpactGroup);

    // 6 Hoop-Destroying Finishing Effects rig (renders directly on the scoring hoop)
    const finBuild = this.buildFinishingFxRig();
    this.finishingFxGroup = finBuild.group;
    this.finFlamePillars.push(...finBuild.flamePillars);
    this.finLightningBolts.push(...finBuild.lightningBolts);
    this.finShockRing = finBuild.shockRing;
    this.finVortexCore = finBuild.vortexCore;
    this.finVortexRing = finBuild.vortexRing;
    this.finIceSpikes.push(...finBuild.iceSpikes);
    this.finSpotlightLeft = finBuild.spotLeft;
    this.finSpotlightRight = finBuild.spotRight;
    this.finDragonPillar = finBuild.dragonPillar;
    this.finDragonRings.push(...finBuild.dragonRings);
    this.finDragonHeadGroup = finBuild.dragonHeadGroup;
    this.finDragonFireCone = finBuild.dragonFireCone;
    this.finSmokePuffs.push(...finBuild.smokePuffs);
    this.finFireworkBursts.push(...finBuild.fireworkBursts);
    this.finPlasmaMat = createVortexPlasmaMaterial(0xfef08a, 0xf97316);
    this.finPlasmaDisk = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.6), this.finPlasmaMat);
    this.finPlasmaDisk.position.set(0, 0.25, -0.18);
    this.finPlasmaDisk.renderOrder = 14;
    this.finPlasmaDisk.visible = false;
    this.finishingFxGroup.add(this.finPlasmaDisk);
    this.scene.add(this.finishingFxGroup);

    // Pool of 4 additive GLSL procedural starburst shockwave bursts
    const shockGeo = new THREE.PlaneGeometry(2.6, 2.6);
    for (let i = 0; i < 4; i++) {
      const mat = createShockwaveBurstMaterial(0xf97316, 0xfacc15, 14.0);
      const mesh = new THREE.Mesh(shockGeo, mat);
      mesh.visible = false;
      mesh.renderOrder = 22;
      this.scene.add(mesh);
      this.shockwavePool.push({ mesh, mat, timer: 0, maxTime: 0.35, baseScale: 1.0 });
    }

    // Pool of 2 bespoke Character Signature Ability 3D VFX rigs (supports 1P and 2P simultaneously)
    for (let i = 0; i < 2; i++) {
      const slot = this.buildAbilityVfxSlot();
      this.scene.add(slot.root);
      this.abilityVfxPool.push(slot);
    }

    // Dedicated half-court Free Throw stage (shown during zoomed-in FT sequence)
    const ftStage = this.buildFreeThrowStage();
    this.ftStageGroup = ftStage.group;
    this.ftHalfCourtSlab = ftStage.slab;
    this.ftLineBar = ftStage.ftLine;
    this.ftKeyFill = ftStage.keyFill;
    this.ftLaneTop = ftStage.laneTop;
    this.ftLaneBot = ftStage.laneBot;
    this.scene.add(this.ftStageGroup);

    // Pixel contact shadows
    const shadowTex = createContactShadowTexture();
    const shadowMatBase = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    });

    // 16-bit Basketball + shadow
    this.ballTextures = createBasketballTextures();
    this.ballMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.ballTextures.classic_90s,
      roughness: 0.58,
      metalness: 0.04,
    });
    this.ballMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), this.ballMat);
    this.ballMesh.castShadow = true;
    this.scene.add(this.ballMesh);

    this.ballShadow = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), shadowMatBase.clone());
    this.ballShadow.rotation.x = -Math.PI / 2;
    this.ballShadow.position.y = 0.018;
    this.scene.add(this.ballShadow);

    // Pre-generate CPU rival pixel jerseys + dynamic NBA Star jerseys!
    this.jerseyTextures = {
      cpu_white: createPixelJerseyTexture('cpu_white'),
      cpu_red: createPixelJerseyTexture('cpu_red'),
    };

    // Build Left & Right 16-bit Hoops
    this.hoopRigs = [this.buildHoopRig(-1, 0xb91c1c), this.buildHoopRig(1, 0x1e293b)];
    this.scene.add(this.hoopRigs[0].root);
    this.scene.add(this.hoopRigs[1].root);

    // Build pure 1v1 Players: Home (blue-striker) vs CPU/Away (red-striker)
    const homeRig = this.buildPlayerRig(
      1,
      this.getStarJerseyTexture('char_custom'),
      0xb87648,
      0x141210,
      shadowMatBase,
    );
    const awayRig = this.buildPlayerRig(
      -1,
      this.jerseyTextures.cpu_white,
      0xe5b185,
      0x2c1b12,
      shadowMatBase,
    );
    this.playerRigs.set('blue-striker', homeRig);
    this.playerRigs.set('red-striker', awayRig);
    this.scene.add(homeRig.root, homeRig.shadowDisc, homeRig.activeRing);
    this.scene.add(awayRig.root, awayRig.shadowDisc, awayRig.activeRing);

    // Pooled 16-bit square pixel particles
    const particleGeo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
    const particleMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(particleGeo, particleMat, MAX_PARTICLES);
    this.particleMesh.frustumCulled = false;
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -100,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        size: 0.12,
        color: new THREE.Color(0xffffff),
      });
      _dummy.position.set(0, -100, 0);
      _dummy.scale.set(0, 0, 0);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
      this.particleMesh.setColorAt(i, _color.setHex(0xffffff));
    }
    this.scene.add(this.particleMesh);

    // Crisp 16-bit pixel-cube shot aim arc
    const aimGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
    const aimMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    this.aimDotMesh = new THREE.InstancedMesh(aimGeo, aimMat, AIM_DOT_COUNT);
    this.aimDotMesh.frustumCulled = false;
    for (let i = 0; i < AIM_DOT_COUNT; i++) {
      _dummy.position.set(0, -100, 0);
      _dummy.scale.set(0, 0, 0);
      _dummy.updateMatrix();
      this.aimDotMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.scene.add(this.aimDotMesh);

    // Glowing dual-layer additive GLSL 3D Shot Trails (wide bloom aura + radiant hot core)
    const buildTrailRibbon = (isCore: boolean, zBias: number) => {
      const vertCount = GREEN_TRAIL_NODES * 2;
      const geo = new THREE.BufferGeometry();
      const positions = new Float32Array(vertCount * 3);
      const colors = new Float32Array(vertCount * 3);
      const uvs = new Float32Array(vertCount * 2);
      const indices: number[] = [];
      for (let i = 0; i < GREEN_TRAIL_NODES; i++) {
        const u = i / Math.max(1, GREEN_TRAIL_NODES - 1);
        uvs[i * 4] = u;
        uvs[i * 4 + 1] = 0;
        uvs[i * 4 + 2] = u;
        uvs[i * 4 + 3] = 1;
      }
      for (let i = 0; i < GREEN_TRAIL_NODES - 1; i++) {
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, b, c, b, d, c);
      }
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      const mat = createGlowingTrailMaterial(isCore);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      mesh.visible = false;
      mesh.renderOrder = 14 + zBias;
      return { geo, mat, mesh };
    };

    const outerRibbon = buildTrailRibbon(false, 0);
    const coreRibbon = buildTrailRibbon(true, 1);
    this.greenTrailOuterGeo = outerRibbon.geo;
    this.greenTrailOuterMat = outerRibbon.mat;
    this.greenTrailOuterMesh = outerRibbon.mesh;
    this.greenTrailCoreGeo = coreRibbon.geo;
    this.greenTrailCoreMat = coreRibbon.mat;
    this.greenTrailCoreMesh = coreRibbon.mesh;
    this.scene.add(this.greenTrailOuterMesh, this.greenTrailCoreMesh);

    this.applyArenaTheme('gym');
    this.applyCosmetics(this.equippedCosmetics);
    this.setQuality('medium');

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.onContextLostBound = (e: Event) => {
      e.preventDefault();
      this.contextLost = true;
    };
    this.onContextRestoredBound = () => {
      this.contextLost = false;
    };
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLostBound);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestoredBound);
  }

  private getStarJerseyTexture(charId: CharacterId): THREE.CanvasTexture {
    const existing = this.starJerseyTextures.get(charId);
    if (existing) return existing;
    const ch = getCharacterById(charId);
    const tex = createStarSkinJerseyTexture(ch.jerseyHex, ch.trimHex, ch.numHex, ch.jerseyNumber);
    this.starJerseyTextures.set(charId, tex);
    return tex;
  }

  private getStarFaceTexture(
    skinHex: number,
    hairHex: number,
    hasBeard: boolean,
    hasGoatee: boolean,
  ): THREE.CanvasTexture {
    const key = `${skinHex}_${hairHex}_${hasBeard ? 1 : 0}_${hasGoatee ? 1 : 0}`;
    const existing = this.starFaceTextures.get(key);
    if (existing) return existing;
    const tex = createPixelFaceTexture(skinHex, hairHex, hasBeard, hasGoatee);
    this.starFaceTextures.set(key, tex);
    return tex;
  }

  public setCameraMode(mode: CameraMode): void {
    this.cameraMode = mode;
  }

  public setPreviewArena(arenaId: ArenaId | null): void {
    this.previewArenaId = arenaId;
    if (arenaId && arenaId !== this.currentArenaId) {
      this.applyArenaTheme(arenaId);
    }
  }

  public setQuality(quality: GraphicsQuality): void {
    this.quality = quality;
    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    if (quality === 'low') {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      this.keyLight.castShadow = false;
      this.particleBudgetMult = 0.35;
    } else if (quality === 'medium') {
      this.renderer.setPixelRatio(Math.min(dpr, 1.5));
      this.renderer.shadowMap.enabled = !this.isSoftwareGl;
      this.keyLight.castShadow = !this.isSoftwareGl;
      this.particleBudgetMult = 0.72;
    } else {
      this.renderer.setPixelRatio(Math.min(dpr, 2));
      this.renderer.shadowMap.enabled = !this.isSoftwareGl;
      this.keyLight.castShadow = !this.isSoftwareGl;
      this.particleBudgetMult = 1.0;
    }
    this.renderer.shadowMap.needsUpdate = true;
  }

  private applyStarAppearanceToRig(
    rig: PlayerRig,
    charId: CharacterId,
    sneakerId: SneakerCosmeticId,
    headgearId: HeadgearCosmeticId,
    applyCosmeticOverrides: boolean,
  ): void {
    const sneakerColors: Record<SneakerCosmeticId, number> = {
      retro_white: 0xf8fafc,
      bred_1s: 0x111827,
      neon_volt: 0xa3e635,
      gold_shimmer: 0xf59e0b,
    };
    const star = getCharacterById(charId);
    rig.jerseyMat.map = this.getStarJerseyTexture(charId);
    rig.jerseyMat.needsUpdate = true;
    rig.shortsMat.color.set(star.shortsHex);
    rig.skinMat.color.setHex(star.skinHex);
    rig.hairMat.color.setHex(star.hairHex);
    rig.bandMat.color.setHex(star.bandHex);
    rig.sneakerMat.color.setHex(
      applyCosmeticOverrides && sneakerId !== 'retro_white'
        ? sneakerColors[sneakerId]
        : star.sneakerHex,
    );
    rig.heightScale = star.heightScale;
    rig.widthScale = star.widthScale;

    const hasBeard = star.hairStyle === 'headband_beard' || star.hairStyle === 'mullet_stache';
    const hasGoatee = star.hairStyle === 'goatee';
    rig.faceMat.map = this.getStarFaceTexture(star.skinHex, star.hairHex, hasBeard, hasGoatee);
    rig.faceMat.needsUpdate = true;

    rig.baseHairMesh.visible = star.hairStyle !== 'bald';
    rig.tallHairMesh.visible =
      star.hairStyle === 'tall_fade' ||
      star.hairStyle === 'fluffy' ||
      star.hairStyle === 'braids' ||
      star.hairStyle === 'dyed_worm';
    rig.beardMesh.visible = hasBeard;
    rig.goateeMesh.visible = hasGoatee;

    (Object.keys(rig.headgearGroups) as HeadgearCosmeticId[]).forEach((k) => {
      const isStarIntrinsic =
        charId !== 'char_custom' &&
        ((k === 'headband' && star.hairStyle === 'headband_beard') ||
          (k === 'afro' && star.hairStyle === 'afro') ||
          (k === 'goggles' && star.hairStyle === 'goggles'));
      const isEquippedHat = applyCosmeticOverrides
        ? charId === 'char_custom'
          ? k === headgearId
          : headgearId !== 'headband' && k === headgearId
        : false;
      rig.headgearGroups[k].visible = isStarIntrinsic || isEquippedHat;
    });
  }

  public applyCosmetics(cosmetics: PlayerCosmetics): void {
    this.equippedCosmetics = { ...cosmetics };
    const homeRig = this.playerRigs.get('blue-striker');
    const awayRig = this.playerRigs.get('red-striker');

    if (homeRig) {
      this.applyStarAppearanceToRig(
        homeRig,
        cosmetics.character,
        cosmetics.sneaker,
        cosmetics.headgear,
        true,
      );
    }

    if (awayRig && !this.activeP2CharacterId) {
      const useBlueRival =
        cosmetics.character === 'char_mj' || cosmetics.character === 'char_pippen';
      awayRig.jerseyMat.map = this.jerseyTextures[useBlueRival ? 'cpu_red' : 'cpu_white'];
      awayRig.jerseyMat.needsUpdate = true;
      awayRig.shortsMat.color.setHex(useBlueRival ? 0x1e3a8a : 0xdc2626);
      awayRig.bandMat.color.setHex(useBlueRival ? 0x3b82f6 : 0xdc2626);
      awayRig.skinMat.color.setHex(0xe5b185);
      awayRig.faceMat.map = this.getStarFaceTexture(0xe5b185, 0x2c1b12, false, false);
      awayRig.faceMat.needsUpdate = true;
      awayRig.hairMat.color.setHex(0x2c1b12);
      awayRig.heightScale = 1.0;
      awayRig.widthScale = 1.0;
      awayRig.baseHairMesh.visible = true;
      awayRig.tallHairMesh.visible = false;
      awayRig.beardMesh.visible = false;
      awayRig.goateeMesh.visible = false;
      (Object.keys(awayRig.headgearGroups) as HeadgearCosmeticId[]).forEach((k) => {
        awayRig.headgearGroups[k].visible = k === 'headband';
      });
    }
  }

  private syncP2RigAppearance(world: PhysicsWorld): void {
    const desiredP2 =
      world.mode === '2p' || world.mode === 'story' || world.mode === 'dungeon'
        ? world.p2CharacterId
        : null;
    if (desiredP2 === this.activeP2CharacterId) return;
    this.activeP2CharacterId = desiredP2;
    const awayRig = this.playerRigs.get('red-striker');
    if (!awayRig) return;
    if (desiredP2) {
      this.applyStarAppearanceToRig(awayRig, desiredP2, 'retro_white', 'headband', false);
    } else {
      this.applyCosmetics(this.equippedCosmetics);
    }
  }

  private buildAbilityVfxSlot(): AbilityVfxSlot {
    const root = new THREE.Group();
    root.visible = false;

    const ringA = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.08, 8, 22),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    ringA.rotation.x = Math.PI / 2;
    ringA.renderOrder = 19;
    root.add(ringA);

    const ringB = new THREE.Mesh(
      new THREE.TorusGeometry(1.35, 0.06, 8, 22),
      new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    ringB.renderOrder = 19;
    root.add(ringB);

    const beam = new THREE.Mesh(
      new THREE.BoxGeometry(5.5, 0.14, 0.14),
      new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    beam.renderOrder = 20;
    root.add(beam);

    const ghostGeo = new THREE.BoxGeometry(0.62, 1.55, 0.36);
    const ghostA = new THREE.Mesh(
      ghostGeo,
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    ghostA.renderOrder = 17;
    root.add(ghostA);

    const ghostB = new THREE.Mesh(
      ghostGeo,
      new THREE.MeshBasicMaterial({
        color: 0x22c55e,
        transparent: true,
        opacity: 0.5,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    ghostB.renderOrder = 17;
    root.add(ghostB);

    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(0.85, 2.3, 10, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x16a34a,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    cone.renderOrder = 18;
    root.add(cone);

    const reticle = new THREE.Mesh(
      new THREE.RingGeometry(0.52, 0.66, 20),
      new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    reticle.renderOrder = 21;
    root.add(reticle);

    const crack = new THREE.Mesh(
      new THREE.BoxGeometry(2.8, 0.08, 0.45),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    crack.renderOrder = 18;
    root.add(crack);

    const shield = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.18, 0),
      new THREE.MeshBasicMaterial({
        color: 0xdc2626,
        wireframe: true,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    shield.renderOrder = 20;
    root.add(shield);

    return {
      root,
      ringA,
      ringB,
      beam,
      ghostA,
      ghostB,
      cone,
      reticle,
      crack,
      shield,
      timer: 0,
      maxTime: 0.8,
      charId: 'char_custom',
      facing: 1,
      originX: 0,
      originY: 1.5,
    };
  }

  private buildFreeThrowStage(): {
    group: THREE.Group;
    slab: THREE.Mesh;
    ftLine: THREE.Mesh;
    keyFill: THREE.Mesh;
    laneTop: THREE.Mesh;
    laneBot: THREE.Mesh;
  } {
    const group = new THREE.Group();
    group.visible = false;

    // Dedicated half-court hardwood stage covering only the shooting half (opposite half hidden!)
    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(11.6, 0.44, 9.4),
      new THREE.MeshStandardMaterial({ color: 0xc88a4b, roughness: 0.45, metalness: 0.02 }),
    );
    slab.position.set(0, -0.21, 0);
    slab.receiveShadow = true;
    group.add(slab);

    // Painted free-throw key leading from the extended FT line to the baseline
    const keyFill = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, 4.4),
      new THREE.MeshBasicMaterial({ color: 0x991b1b, transparent: true, opacity: 0.85 }),
    );
    keyFill.rotation.x = -Math.PI / 2;
    keyFill.position.set(0, 0.015, 0);
    group.add(keyFill);

    // Crisp white extended Free Throw Line where the shooter stands
    const ftLine = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.02, 4.6),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
    );
    ftLine.position.set(0, 0.02, 0);
    group.add(ftLine);

    // Lane guidelines (parallel white rails + hash blocks along the key where defender stands)
    const laneMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const laneTop = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.02, 0.14), laneMat);
    laneTop.position.set(0, 0.02, -2.2);
    group.add(laneTop);

    const laneBot = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.02, 0.14), laneMat);
    laneBot.position.set(0, 0.02, 2.2);
    group.add(laneBot);

    return { group, slab, ftLine, keyFill, laneTop, laneBot };
  }

  private buildImpactVfx(variant: 'orange' | 'blue'): {
    group: THREE.Group;
    core: THREE.Mesh;
    ring: THREE.Mesh;
    sparks: THREE.Mesh[];
  } {
    const group = new THREE.Group();
    group.visible = false;

    const tex = createImpactBurstTexture(variant);
    // Toned-down crisp starburst size so it punctuates steals/blocks without blocking character view!
    const core = new THREE.Mesh(
      new THREE.PlaneGeometry(1.48, 1.48),
      new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    core.renderOrder = 20;
    group.add(core);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.32, 0.5, 18),
      new THREE.MeshBasicMaterial({
        color: variant === 'orange' ? 0xfb923c : 0x38bdf8,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    ring.renderOrder = 19;
    group.add(ring);

    const sparks: THREE.Mesh[] = [];
    const sparkPalette =
      variant === 'orange' ? [0xfef08a, 0xf97316, 0xa855f7] : [0xe0f2fe, 0x38bdf8, 0xc084fc];
    for (let i = 0; i < 6; i++) {
      const sp = new THREE.Mesh(
        new THREE.PlaneGeometry(0.36, 0.09),
        new THREE.MeshBasicMaterial({
          color: sparkPalette[i % sparkPalette.length],
          transparent: true,
          opacity: 0.82,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      );
      sp.renderOrder = 21;
      group.add(sp);
      sparks.push(sp);
    }

    return { group, core, ring, sparks };
  }

  private buildFinishingFxRig(): {
    group: THREE.Group;
    flamePillars: THREE.Mesh[];
    lightningBolts: THREE.Mesh[];
    shockRing: THREE.Mesh;
    vortexCore: THREE.Mesh;
    vortexRing: THREE.Mesh;
    iceSpikes: THREE.Mesh[];
    spotLeft: THREE.Mesh;
    spotRight: THREE.Mesh;
    dragonPillar: THREE.Mesh;
    dragonRings: THREE.Mesh[];
    dragonHeadGroup: THREE.Group;
    dragonFireCone: THREE.Mesh;
    smokePuffs: THREE.Mesh[];
    fireworkBursts: THREE.Mesh[];
  } {
    const group = new THREE.Group();
    group.visible = false;

    // 1. Pixel Rim Inferno Voxel Flames (chunky stepped pixel blocks)
    const flamePillars: THREE.Mesh[] = [];
    const flameColors = [0xef4444, 0xf97316, 0xfacc15, 0xfef08a];
    for (let i = 0; i < 8; i++) {
      const f = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.96, 0.32),
        new THREE.MeshBasicMaterial({
          color: flameColors[i % flameColors.length],
          transparent: true,
          opacity: 0.94,
          depthWrite: false,
        }),
      );
      f.renderOrder = 16;
      f.visible = false;
      group.add(f);
      flamePillars.push(f);
    }

    // Shared chunky pixel smoke blocks
    const smokePuffs: THREE.Mesh[] = [];
    for (let i = 0; i < 6; i++) {
      const sm = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.42, 0.42),
        new THREE.MeshBasicMaterial({
          color: 0x1e293b,
          transparent: true,
          opacity: 0.72,
          depthWrite: false,
        }),
      );
      sm.renderOrder = 14;
      sm.visible = false;
      group.add(sm);
      smokePuffs.push(sm);
    }

    // 2. Pixel Thunder Strike jagged stepped bolt blocks
    const lightningBolts: THREE.Mesh[] = [];
    for (let i = 0; i < 7; i++) {
      const seg = new THREE.Mesh(
        new THREE.BoxGeometry(i < 5 ? 0.26 - i * 0.02 : 0.16, i < 5 ? 1.45 : 1.0, 0.24),
        new THREE.MeshBasicMaterial({
          color: i % 2 === 0 ? 0xffffff : 0x38bdf8,
          transparent: true,
          opacity: 0.96,
          depthWrite: false,
        }),
      );
      seg.renderOrder = 18;
      seg.visible = false;
      group.add(seg);
      lightningBolts.push(seg);
    }

    // Chunky pixel square shockwave frame (4 sides -> pixelated square!)
    const shockRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.75, 0.12, 4, 4),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
      }),
    );
    shockRing.rotation.x = Math.PI / 2;
    shockRing.renderOrder = 17;
    shockRing.visible = false;
    group.add(shockRing);

    // 3. Pixel Void Vortex (Voxel Black Cube Core + Chunky 4-sided Pixel Accretion Frame)
    const vortexCore = new THREE.Mesh(
      new THREE.BoxGeometry(1.12, 1.12, 1.12),
      new THREE.MeshBasicMaterial({
        color: 0x05020c,
        transparent: true,
        opacity: 0.98,
      }),
    );
    vortexCore.renderOrder = 17;
    vortexCore.visible = false;
    group.add(vortexCore);

    const vortexRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.18, 0.18, 4, 4),
      new THREE.MeshBasicMaterial({
        color: 0xa855f7,
        transparent: true,
        opacity: 0.94,
        depthWrite: false,
      }),
    );
    vortexRing.renderOrder = 18;
    vortexRing.visible = false;
    group.add(vortexRing);

    // 4. Pixel Frost Shatter blocky voxel ice cubes
    const iceSpikes: THREE.Mesh[] = [];
    for (let i = 0; i < 10; i++) {
      const sp = new THREE.Mesh(
        new THREE.BoxGeometry(0.34, 0.44, 0.34),
        new THREE.MeshBasicMaterial({
          color: i % 2 === 0 ? 0x7dd3fc : 0xe0f2fe,
          transparent: true,
          opacity: 0.94,
          depthWrite: false,
        }),
      );
      sp.renderOrder = 17;
      sp.visible = false;
      group.add(sp);
      iceSpikes.push(sp);
    }

    // 5. Pixel Finals Confetti blocky spotlight pillars + pixelated square fireworks
    const spotGeo = new THREE.BoxGeometry(0.76, 3.6, 0.42);
    const spotLeft = new THREE.Mesh(
      spotGeo,
      new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.38,
        depthWrite: false,
      }),
    );
    spotLeft.renderOrder = 15;
    spotLeft.visible = false;
    group.add(spotLeft);

    const spotRight = new THREE.Mesh(
      spotGeo,
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
      }),
    );
    spotRight.renderOrder = 15;
    spotRight.visible = false;
    group.add(spotRight);

    const fireworkBursts: THREE.Mesh[] = [];
    const fwCols = [0xfacc15, 0x38bdf8, 0xec4899];
    for (let i = 0; i < 3; i++) {
      const fw = new THREE.Mesh(
        new THREE.RingGeometry(0.24, 0.78, 4),
        new THREE.MeshBasicMaterial({
          color: fwCols[i],
          transparent: true,
          opacity: 0.9,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      fw.renderOrder = 16;
      fw.visible = false;
      group.add(fw);
      fireworkBursts.push(fw);
    }

    // 6. Pixel Dragon Nova: Blocky Voxel Pillar + Square Rings + Voxel Emerald Dragon Head!
    const dragonPillar = new THREE.Mesh(
      new THREE.BoxGeometry(0.85, 4.2, 0.85),
      new THREE.MeshBasicMaterial({
        color: 0x10b981,
        transparent: true,
        opacity: 0.56,
        depthWrite: false,
      }),
    );
    dragonPillar.renderOrder = 16;
    dragonPillar.visible = false;
    group.add(dragonPillar);

    const dragonRings: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i++) {
      const dr = new THREE.Mesh(
        new THREE.TorusGeometry(0.88, 0.11, 4, 4),
        new THREE.MeshBasicMaterial({
          color: i % 2 === 0 ? 0xfacc15 : 0x34d399,
          transparent: true,
          opacity: 0.92,
          depthWrite: false,
        }),
      );
      dr.rotation.x = Math.PI / 2;
      dr.renderOrder = 17;
      dr.visible = false;
      group.add(dr);
      dragonRings.push(dr);
    }

    const dragonHeadGroup = new THREE.Group();
    dragonHeadGroup.visible = false;
    const scaleMat = new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.55 });
    const darkScaleMat = new THREE.MeshStandardMaterial({ color: 0x047857, roughness: 0.6 });
    const hornMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 });
    const fangMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const eyeGlowMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const mouthGlowMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });

    const dNeck = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.56, 0.52), darkScaleMat);
    dNeck.position.set(-0.42, 0.05, 0);
    const dSkull = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.54, 0.62), scaleMat);
    dSkull.position.set(0.15, 0.14, 0);
    const dUpperSnout = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.28, 0.46), scaleMat);
    dUpperSnout.position.set(0.75, 0.22, 0);
    const dLowerJaw = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.18, 0.42), darkScaleMat);
    dLowerJaw.position.set(0.7, -0.14, 0);
    dLowerJaw.rotation.z = -0.24;
    const dThroatFire = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.24, 0.34), mouthGlowMat);
    dThroatFire.position.set(0.62, 0.04, 0);

    for (const zSign of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.14, 0.12), hornMat);
      horn.position.set(-0.18, 0.48, zSign * 0.24);
      horn.rotation.z = 0.42;
      dragonHeadGroup.add(horn);

      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.06), eyeGlowMat);
      eye.position.set(0.36, 0.28, zSign * 0.31);
      dragonHeadGroup.add(eye);

      const fangTop = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.08), fangMat);
      fangTop.position.set(0.95, 0.05, zSign * 0.16);
      dragonHeadGroup.add(fangTop);

      const fangBot = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.08), fangMat);
      fangBot.position.set(0.88, -0.04, zSign * 0.14);
      dragonHeadGroup.add(fangBot);
    }
    dragonHeadGroup.add(dNeck, dSkull, dUpperSnout, dLowerJaw, dThroatFire);

    // Blocky voxel dragon fire beam
    const dragonFireCone = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 0.56, 0.56),
      new THREE.MeshBasicMaterial({
        color: 0xf97316,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
      }),
    );
    dragonFireCone.position.set(2.1, 0.05, 0);
    dragonFireCone.renderOrder = 19;
    dragonHeadGroup.add(dragonFireCone);
    group.add(dragonHeadGroup);

    return {
      group,
      flamePillars,
      lightningBolts,
      shockRing,
      vortexCore,
      vortexRing,
      iceSpikes,
      spotLeft,
      spotRight,
      dragonPillar,
      dragonRings,
      dragonHeadGroup,
      dragonFireCone,
      smokePuffs,
      fireworkBursts,
    };
  }

  private build16BitGymEnvironment(): {
    group: THREE.Group;
    backdropMesh: THREE.Mesh;
    waveFans: THREE.InstancedMesh;
  } {
    const group = new THREE.Group();

    // Tall Sunlit Varsity Gym Pixel-Art Panorama (NO black void anywhere!)
    const gymTex = createSunlitGymBackdropTexture();
    const backdropMat = new THREE.MeshBasicMaterial({ map: gymTex });
    const backdropMesh = new THREE.Mesh(new THREE.PlaneGeometry(34.0, 17.0), backdropMat);
    backdropMesh.position.set(0, 7.6, -5.2);
    group.add(backdropMesh);

    // Warm sunlit upper rafters extension cap (slate-blue steel, never black!)
    const raftersCap = new THREE.Mesh(
      new THREE.PlaneGeometry(46, 12),
      new THREE.MeshBasicMaterial({ color: 0x364c6b }),
    );
    raftersCap.position.set(0, 21.0, -5.3);
    group.add(raftersCap);

    // Swaying 16-bit Championship Rafter Banners flanking left & right rafters
    const bannerColors = [0xdc2626, 0xeab308, 0x1d4ed8, 0x15803d];
    const bannerXs = [-11.2, -7.8, 7.8, 11.2];
    bannerXs.forEach((bx, idx) => {
      const banner = new THREE.Mesh(
        new THREE.BoxGeometry(1.15, 1.85, 0.06),
        new THREE.MeshBasicMaterial({ color: bannerColors[idx % bannerColors.length] }),
      );
      banner.position.set(bx, 9.2, -4.9);
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(1.0, 0.25, 0.08),
        new THREE.MeshBasicMaterial({ color: 0xf8fafc }),
      );
      stripe.position.set(0, 0.2, 0);
      banner.add(stripe);
      group.add(banner);
      this.gymBanners.push(banner);
    });

    // Animated waving 16-bit rally towels along the bleacher rail
    const fanCount = 26;
    const fanGeo = new THREE.BoxGeometry(0.16, 0.24, 0.08);
    const fanMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const waveFans = new THREE.InstancedMesh(fanGeo, fanMat, fanCount);
    const fanPalette = [0xfacc15, 0xf8fafc, 0xdc2626, 0xfacc15, 0x38bdf8, 0xf8fafc];
    for (let i = 0; i < fanCount; i++) {
      const fx = -11.4 + (i / (fanCount - 1)) * 22.8;
      const fy = 3.55 + (i % 2) * 0.14;
      this.gymWaveFanX.push(fx);
      this.gymWaveFanBaseY.push(fy);
      _dummy.position.set(fx, fy, -4.9);
      _dummy.scale.setScalar(1);
      _dummy.updateMatrix();
      waveFans.setMatrixAt(i, _dummy.matrix);
      _color.setHex(fanPalette[i % fanPalette.length]);
      waveFans.setColorAt(i, _color);
    }
    waveFans.instanceMatrix.needsUpdate = true;
    if (waveFans.instanceColor) waveFans.instanceColor.needsUpdate = true;
    group.add(waveFans);

    // Camera flashbulbs popping across the bleachers
    const flashGeo = new THREE.BoxGeometry(0.32, 0.32, 0.08);
    for (let i = 0; i < 6; i++) {
      const flashMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
      });
      const flash = new THREE.Mesh(flashGeo, flashMat);
      flash.position.set(-9.0 + i * 3.6, 4.4 + (i % 3) * 0.8, -4.85);
      group.add(flash);
      this.gymFlashBulbs.push(flash);
    }

    // Animated LED chase bulbs along the courtside press table
    for (let i = 0; i < 10; i++) {
      const led = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.14, 0.08),
        new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xfacc15 : 0x38bdf8 }),
      );
      led.position.set(-4.5 + i * 1.0, 1.85, -4.85);
      group.add(led);
      this.gymLedLights.push(led);
    }

    // 3D tiered wooden bleacher stands + cheering 3D pixel audience along courtside!
    const standMat = new THREE.MeshStandardMaterial({ color: 0x312e81, roughness: 0.85 });
    for (let row = 0; row < 2; row++) {
      const tier = new THREE.Mesh(new THREE.BoxGeometry(24.0, 0.55, 0.9), standMat);
      tier.position.set(0, 0.28 + row * 0.58, -4.55 - row * 0.65);
      group.add(tier);
    }
    this.attachArenaCrowd(group, 'gym', {
      rows: 2,
      cols: 16,
      startX: -10.4,
      endX: 10.4,
      baseY: 0.85,
      rowStepY: 0.62,
      baseZ: -4.45,
      rowStepZ: -0.62,
      shirtPalette: [0x7c3aed, 0xfacc15, 0xef4444, 0x38bdf8, 0xf8fafc, 0xa855f7],
      skinPalette: [0xf3c69f, 0xdca173, 0xb87648, 0x7d4a26],
    });

    return { group, backdropMesh, waveFans };
  }

  private attachArenaCrowd(
    group: THREE.Group,
    arenaId: ArenaId,
    spec: {
      rows: number;
      cols: number;
      startX: number;
      endX: number;
      baseY: number;
      rowStepY: number;
      baseZ: number;
      rowStepZ: number;
      shirtPalette: number[];
      skinPalette: number[];
      scale?: number;
    },
  ): void {
    const count = spec.rows * spec.cols;
    const torsoMesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.42, 0.56, 0.3),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 }),
      count,
    );
    const headMesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.32, 0.32, 0.3),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72 }),
      count,
    );
    const armsMesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.68, 0.16, 0.18),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78 }),
      count,
    );

    const positions: ArenaCrowdRig['positions'] = [];
    const sc = spec.scale ?? 1.0;
    let idx = 0;
    for (let r = 0; r < spec.rows; r++) {
      for (let c = 0; c < spec.cols; c++) {
        const frac = spec.cols <= 1 ? 0.5 : c / (spec.cols - 1);
        const jitter = ((r * 19 + c * 31) % 7 - 3) * 0.08;
        const x = spec.startX + frac * (spec.endX - spec.startX) + jitter;
        const y = spec.baseY + r * spec.rowStepY;
        const z = spec.baseZ + r * spec.rowStepZ;
        const phase = r * 1.9 + c * 0.72;
        positions.push({ x, y, z, phase, scale: sc });

        const shirt = spec.shirtPalette[(r * 13 + c * 5) % spec.shirtPalette.length];
        const skin = spec.skinPalette[(r * 7 + c * 3) % spec.skinPalette.length];

        _dummy.position.set(x, y, z);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.setScalar(sc);
        _dummy.updateMatrix();
        torsoMesh.setMatrixAt(idx, _dummy.matrix);
        torsoMesh.setColorAt(idx, _color.setHex(shirt));

        _dummy.position.set(x, y + 0.45 * sc, z);
        _dummy.updateMatrix();
        headMesh.setMatrixAt(idx, _dummy.matrix);
        headMesh.setColorAt(idx, _color.setHex(skin));

        _dummy.position.set(x, y + 0.14 * sc, z);
        _dummy.updateMatrix();
        armsMesh.setMatrixAt(idx, _dummy.matrix);
        armsMesh.setColorAt(idx, _color.setHex(shirt));

        idx += 1;
      }
    }

    torsoMesh.instanceMatrix.needsUpdate = true;
    headMesh.instanceMatrix.needsUpdate = true;
    armsMesh.instanceMatrix.needsUpdate = true;
    if (torsoMesh.instanceColor) torsoMesh.instanceColor.needsUpdate = true;
    if (headMesh.instanceColor) headMesh.instanceColor.needsUpdate = true;
    if (armsMesh.instanceColor) armsMesh.instanceColor.needsUpdate = true;

    group.add(torsoMesh, headMesh, armsMesh);
    this.arenaCrowds[arenaId] = { torsoMesh, headMesh, armsMesh, positions };
  }

  private buildHoopRig(side: -1 | 1, padHex: number): HoopRig {
    const root = new THREE.Group();

    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x1f2937,
      roughness: 0.5,
      metalness: 0.45,
    });
    const padMat = new THREE.MeshStandardMaterial({
      color: padHex,
      roughness: 0.82,
      metalness: 0.04,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.4,
      metalness: 0.25,
    });
    const rimMat = new THREE.MeshStandardMaterial({
      color: 0xea580c,
      roughness: 0.32,
      metalness: 0.5,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.2,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });

    const baseBlock = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.88, 1.35), padMat);
    baseBlock.position.set(side * (COURT_HALF_WIDTH + 0.62), 0.44, 0);
    root.add(baseBlock);

    const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, 4.15, 0.28), steelMat);
    post.position.set(side * (COURT_HALF_WIDTH + 0.38), 2.1, 0);
    root.add(post);

    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.85, 0.36), padMat);
    sleeve.position.set(side * (COURT_HALF_WIDTH + 0.38), 1.05, 0);
    root.add(sleeve);

    const boardAssembly = new THREE.Group();
    root.add(boardAssembly);

    const boom = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.2, 0.24), steelMat);
    boom.position.set(side * (COURT_HALF_WIDTH - 0.05), 0.35, 0);
    boardAssembly.add(boom);

    const boardX = side * (COURT_HALF_WIDTH - 0.52);
    const glassBoard = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.42, 2.08), glassMat);
    glassBoard.position.set(boardX, 0.42, 0);
    glassBoard.renderOrder = 5;
    boardAssembly.add(glassBoard);

    // Classic red/white 90s backboard border
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 2.12), trimMat);
    topBar.position.set(boardX, 1.13, 0);
    boardAssembly.add(topBar);
    const botBar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 2.12), padMat);
    botBar.position.set(boardX, -0.29, 0);
    boardAssembly.add(botBar);
    for (const zOff of [-1.04, 1.04]) {
      const sideBar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.46, 0.08), trimMat);
      sideBar.position.set(boardX, 0.42, zOff);
      boardAssembly.add(sideBar);
    }

    // Crisp red shooter's square (grouped so it hides when glass blows out)
    const shooterSquareGroup = new THREE.Group();
    const sqMat = new THREE.MeshBasicMaterial({ color: 0xdc2626 });
    const sqX = boardX - side * 0.06;
    const sqTop = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.05, 0.68), sqMat);
    sqTop.position.set(sqX, 0.56, 0);
    shooterSquareGroup.add(sqTop);
    const sqBot = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.05, 0.68), sqMat);
    sqBot.position.set(sqX, 0.06, 0);
    shooterSquareGroup.add(sqBot);
    for (const zOff of [-0.32, 0.32]) {
      const sqSide = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.54, 0.05), sqMat);
      sqSide.position.set(sqX, 0.31, zOff);
      shooterSquareGroup.add(sqSide);
    }
    boardAssembly.add(shooterSquareGroup);

    // Jagged shattered backboard perimeter shards (shown when glass explodes!)
    const shatteredFrameGroup = new THREE.Group();
    shatteredFrameGroup.visible = false;
    const shardMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.15,
      transparent: true,
      opacity: 0.72,
    });
    const shardSpecs: Array<[number, number, number, number, number]> = [
      [0.98, -0.78, 0.34, 0.44, 0.35],
      [0.98, 0.78, 0.34, 0.44, -0.35],
      [0.96, 0.0, 0.28, 0.52, 0.18],
      [-0.14, -0.78, 0.3, 0.42, -0.28],
      [-0.14, 0.78, 0.3, 0.42, 0.28],
      [0.42, -0.92, 0.48, 0.28, 0.4],
      [0.42, 0.92, 0.48, 0.28, -0.4],
    ];
    for (const [sy, sz, sh, sw, rotX] of shardSpecs) {
      const shard = new THREE.Mesh(new THREE.BoxGeometry(0.09, sh, sw), shardMat);
      shard.position.set(boardX, sy, sz);
      shard.rotation.x = rotX;
      shatteredFrameGroup.add(shard);
    }
    boardAssembly.add(shatteredFrameGroup);

    // Frozen stalactite icicles around frame (for Frost Shatter)
    const icicleRimGroup = new THREE.Group();
    icicleRimGroup.visible = false;
    const icicleMat = new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.88,
    });
    for (let i = 0; i < 6; i++) {
      const zOff = -0.85 + i * 0.34;
      const icicle = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.38 + (i % 2) * 0.16, 4), icicleMat);
      icicle.rotation.z = Math.PI;
      icicle.position.set(boardX - side * 0.08, -0.42, zOff);
      icicleRimGroup.add(icicle);
    }
    boardAssembly.add(icicleRimGroup);

    // Charred smoke puffs inside backboard frame (for Inferno / Thunder)
    const smokePlumeGroup = new THREE.Group();
    smokePlumeGroup.visible = false;
    const smokeMat = new THREE.MeshBasicMaterial({
      color: 0x1e293b,
      transparent: true,
      opacity: 0.62,
    });
    for (let i = 0; i < 4; i++) {
      const puff = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.38, 0.38), smokeMat);
      puff.position.set(boardX - side * (0.2 + i * 0.14), 0.45 + i * 0.35, (i % 2 === 0 ? 1 : -1) * 0.22);
      smokePlumeGroup.add(puff);
    }
    boardAssembly.add(smokePlumeGroup);

    const rimPivot = new THREE.Group();
    rimPivot.position.set(boardX - side * 0.12, 0, 0);
    boardAssembly.add(rimPivot);

    const flange = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.24), rimMat);
    flange.position.set(0, -0.02, 0);
    rimPivot.add(flange);

    const rimTorus = new THREE.Mesh(
      new THREE.TorusGeometry(RIM_OPENING_RADIUS, 0.048, 8, 20),
      rimMat,
    );
    rimTorus.rotation.x = Math.PI / 2;
    rimTorus.position.set(-side * 0.6, 0, 0);
    rimPivot.add(rimTorus);

    // Snapped / broken rim halves that fly outward on hoop destruction
    const brokenRimLeft = new THREE.Mesh(
      new THREE.TorusGeometry(RIM_OPENING_RADIUS, 0.052, 8, 12, Math.PI * 0.85),
      rimMat,
    );
    brokenRimLeft.rotation.x = Math.PI / 2;
    brokenRimLeft.position.set(-side * 0.6, 0, 0);
    brokenRimLeft.visible = false;
    rimPivot.add(brokenRimLeft);

    const brokenRimRight = new THREE.Mesh(
      new THREE.TorusGeometry(RIM_OPENING_RADIUS, 0.052, 8, 12, Math.PI * 0.85),
      rimMat,
    );
    brokenRimRight.rotation.x = Math.PI / 2;
    brokenRimRight.rotation.z = Math.PI;
    brokenRimRight.position.set(-side * 0.6, 0, 0);
    brokenRimRight.visible = false;
    rimPivot.add(brokenRimRight);

    const iceEncaseMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.18, 1.72, 2.38),
      new THREE.MeshBasicMaterial({
        color: 0xbae6fd,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
      }),
    );
    iceEncaseMesh.position.set(boardX - side * 0.36, 0.35, 0);
    iceEncaseMesh.visible = false;
    boardAssembly.add(iceEncaseMesh);

    const netSegments = 48;
    const positions = new Float32Array(netSegments * 2 * 3);
    const netGeometry = new THREE.BufferGeometry();
    netGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const netMat = new THREE.LineBasicMaterial({ color: 0xffffff });
    const netLine = new THREE.LineSegments(netGeometry, netMat);
    netLine.frustumCulled = false;
    this.scene.add(netLine);

    return {
      root,
      boardAssembly,
      rimPivot,
      glassBoard,
      shooterSquareGroup,
      rimTorus,
      shatteredFrameGroup,
      brokenRimLeft,
      brokenRimRight,
      icicleRimGroup,
      smokePlumeGroup,
      glassMat,
      rimMat,
      iceEncaseMesh,
      netGeometry,
      netLine,
    };
  }

  private buildPlayerRig(
    facing: 1 | -1,
    initialJerseyTex: THREE.CanvasTexture,
    skinHex: number,
    hairHex: number,
    shadowMatBase: THREE.MeshBasicMaterial,
  ): PlayerRig {
    const root = new THREE.Group();
    const bodyGroup = new THREE.Group();
    root.add(bodyGroup);

    const jerseyMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: initialJerseyTex,
      roughness: 0.72,
      metalness: 0.04,
      flatShading: true,
    });
    const shortsMat = new THREE.MeshStandardMaterial({
      color: facing === 1 ? 0x991b1b : 0xdc2626,
      roughness: 0.8,
      metalness: 0.02,
      flatShading: true,
    });
    const skinMat = new THREE.MeshStandardMaterial({
      color: skinHex,
      roughness: 0.68,
      metalness: 0.02,
      flatShading: true,
    });
    const faceMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.getStarFaceTexture(skinHex, hairHex, false, false),
      roughness: 0.65,
      metalness: 0.02,
    });
    const hairMat = new THREE.MeshStandardMaterial({
      color: hairHex,
      roughness: 0.88,
      flatShading: true,
    });
    const bandMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      roughness: 0.62,
      flatShading: true,
    });
    const sockMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.82,
    });
    const sneakerMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.42,
      flatShading: true,
    });
    const soleMat = new THREE.MeshStandardMaterial({
      color: 0x111111,
      roughness: 0.8,
    });
    const outlineMat = new THREE.MeshBasicMaterial({ color: 0x09090b, side: THREE.BackSide });

    const addOutlinedBox = (
      parent: THREE.Object3D,
      w: number,
      h: number,
      d: number,
      mat: THREE.Material | THREE.Material[],
      x: number,
      y: number,
      z: number,
      outlinePad = 0.048,
    ) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      parent.add(mesh);

      if (outlinePad > 0) {
        const outline = new THREE.Mesh(
          new THREE.BoxGeometry(w + outlinePad, h + outlinePad, d + outlinePad),
          outlineMat,
        );
        outline.position.set(x, y, z);
        parent.add(outline);
      }
      return mesh;
    };

    // 1. Chunky Faceted Low-Poly Muscular V-Taper Torso (Image 3 style)
    addOutlinedBox(bodyGroup, 0.62, 0.5, 0.48, jerseyMat, 0, 0.2, 0);
    addOutlinedBox(bodyGroup, 0.52, 0.3, 0.42, jerseyMat, 0, -0.15, 0);
    // Broad sculpted shoulder deltoid blocks
    addOutlinedBox(bodyGroup, 0.22, 0.22, 0.16, skinMat, 0, 0.36, 0.3, 0.032);
    addOutlinedBox(bodyGroup, 0.22, 0.22, 0.16, skinMat, 0, 0.36, -0.3, 0.032);
    // Athletic Shorts + waist belt trim
    addOutlinedBox(bodyGroup, 0.56, 0.34, 0.44, shortsMat, 0, -0.4, 0);
    const waistTrim = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.07, 0.46), bandMat);
    waistTrim.position.set(0, -0.24, 0);
    bodyGroup.add(waistTrim);

    // 2. Chunky Faceted Pixel Head with Textured Face Plane (Image 3 style)
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.52, 0);
    bodyGroup.add(headPivot);

    addOutlinedBox(headPivot, 0.2, 0.14, 0.2, skinMat, 0, 0.05, 0, 0.032);

    // Face texture sits on +X for facing=1 or -X for facing=-1!
    const headMats: THREE.Material[] = [
      facing === 1 ? faceMat : skinMat,
      facing === -1 ? faceMat : skinMat,
      skinMat,
      skinMat,
      skinMat,
      skinMat,
    ];
    addOutlinedBox(
      headPivot,
      PLAYER_BASE_HEAD_RADIUS * 1.82,
      PLAYER_BASE_HEAD_RADIUS * 1.94,
      PLAYER_BASE_HEAD_RADIUS * 1.76,
      headMats,
      0,
      0.3,
      0,
    );

    // Chunky pixel hair cap + faceted brow ridge + star accents
    const baseHairMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.52, 0.15, 0.5),
      hairMat,
    );
    baseHairMesh.position.set(-facing * 0.02, 0.53, 0);
    headPivot.add(baseHairMesh);

    const tallHairMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.26, 0.48),
      hairMat,
    );
    tallHairMesh.position.set(-facing * 0.01, 0.6, 0);
    tallHairMesh.visible = false;
    headPivot.add(tallHairMesh);

    const beardMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.17, 0.48),
      hairMat,
    );
    beardMesh.position.set(facing * 0.16, 0.15, 0);
    beardMesh.visible = false;
    headPivot.add(beardMesh);

    const goateeMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.15, 0.12, 0.24),
      hairMat,
    );
    goateeMesh.position.set(facing * 0.21, 0.14, 0);
    goateeMesh.visible = false;
    headPivot.add(goateeMesh);

    // Swappable 3D Pixel Headgear groups
    const headgearGroups: Record<HeadgearCosmeticId, THREE.Group> = {
      headband: new THREE.Group(),
      afro: new THREE.Group(),
      goggles: new THREE.Group(),
      cap: new THREE.Group(),
      crown: new THREE.Group(),
    };

    const hb = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.1, 0.52), bandMat);
    hb.position.set(0, 0.43, 0);
    headgearGroups.headband.add(hb);

    const afroMain = new THREE.Mesh(
      new THREE.BoxGeometry(0.7, 0.46, 0.66),
      new THREE.MeshStandardMaterial({ color: 0x1d130d, roughness: 0.95 }),
    );
    afroMain.position.set(-facing * 0.05, 0.6, 0);
    headgearGroups.afro.add(afroMain);

    const gogFrame = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.14, 0.53),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4 }),
    );
    gogFrame.position.set(0.01 * facing, 0.32, 0);
    const gogLens = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.11, 0.36),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
    );
    gogLens.position.set(facing * 0.27, 0.32, 0);
    headgearGroups.goggles.add(gogFrame, gogLens);

    const capDome = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.18, 0.53),
      new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.7 }),
    );
    capDome.position.set(0, 0.54, 0);
    const capBrim = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.06, 0.48),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.6 }),
    );
    capBrim.position.set(-facing * 0.34, 0.48, 0);
    headgearGroups.cap.add(capDome, capBrim);

    const crownMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.3,
      metalness: 0.65,
    });
    const crownBase = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.14, 0.52), crownMat);
    crownBase.position.set(0, 0.6, 0);
    headgearGroups.crown.add(crownBase);
    for (const cx of [-0.18, 0, 0.18]) {
      const spike = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.15, 0.48), crownMat);
      spike.position.set(cx, 0.73, 0);
      headgearGroups.crown.add(spike);
    }
    const ruby = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.09, 0.54),
      new THREE.MeshBasicMaterial({ color: 0xdc2626 }),
    );
    ruby.position.set(0, 0.6, 0);
    headgearGroups.crown.add(ruby);

    (Object.keys(headgearGroups) as HeadgearCosmeticId[]).forEach((k) => {
      headgearGroups[k].visible = k === 'headband';
      headPivot.add(headgearGroups[k]);
    });

    // 3. Muscular Chunky Shooting Arm (bicep + wrist cuff + blocky hand)
    const shootArmPivot = new THREE.Group();
    shootArmPivot.position.set(0, 0.36, 0.31);
    bodyGroup.add(shootArmPivot);

    const shootForearmGroup = new THREE.Group();
    shootArmPivot.add(shootForearmGroup);

    addOutlinedBox(shootForearmGroup, 0.22, PLAYER_BASE_ARM_LEN * 0.44, 0.22, skinMat, 0, PLAYER_BASE_ARM_LEN * 0.22, 0, 0.036);
    addOutlinedBox(shootForearmGroup, 0.2, PLAYER_BASE_ARM_LEN * 0.38, 0.2, skinMat, 0, PLAYER_BASE_ARM_LEN * 0.6, 0, 0.034);
    const wrist = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.13, 0.23), bandMat);
    wrist.position.y = PLAYER_BASE_ARM_LEN * 0.72;
    shootForearmGroup.add(wrist);
    addOutlinedBox(shootForearmGroup, 0.22, 0.19, 0.22, skinMat, 0, PLAYER_BASE_ARM_LEN * 0.89, 0, 0.034);

    // 4. Muscular Off-Hand Arm
    const offArmPivot = new THREE.Group();
    offArmPivot.position.set(0, 0.36, -0.31);
    bodyGroup.add(offArmPivot);
    addOutlinedBox(offArmPivot, 0.21, PLAYER_BASE_ARM_LEN * 0.44, 0.21, skinMat, 0, PLAYER_BASE_ARM_LEN * 0.22, 0, 0.036);
    addOutlinedBox(offArmPivot, 0.19, PLAYER_BASE_ARM_LEN * 0.36, 0.19, skinMat, 0, PLAYER_BASE_ARM_LEN * 0.59, 0, 0.034);
    addOutlinedBox(offArmPivot, 0.21, 0.18, 0.21, skinMat, 0, PLAYER_BASE_ARM_LEN * 0.84, 0, 0.034);

    // 5. Grounded Legs + Crew Socks + Chunky High-Top Sneakers
    // EXACT GROUNDING MATH: legPivot.y (-0.52) + sole.y (-0.75) - sole.h/2 (-0.03) = -1.300 === -PLAYER_BASE_Y!
    const makeLeg = (zOffset: number) => {
      const legPivot = new THREE.Group();
      legPivot.position.set(0, -0.52, zOffset);
      bodyGroup.add(legPivot);

      addOutlinedBox(legPivot, 0.22, 0.38, 0.22, skinMat, 0, -0.18, 0, 0.034);
      addOutlinedBox(legPivot, 0.22, 0.24, 0.22, sockMat, 0, -0.46, 0, 0.032);
      addOutlinedBox(legPivot, 0.38, 0.17, 0.24, sneakerMat, facing * 0.07, -0.635, 0, 0.032);
      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.06, 0.26), soleMat);
      sole.position.set(facing * 0.07, -0.75, 0);
      legPivot.add(sole);
      return legPivot;
    };

    const leftLegPivot = makeLeg(0.15);
    const rightLegPivot = makeLeg(-0.15);

    const shadowDisc = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 1.45), shadowMatBase.clone());
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.012;

    const activeRing = new THREE.Mesh(
      new THREE.RingGeometry(0.46, 0.62, 16),
      new THREE.MeshBasicMaterial({
        color: facing === 1 ? 0xfacc15 : 0xf87171,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    activeRing.rotation.x = -Math.PI / 2;
    activeRing.position.y = 0.022;
    activeRing.visible = false;

    const auraMat = createPlayerAuraMaterial();
    const auraMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 2.75), auraMat);
    auraMesh.position.set(0, 0.12, -0.34);
    auraMesh.renderOrder = 15;
    auraMesh.visible = false;
    bodyGroup.add(auraMesh);

    return {
      root,
      bodyGroup,
      headPivot,
      shootArmPivot,
      shootForearmGroup,
      offArmPivot,
      leftLegPivot,
      rightLegPivot,
      shadowDisc,
      activeRing,
      jerseyMat,
      shortsMat,
      skinMat,
      faceMat,
      hairMat,
      bandMat,
      sneakerMat,
      baseHairMesh,
      tallHairMesh,
      beardMesh,
      goateeMesh,
      heightScale: 1.0,
      widthScale: 1.0,
      headgearGroups,
      auraMesh,
      auraMat,
    };
  }

  /**
   * Builds a rich multi-layer 16-bit pixel-art parallax panorama (far sky/mountains + mid terrain/foliage + drifting sunlit clouds)
   * completely replacing crude primitive boxes!
   */
  private buildPixelArtArenaEnvironment(arenaId: Exclude<ArenaId, 'gym' | 'dungeon'>): THREE.Group {
    const group = new THREE.Group();
    const layers = createPixelArenaBackdrop(arenaId);

    // 1. Far scenic sky + distant peaks/skyline mural
    const farMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(54.0, 27.0),
      new THREE.MeshBasicMaterial({ map: layers.farTex }),
    );
    farMesh.position.set(0, 9.8, -14.5);
    group.add(farMesh);

    // 2. Drifting sunlit pixel clouds layer
    const clouds: THREE.Mesh[] = [];
    for (let c = 0; c < 2; c++) {
      const cloudMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(46.0, 10.5),
        new THREE.MeshBasicMaterial({
          map: layers.cloudTex,
          transparent: true,
          depthWrite: false,
        }),
      );
      cloudMesh.position.set(c === 0 ? 0 : -46.0, 12.2, -12.8);
      group.add(cloudMesh);
      clouds.push(cloudMesh);
    }
    this.parallaxCloudLayers[arenaId] = clouds;

    // 3. Midground detailed pixel-art cliffs, trees, rooftops or dome ribs
    const midMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(40.0, 20.0),
      new THREE.MeshBasicMaterial({
        map: layers.midTex,
        transparent: true,
        depthWrite: false,
      }),
    );
    midMesh.position.set(0, 7.6, -7.8);
    group.add(midMesh);
    this.parallaxMidLayers[arenaId] = midMesh;

    // 4. Unique 3D spectator ledge + animated 3D audience per arena!
    if (arenaId === 'rooftop') {
      const ledgeMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.9 });
      const railMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.65 });
      const ledge = new THREE.Mesh(new THREE.BoxGeometry(23.5, 0.72, 1.3), ledgeMat);
      ledge.position.set(0, 0.36, -4.95);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(23.5, 0.14, 0.12), railMat);
      rail.position.set(0, 1.12, -4.38);
      group.add(ledge, rail);
      this.attachArenaCrowd(group, 'rooftop', {
        rows: 1,
        cols: 15,
        startX: -10.2,
        endX: 10.2,
        baseY: 1.0,
        rowStepY: 0.5,
        baseZ: -4.85,
        rowStepZ: -0.6,
        shirtPalette: [0xea580c, 0xfacc15, 0x0f172a, 0x38bdf8, 0xdc2626, 0xf8fafc],
        skinPalette: [0xf3c69f, 0xdca173, 0xb87648, 0x7d4a26],
      });
    } else if (arenaId === 'lunar') {
      const podMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.35 });
      const trimMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
      const deck = new THREE.Mesh(new THREE.BoxGeometry(23.0, 0.64, 1.4), podMat);
      deck.position.set(0, 0.32, -5.0);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(23.0, 0.1, 0.12), trimMat);
      strip.position.set(0, 0.66, -4.34);
      group.add(deck, strip);
      this.attachArenaCrowd(group, 'lunar', {
        rows: 1,
        cols: 14,
        startX: -9.8,
        endX: 9.8,
        baseY: 0.96,
        rowStepY: 0.5,
        baseZ: -4.9,
        rowStepZ: -0.6,
        shirtPalette: [0xe2e8f0, 0x38bdf8, 0xf8fafc, 0xa855f7, 0xfacc15],
        skinPalette: [0x0ea5e9, 0x38bdf8, 0x7dd3fc],
      });
    }

    return group;
  }

  private buildIceEnvironment(): { group: THREE.Group; snowMesh: THREE.InstancedMesh } {
    const group = this.buildPixelArtArenaEnvironment('ice');
    const snowGround = new THREE.Mesh(
      new THREE.PlaneGeometry(110, 40),
      new THREE.MeshStandardMaterial({ color: 0xe6f4fb, roughness: 0.9 }),
    );
    snowGround.rotation.x = -Math.PI / 2;
    snowGround.position.set(0, -0.41, -10);
    group.add(snowGround);

    // Alpine timber stands + bundled winter spectators
    const timberMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 });
    const snowCapMat = new THREE.MeshStandardMaterial({ color: 0xf0f9ff, roughness: 0.8 });
    const bench = new THREE.Mesh(new THREE.BoxGeometry(22.5, 0.65, 1.3), timberMat);
    bench.position.set(0, 0.32, -4.95);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(22.5, 0.12, 1.35), snowCapMat);
    cap.position.set(0, 0.68, -4.95);
    group.add(bench, cap);
    this.attachArenaCrowd(group, 'ice', {
      rows: 1,
      cols: 14,
      startX: -9.6,
      endX: 9.6,
      baseY: 1.0,
      rowStepY: 0.5,
      baseZ: -4.9,
      rowStepZ: -0.6,
      shirtPalette: [0x0284c7, 0xdc2626, 0x16a34a, 0xfacc15, 0x6366f1, 0xf8fafc],
      skinPalette: [0xf3c69f, 0xdca173, 0xb87648],
    });

    // Falling crisp pixel snowflakes
    const snowMesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.14, 0.14, 0.14),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
      36,
    );
    group.add(snowMesh);

    return { group, snowMesh };
  }

  private buildBeachEnvironment(): THREE.Group {
    const group = this.buildPixelArtArenaEnvironment('beach');
    const sand = new THREE.Mesh(
      new THREE.PlaneGeometry(110, 32),
      new THREE.MeshStandardMaterial({ color: 0xe6c38d, roughness: 0.92 }),
    );
    sand.rotation.x = -Math.PI / 2;
    sand.position.set(0, -0.41, 2);
    group.add(sand);

    // Boardwalk pier railing + beach crowd
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.88 });
    const pier = new THREE.Mesh(new THREE.BoxGeometry(23.0, 0.62, 1.3), woodMat);
    pier.position.set(0, 0.31, -4.95);
    group.add(pier);
    this.attachArenaCrowd(group, 'beach', {
      rows: 1,
      cols: 15,
      startX: -10.0,
      endX: 10.0,
      baseY: 0.92,
      rowStepY: 0.5,
      baseZ: -4.9,
      rowStepZ: -0.6,
      shirtPalette: [0x14b8a6, 0xf43f5e, 0xfacc15, 0xfb923c, 0x38bdf8, 0xf8fafc],
      skinPalette: [0xf3c69f, 0xdca173, 0xb87648, 0x7d4a26],
    });

    // Animated rolling whitecap ocean crests
    const waveMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
    for (let i = 0; i < 3; i++) {
      const wave = new THREE.Mesh(new THREE.BoxGeometry(34, 0.08, 0.36), waveMat);
      wave.position.set(0, -0.25, -7.2 - i * 2.2);
      group.add(wave);
      this.beachWaves.push(wave);
    }

    // Crisp gliding pixel seagulls
    const gullMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    for (let i = 0; i < 3; i++) {
      const gull = new THREE.Group();
      const leftWing = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.07, 0.12), gullMat);
      leftWing.position.set(-0.2, 0, 0);
      const rightWing = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.07, 0.12), gullMat);
      rightWing.position.set(0.2, 0, 0);
      gull.add(leftWing, rightWing);
      gull.position.set(-8 + i * 7, 7.8 + (i % 2) * 1.1, -9.5);
      group.add(gull);
      this.beachGulls.push(gull);
    }

    return group;
  }

  private buildDungeonEnvironment(): THREE.Group {
    const group = new THREE.Group();
    const stoneDark = new THREE.MeshStandardMaterial({ color: 0x1c1728, roughness: 0.92 });
    const stoneMid = new THREE.MeshStandardMaterial({ color: 0x2d2640, roughness: 0.88 });
    const runeMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });

    // Back coliseum wall
    const wall = new THREE.Mesh(new THREE.BoxGeometry(42, 18, 1.2), stoneDark);
    wall.position.set(0, 7.5, -7.8);
    group.add(wall);

    // 3D carved stone pillars, arches & flickering pixel braziers
    for (let i = -3; i <= 3; i++) {
      const px = i * 4.2;
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.15, 11.5, 1.35), stoneMid);
      pillar.position.set(px, 5.5, -6.5);
      group.add(pillar);

      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.55, 1.6), stoneDark);
      cap.position.set(px, 11.2, -6.5);
      group.add(cap);

      const runeStrip = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.8, 0.12), runeMat);
      runeStrip.position.set(px, 4.6, -5.78);
      group.add(runeStrip);

      // Flickering pixel torch flame on each pillar
      const torch = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.62, 0.42),
        new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xf97316 : 0xfacc15 }),
      );
      torch.position.set(px, 7.3, -5.65);
      group.add(torch);
      this.dungeonTorches.push(torch);
    }

    // Tiered stone coliseum ledges + hooded dungeon crowd with glowing eyes
    for (let row = 0; row < 2; row++) {
      const tier = new THREE.Mesh(new THREE.BoxGeometry(24.0, 0.62, 1.05), stoneMid);
      tier.position.set(0, 0.31 + row * 0.64, -4.7 - row * 0.72);
      group.add(tier);
    }
    this.attachArenaCrowd(group, 'dungeon', {
      rows: 2,
      cols: 14,
      startX: -10.2,
      endX: 10.2,
      baseY: 0.94,
      rowStepY: 0.66,
      baseZ: -4.65,
      rowStepZ: -0.72,
      shirtPalette: [0x3b0764, 0x581c87, 0x7c2d12, 0x1e1b4b, 0x4c1d95],
      skinPalette: [0xfacc15, 0xf97316, 0x38bdf8, 0xe879f9],
    });

    return group;
  }

  public applyArenaTheme(arenaId: ArenaId): void {
    this.currentArenaId = arenaId;
    const cfg = ARENAS[arenaId];
    this.scene.background = this.skyMaterials[arenaId];
    this.scene.fog = new THREE.Fog(cfg.fogHex, cfg.fogNear, cfg.fogFar);

    this.keyLight.color.setHex(cfg.keyLightHex);
    this.keyLight.intensity = cfg.keyLightIntensity;
    this.hemiLight.color.setHex(cfg.hemiSkyHex);
    this.hemiLight.groundColor.setHex(cfg.hemiGroundHex);
    this.hemiLight.intensity = cfg.hemiIntensity;

    this.courtMesh.material = this.courtMaterials[arenaId];

    (Object.keys(this.arenaGroups) as ArenaId[]).forEach((id) => {
      this.arenaGroups[id].visible = id === arenaId;
    });
  }

  public spawnParticles(
    x: number,
    y: number,
    count: number,
    colorHex: number,
    speed = 5.5,
    size = 0.14,
  ): void {
    const scaledCount = Math.max(1, Math.round(count * this.particleBudgetMult));
    for (let i = 0; i < scaledCount; i++) {
      const slot = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;

      const angle = Math.random() * Math.PI * 2;
      const spd = speed * (0.35 + Math.random() * 0.75);
      slot.active = true;
      slot.x = x + (Math.random() - 0.5) * 0.22;
      slot.y = y + (Math.random() - 0.5) * 0.22;
      slot.z = (Math.random() - 0.5) * 0.45;
      slot.vx = Math.cos(angle) * spd;
      slot.vy = Math.sin(angle) * spd + 1.8;
      slot.vz = (Math.random() - 0.5) * 2.2;
      slot.maxLife = 0.35 + Math.random() * 0.35;
      slot.life = slot.maxLife;
      slot.size = size * (0.7 + Math.random() * 0.65);
      slot.color.setHex(colorHex);
    }
  }

  private spawnShockwave(
    x: number,
    y: number,
    colorA: number,
    colorB: number,
    scale = 1.2,
    duration = 0.36,
    spikes = 14.0,
  ): void {
    const slot = this.shockwavePool[this.shockwaveCursor];
    this.shockwaveCursor = (this.shockwaveCursor + 1) % this.shockwavePool.length;
    slot.mesh.position.set(x, y, 0.52);
    slot.mesh.visible = true;
    slot.mesh.scale.setScalar(scale);
    slot.mat.uniforms.uColorA.value.setHex(colorA);
    slot.mat.uniforms.uColorB.value.setHex(colorB);
    slot.mat.uniforms.uSpikes.value = spikes;
    slot.mat.uniforms.uProgress.value = 0;
    slot.mat.uniforms.uIntensity.value = 1.2;
    slot.maxTime = duration;
    slot.timer = duration;
    slot.baseScale = scale;
  }

  private triggerAbilityVfx(
    charId: CharacterId,
    x: number,
    y: number,
    team: 'blue' | 'red' | undefined,
    primaryHex: number,
    accentHex: number,
  ): void {
    const slot = this.abilityVfxPool[this.abilityVfxCursor];
    this.abilityVfxCursor = (this.abilityVfxCursor + 1) % this.abilityVfxPool.length;
    const facing: 1 | -1 = team === 'red' ? -1 : 1;

    slot.charId = charId;
    slot.facing = facing;
    slot.originX = x;
    slot.originY = y;
    slot.maxTime = 0.92;
    slot.timer = slot.maxTime;
    slot.root.visible = true;
    slot.root.position.set(x, y, 0.2);

    slot.ringA.visible = false;
    slot.ringB.visible = false;
    slot.beam.visible = false;
    slot.ghostA.visible = false;
    slot.ghostB.visible = false;
    slot.cone.visible = false;
    slot.reticle.visible = false;
    slot.crack.visible = false;
    slot.shield.visible = false;

    (slot.ringA.material as THREE.MeshBasicMaterial).color.setHex(accentHex);
    (slot.ringB.material as THREE.MeshBasicMaterial).color.setHex(primaryHex);
    (slot.beam.material as THREE.MeshBasicMaterial).color.setHex(accentHex);
    (slot.ghostA.material as THREE.MeshBasicMaterial).color.setHex(accentHex);
    (slot.ghostB.material as THREE.MeshBasicMaterial).color.setHex(primaryHex);
    (slot.cone.material as THREE.MeshBasicMaterial).color.setHex(accentHex);
    (slot.reticle.material as THREE.MeshBasicMaterial).color.setHex(accentHex);
    (slot.crack.material as THREE.MeshBasicMaterial).color.setHex(accentHex);
    (slot.shield.material as THREE.MeshBasicMaterial).color.setHex(accentHex);

    // Map all 45 characters to distinct 3D visual archetypes
    switch (charId) {
      case 'char_luka':
      case 'char_tatum':
      case 'char_brunson':
      case 'char_hakeem':
      case 'char_pippen':
        // Decoy / stepback / dream-shake afterimage clones
        slot.ghostA.visible = true;
        slot.ghostB.visible = true;
        slot.ringA.visible = true;
        break;
      case 'char_curry':
      case 'char_kd':
      case 'char_jokic':
      case 'char_kobe':
      case 'char_bird':
      case 'char_duncan':
      case 'char_trae':
      case 'char_booker':
        // Sniper / sky-arc laser sightline & target reticle
        slot.beam.visible = true;
        slot.reticle.visible = true;
        slot.ringB.visible = true;
        break;
      case 'char_giannis':
      case 'char_ad':
      case 'char_kat':
      case 'char_westbrook':
      case 'char_drj':
      case 'char_muggsy':
      case 'char_shai':
      case 'char_wade':
        // Directional shock-cone / slipstream / jet plume
        slot.cone.visible = true;
        slot.ringA.visible = true;
        slot.beam.visible = charId === 'char_wade' || charId === 'char_drj';
        break;
      case 'char_embiid':
      case 'char_ai':
      case 'char_kg':
      case 'char_shaq':
      case 'char_russell':
        // Ground-cracking shockwave / backboard shatter wave
        slot.crack.visible = true;
        slot.ringA.visible = true;
        slot.ringB.visible = true;
        break;
      case 'char_harden':
      case 'char_cade':
      case 'char_kawhi':
      case 'char_rodman':
      case 'char_kyrie':
        // Orbital shield / gyro ring / vortex clamp
        slot.shield.visible = true;
        slot.ringA.visible = true;
        slot.ringB.visible = true;
        break;
      default:
        // Vertical reach / hover / lightning / skyhook / showtime rings + reticle
        slot.ringA.visible = true;
        slot.ringB.visible = true;
        slot.reticle.visible = true;
        slot.beam.visible = charId === 'char_wemby' || charId === 'char_flagg' || charId === 'char_kareem' || charId === 'char_lamelo';
        break;
    }
  }

  private updateAbilityVfx(dt: number): void {
    for (const slot of this.abilityVfxPool) {
      if (slot.timer <= 0) continue;
      slot.timer = Math.max(0, slot.timer - dt);
      const prog = 1 - slot.timer / Math.max(0.01, slot.maxTime);
      const fade = Math.max(0, 1 - Math.pow(prog, 1.4));
      const f = slot.facing;

      if (slot.ringA.visible) {
        slot.ringA.position.set(0, -0.3 + prog * 1.45, 0);
        slot.ringA.scale.setScalar(0.65 + prog * 1.85);
        slot.ringA.rotation.z = prog * 7.5;
        (slot.ringA.material as THREE.MeshBasicMaterial).opacity = fade * 0.9;
      }
      if (slot.ringB.visible) {
        slot.ringB.position.set(0, 0.35 + Math.sin(prog * Math.PI) * 0.55, 0);
        slot.ringB.scale.setScalar(0.55 + prog * 1.55);
        slot.ringB.rotation.set(prog * 4, prog * 5, prog * 6);
        (slot.ringB.material as THREE.MeshBasicMaterial).opacity = fade * 0.82;
      }
      if (slot.ghostA.visible) {
        const spread = 0.55 + prog * 1.35;
        slot.ghostA.position.set(-f * spread, 0.1, -0.15);
        slot.ghostB.position.set(f * spread * 0.65, 0.25, -0.2);
        slot.ghostA.rotation.z = -f * prog * 0.28;
        slot.ghostB.rotation.z = f * prog * 0.22;
        (slot.ghostA.material as THREE.MeshBasicMaterial).opacity = fade * 0.58;
        (slot.ghostB.material as THREE.MeshBasicMaterial).opacity = fade * 0.48;
      }
      if (slot.beam.visible) {
        const isVertical = slot.charId === 'char_wemby' || slot.charId === 'char_flagg' || slot.charId === 'char_kareem';
        if (isVertical) {
          slot.beam.position.set(0, 1.2 + prog * 0.7, 0.05);
          slot.beam.rotation.z = Math.PI / 2;
          slot.beam.scale.set(0.6 + prog * 0.7, 1.2, 1);
        } else {
          slot.beam.position.set(f * (1.8 + prog * 1.4), 0.75 + prog * 0.4, 0.05);
          slot.beam.rotation.z = f * 0.22;
          slot.beam.scale.set(0.5 + prog * 0.9, Math.max(0.25, fade), 1);
        }
        (slot.beam.material as THREE.MeshBasicMaterial).opacity = fade * 0.88;
      }
      if (slot.cone.visible) {
        const downward = slot.charId === 'char_ad' || slot.charId === 'char_westbrook';
        slot.cone.position.set(downward ? 0 : f * (0.85 + prog * 1.1), downward ? -0.45 - prog * 0.4 : 0.25, 0);
        slot.cone.rotation.z = downward ? Math.PI : -f * (Math.PI / 2);
        slot.cone.scale.set(0.75 + prog * 0.85, 0.85 + prog * 0.65, 0.75 + prog * 0.85);
        (slot.cone.material as THREE.MeshBasicMaterial).opacity = fade * 0.76;
      }
      if (slot.reticle.visible) {
        slot.reticle.position.set(f * (1.4 + prog * 1.8), 1.0 + prog * 0.65, 0.2);
        slot.reticle.rotation.z = -prog * 6.0;
        slot.reticle.scale.setScalar(1.3 - prog * 0.45);
        (slot.reticle.material as THREE.MeshBasicMaterial).opacity = fade * 0.92;
      }
      if (slot.crack.visible) {
        slot.crack.position.set(0, -slot.originY + 0.08, 0.08);
        slot.crack.scale.set(0.5 + prog * 1.9, 1, 0.8 + prog * 1.4);
        (slot.crack.material as THREE.MeshBasicMaterial).opacity = fade * 0.9;
      }
      if (slot.shield.visible) {
        slot.shield.position.set(0, 0.2, 0);
        slot.shield.rotation.set(prog * 3.2, prog * 5.0, prog * 2.1);
        slot.shield.scale.setScalar(0.75 + Math.sin(prog * Math.PI) * 0.65);
        (slot.shield.material as THREE.MeshBasicMaterial).opacity = fade * 0.8;
      }

      if (slot.timer <= 0) {
        slot.root.visible = false;
      }
    }
  }

  public handlePhysicsEvents(events: PhysicsEvent[], _world?: PhysicsWorld): void {
    const fxPalette = EFFECT_PALETTES[this.equippedCosmetics.effect] ?? EFFECT_PALETTES.fx_classic;

    for (const ev of events) {
      if (ev.type === 'jump') {
        this.spawnParticles(ev.x, 0.08, 5, 0xfef3c7, 2.5, 0.11);
      } else if (ev.type === 'rim_hit') {
        this.spawnParticles(ev.x, ev.y, 9, 0xfb923c, 4.8, 0.13);
      } else if (ev.type === 'fumble') {
        this.spawnParticles(ev.x, ev.y, 12, 0xf87171, 4.5, 0.13);
      } else if (ev.type === 'skill') {
        const ch = ev.characterId ? getCharacterById(ev.characterId) : null;
        const chHex = ch ? parseInt(ch.trimHex.replace('#', ''), 16) : 0x38bdf8;
        const primaryHex = ch ? parseInt(ch.jerseyHex.replace('#', ''), 16) : 0xfacc15;
        const skillHex = Number.isFinite(chHex) ? chHex : 0x38bdf8;
        const secHex = Number.isFinite(primaryHex) ? primaryHex : 0xfacc15;
        this.spawnShockwave(ev.x, ev.y + 0.25, skillHex, secHex, 1.85, 0.44, 18.0);
        this.triggerAbilityVfx(ev.characterId ?? 'char_custom', ev.x, ev.y, ev.team, secHex, skillHex);
        this.spawnParticles(ev.x, ev.y, 24, skillHex, 7.8, 0.16);
        this.spawnParticles(ev.x, ev.y, 14, secHex, 6.2, 0.14);
        this.spawnParticles(ev.x, ev.y, 10, 0xffffff, 5.4, 0.12);
      } else if (ev.type === 'jelly_lay') {
        const [c1, c2] = fxPalette.green;
        this.spawnShockwave(ev.x, ev.y, 0x38bdf8, c1, 1.5, 0.38, 16.0);
        this.spawnParticles(ev.x, ev.y, 20, 0x38bdf8, 6.5, 0.15);
        this.spawnParticles(ev.x, ev.y, 14, c2, 5.4, 0.13);
      } else if (ev.type === 'distract') {
        this.spawnParticles(ev.x, ev.y, 8, 0xfacc15, 4.8, 0.11);
      } else if (ev.type === 'green_release') {
        const [c1, c2, c3] = fxPalette.green;
        this.spawnShockwave(ev.x, ev.y, c1, c2, 1.45, 0.36, 16.0);
        this.stealImpactGroup.position.set(ev.x, ev.y, 0.42);
        this.stealImpactGroup.visible = true;
        this.stealImpactGroup.scale.setScalar(0.32);
        (this.stealImpactRing.material as THREE.MeshBasicMaterial).color.setHex(c1);
        this.stealImpactMaxTime = 0.28;
        this.stealImpactTimer = 0.28;
        this.spawnParticles(ev.x, ev.y, 20, c1, 6.8, 0.15);
        this.spawnParticles(ev.x, ev.y, 14, c2, 5.6, 0.13);
        this.spawnParticles(ev.x, ev.y, 8, c3, 4.8, 0.11);
      } else if (ev.type === 'steal') {
        const [c1, c2, c3] = fxPalette.steal;
        this.spawnShockwave(ev.x, ev.y, c1, c2, 1.25, 0.3, 12.0);
        this.stealImpactGroup.position.set(ev.x, ev.y, 0.42);
        this.stealImpactGroup.visible = true;
        this.stealImpactGroup.scale.setScalar(0.28);
        (this.stealImpactRing.material as THREE.MeshBasicMaterial).color.setHex(c1);
        this.stealImpactMaxTime = 0.24;
        this.stealImpactTimer = 0.24;
        this.spawnParticles(ev.x, ev.y, 16, c1, 6.8, 0.14);
        this.spawnParticles(ev.x, ev.y, 10, c2, 5.8, 0.12);
        this.spawnParticles(ev.x, ev.y, 8, c3, 5.2, 0.11);
      } else if (ev.type === 'block') {
        const [c1, c2, c3] = fxPalette.block;
        this.spawnShockwave(ev.x, ev.y, c1, c2, 1.55, 0.34, 16.0);
        this.blockImpactGroup.position.set(ev.x, ev.y, 0.45);
        this.blockImpactGroup.visible = true;
        this.blockImpactGroup.scale.setScalar(0.32);
        (this.blockImpactRing.material as THREE.MeshBasicMaterial).color.setHex(c1);
        this.blockImpactScaleMult = 1.05;
        this.blockImpactMaxTime = 0.3;
        this.blockImpactTimer = 0.3;
        this.spawnParticles(ev.x, ev.y, 20, c1, 8.2, 0.16);
        this.spawnParticles(ev.x, ev.y, 14, c2, 6.8, 0.14);
        this.spawnParticles(ev.x, ev.y, 8, c3, 5.8, 0.12);
        this.crowdCheerTimer = 1.15;
      } else if (ev.type === 'posterizer') {
        const [c1, c2, c3] = fxPalette.poster;
        const [g1] = fxPalette.green;
        this.spawnShockwave(ev.x, ev.y, c1, g1, 2.45, 0.58, 20.0);
        this.spawnShockwave(ev.x, ev.y, c2, c3, 1.9, 0.42, 12.0);
        this.blockImpactGroup.position.set(ev.x, ev.y, 0.52);
        this.blockImpactGroup.visible = true;
        this.blockImpactGroup.scale.setScalar(0.55);
        (this.blockImpactRing.material as THREE.MeshBasicMaterial).color.setHex(g1);
        this.blockImpactScaleMult = 1.78;
        this.blockImpactMaxTime = 0.55;
        this.blockImpactTimer = 0.55;
        this.spawnParticles(ev.x, ev.y, 34, c1, 11.2, 0.22);
        this.spawnParticles(ev.x, ev.y, 26, g1, 9.6, 0.19);
        this.spawnParticles(ev.x, ev.y, 18, c2, 8.6, 0.18);
        this.spawnParticles(ev.x, ev.y, 14, c3, 7.6, 0.16);
        this.crowdCheerTimer = 2.4;
      } else if (ev.type === 'finishing_fx') {
        this.triggerFinishingFx(ev.x, ev.y, ev.finishingId ?? this.equippedCosmetics.finishing);
      } else if (ev.type === 'dunk') {
        const [c1, c2] = fxPalette.poster;
        this.spawnShockwave(ev.x, ev.y, c1, c2, 1.75, 0.42, 16.0);
        this.spawnParticles(ev.x, ev.y, 26, 0xfacc15, 8.8, 0.18);
        this.spawnParticles(ev.x, ev.y, 18, c1, 7.2, 0.16);
        this.crowdCheerTimer = 1.75;
      } else if (ev.type === 'and_one') {
        this.spawnShockwave(ev.x, ev.y, 0x38bdf8, 0xfacc15, 1.65, 0.4, 14.0);
        this.spawnParticles(ev.x, ev.y, 24, 0x38bdf8, 7.8, 0.17);
        this.spawnParticles(ev.x, ev.y, 18, 0xfacc15, 6.8, 0.16);
        this.crowdCheerTimer = 1.9;
      } else if (ev.type === 'swish' || ev.type === 'score') {
        const teamHex = ev.isGreen ? fxPalette.green[0] : ev.team === 'blue' ? 0xfacc15 : 0xf87171;
        if (ev.isGreen) {
          this.spawnShockwave(ev.x, ev.y, fxPalette.green[0], fxPalette.green[1], 1.5, 0.36, 16.0);
        }
        this.spawnParticles(ev.x, ev.y, ev.isGreen ? 26 : 16, teamHex, 6.8, 0.16);
        this.crowdCheerTimer = 1.5;
      }
    }
  }

  private triggerFinishingFx(x: number, y: number, id: FinishingEffectId): void {
    this.finishingFxActiveId = id;
    this.finishingFxHoopSide = x >= 0 ? 1 : -1;
    this.finishingFxShattered = false;
    this.finishingFxX = x;
    this.finishingFxY = y;
    this.finishingFxDuration = id === 'fin_black_hole' ? 1.85 : 1.7;
    this.finishingFxTimer = this.finishingFxDuration;
    this.finishingFxGroup.position.set(x, y, 0.12);
    this.finishingFxGroup.visible = true;

    this.finFlamePillars.forEach((m) => (m.visible = false));
    this.finLightningBolts.forEach((m) => (m.visible = false));
    this.finShockRing.visible = false;
    this.finVortexCore.visible = false;
    this.finVortexRing.visible = false;
    this.finIceSpikes.forEach((m) => (m.visible = false));
    this.finSpotlightLeft.visible = false;
    this.finSpotlightRight.visible = false;
    this.finDragonPillar.visible = false;
    this.finDragonRings.forEach((m) => (m.visible = false));
    this.finDragonHeadGroup.visible = false;
    this.finSmokePuffs.forEach((m) => (m.visible = false));
    this.finFireworkBursts.forEach((m) => (m.visible = false));
    // Keep finishing effects strictly pixel-blocky (disable smooth plasma disc)
    this.finPlasmaDisk.visible = false;
    this.finPlasmaMat.uniforms.uProgress.value = 0;

    if (id === 'fin_rim_inferno') {
      this.finPlasmaMat.uniforms.uColorCore.value.setHex(0xfef08a);
      this.finPlasmaMat.uniforms.uColorEdge.value.setHex(0xef4444);
      this.finPlasmaMat.uniforms.uSwirl.value = 6.5;
      this.finPlasmaMat.uniforms.uArms.value = 7.0;
      this.finFlamePillars.forEach((m) => (m.visible = true));
      this.finSmokePuffs.forEach((m) => (m.visible = true));
      this.spawnShockwave(x, y, 0xf97316, 0xfef08a, 2.35, 0.58, 18.0);
      this.spawnParticles(x, y, 36, 0xf97316, 9.6, 0.24);
      this.spawnParticles(x, y + 0.35, 24, 0xfde047, 8.0, 0.2);
      this.spawnParticles(x, y + 0.2, 18, 0xdc2626, 7.0, 0.22);
    } else if (id === 'fin_lightning_strike') {
      this.finPlasmaMat.uniforms.uColorCore.value.setHex(0xffffff);
      this.finPlasmaMat.uniforms.uColorEdge.value.setHex(0x38bdf8);
      this.finPlasmaMat.uniforms.uSwirl.value = 9.0;
      this.finPlasmaMat.uniforms.uArms.value = 10.0;
      this.finLightningBolts.forEach((m) => (m.visible = true));
      this.finSmokePuffs.forEach((m) => (m.visible = true));
      this.finShockRing.visible = true;
      (this.finShockRing.material as THREE.MeshBasicMaterial).color.setHex(0x38bdf8);
      this.spawnShockwave(x, y, 0x38bdf8, 0xffffff, 2.55, 0.54, 22.0);
      this.spawnParticles(x, y, 38, 0x38bdf8, 10.8, 0.2);
      this.spawnParticles(x, y, 22, 0xffffff, 9.0, 0.18);
    } else if (id === 'fin_black_hole') {
      this.finPlasmaMat.uniforms.uColorCore.value.setHex(0xc084fc);
      this.finPlasmaMat.uniforms.uColorEdge.value.setHex(0x4c1d95);
      this.finPlasmaMat.uniforms.uSwirl.value = 13.0;
      this.finPlasmaMat.uniforms.uArms.value = 5.0;
      this.finVortexCore.visible = true;
      this.finVortexRing.visible = true;
      this.spawnShockwave(x, y, 0xa855f7, 0x22d3ee, 2.5, 0.65, 14.0);
      this.spawnParticles(x, y, 36, 0xa855f7, 9.4, 0.21);
      this.spawnParticles(x, y, 22, 0x22d3ee, 8.2, 0.18);
    } else if (id === 'fin_ice_shatter') {
      this.finPlasmaMat.uniforms.uColorCore.value.setHex(0xe0f2fe);
      this.finPlasmaMat.uniforms.uColorEdge.value.setHex(0x0284c7);
      this.finPlasmaMat.uniforms.uSwirl.value = 3.5;
      this.finPlasmaMat.uniforms.uArms.value = 6.0;
      this.finShockRing.visible = false;
      this.spawnShockwave(x, y + 0.2, 0x7dd3fc, 0xffffff, 1.9, 0.45, 12.0);
      this.spawnParticles(x, y + 0.25, 24, 0xe0f2fe, 5.4, 0.17);
    } else if (id === 'fin_confetti_cannon') {
      this.finPlasmaMat.uniforms.uColorCore.value.setHex(0xfef08a);
      this.finPlasmaMat.uniforms.uColorEdge.value.setHex(0xec4899);
      this.finPlasmaMat.uniforms.uSwirl.value = 5.0;
      this.finPlasmaMat.uniforms.uArms.value = 8.0;
      this.finSpotlightLeft.visible = true;
      this.finSpotlightRight.visible = true;
      this.finFireworkBursts.forEach((m) => (m.visible = true));
      this.spawnShockwave(x, y + 0.15, 0xfacc15, 0xec4899, 2.35, 0.55, 18.0);
      const confettiCols = [0xfacc15, 0xec4899, 0x38bdf8, 0x22c55e, 0xf97316];
      confettiCols.forEach((hex) => this.spawnParticles(x, y + 0.25, 14, hex, 10.2, 0.2));
    } else if (id === 'fin_meteor_boom') {
      this.finPlasmaMat.uniforms.uColorCore.value.setHex(0xfacc15);
      this.finPlasmaMat.uniforms.uColorEdge.value.setHex(0x10b981);
      this.finPlasmaMat.uniforms.uSwirl.value = 8.0;
      this.finPlasmaMat.uniforms.uArms.value = 8.0;
      this.finDragonPillar.visible = true;
      this.finDragonRings.forEach((m) => (m.visible = true));
      this.finDragonHeadGroup.visible = true;
      // Aim dragon head bursting inward from backboard toward court center
      this.finDragonHeadGroup.rotation.y = this.finishingFxHoopSide === 1 ? Math.PI : 0;
      this.spawnShockwave(x, y, 0x10b981, 0xfacc15, 2.6, 0.6, 20.0);
      this.spawnParticles(x, y, 36, 0x10b981, 10.4, 0.22);
      this.spawnParticles(x, y + 0.5, 28, 0xf97316, 9.2, 0.2);
    }
  }

  private updateFinishingFx(dt: number, elapsedTime: number): void {
    // Always tick GLSL shockwave bursts even when no finishing FX is active
    for (const slot of this.shockwavePool) {
      if (slot.timer <= 0) continue;
      slot.timer = Math.max(0, slot.timer - dt);
      const p = 1 - slot.timer / Math.max(0.01, slot.maxTime);
      slot.mat.uniforms.uProgress.value = p;
      slot.mat.uniforms.uTime.value = elapsedTime;
      slot.mesh.scale.setScalar(slot.baseScale * (0.75 + p * 0.85));
      if (slot.timer <= 0) {
        slot.mesh.visible = false;
      }
    }

    if (this.finishingFxTimer <= 0) return;
    this.finishingFxTimer = Math.max(0, this.finishingFxTimer - dt);
    const prog = 1 - this.finishingFxTimer / this.finishingFxDuration;
    const fade = Math.max(0, 1 - Math.pow(prog, 1.55));
    const id = this.finishingFxActiveId;
    const inward = -this.finishingFxHoopSide;
    this.finPlasmaMat.uniforms.uProgress.value = prog;
    this.finPlasmaMat.uniforms.uTime.value = elapsedTime;
    this.finPlasmaDisk.scale.setScalar(0.85 + Math.sin(prog * Math.PI) * 0.68);

    if (id === 'fin_rim_inferno') {
      for (let i = 0; i < this.finFlamePillars.length; i++) {
        const a = (i / this.finFlamePillars.length) * Math.PI * 2 + prog * 4.4;
        const r = 0.58 + Math.sin(prog * Math.PI) * 0.28;
        const hScale = Math.max(0.2, (1.15 + Math.sin(prog * 20 + i) * 0.42) * fade * 2.0);
        const f = this.finFlamePillars[i];
        f.position.set(Math.cos(a) * r, 0.35 * hScale - prog * 0.42, Math.sin(a) * r);
        f.scale.set(1.05 + fade * 0.45, hScale, 1.05 + fade * 0.45);
        (f.material as THREE.MeshBasicMaterial).opacity = fade * 0.95;
      }
      for (let i = 0; i < this.finSmokePuffs.length; i++) {
        const sm = this.finSmokePuffs[i];
        sm.position.set(inward * (0.1 + i * 0.14) + Math.sin(prog * 6 + i) * 0.2, 0.7 + prog * (1.8 + i * 0.3), -0.15);
        sm.scale.setScalar(0.75 + prog * (1.1 + i * 0.12));
        (sm.material as THREE.MeshBasicMaterial).opacity = fade * 0.62;
      }
      if (Math.random() < 0.65 && fade > 0.15) {
        this.spawnParticles(
          this.finishingFxX + (Math.random() - 0.5) * 1.25,
          this.finishingFxY + 0.2,
          2,
          Math.random() < 0.45 ? 0xf97316 : Math.random() < 0.7 ? 0xfde047 : 0xdc2626,
          6.0,
          0.17,
        );
      }
    } else if (id === 'fin_lightning_strike') {
      const pulse = Math.abs(Math.sin(prog * 24)) * fade;
      for (let i = 0; i < this.finLightningBolts.length; i++) {
        const b = this.finLightningBolts[i];
        if (i < 5) {
          const jitterX = (i % 2 === 0 ? 1 : -1) * (0.34 - i * 0.03) + Math.sin(prog * 55 + i) * 0.16;
          b.position.set(jitterX, 0.65 + i * 1.18, 0.08);
          b.rotation.z = i % 2 === 0 ? -0.26 : 0.26;
        } else {
          // Forked side branches exploding off the main bolt
          const dir = i === 5 ? -1 : 1;
          b.position.set(dir * (0.75 + prog * 0.4), 1.45 + (i - 5) * 0.55, 0.12);
          b.rotation.z = dir * 0.78;
        }
        b.scale.set(1.3 + pulse * 0.9, 1, 1);
        (b.material as THREE.MeshBasicMaterial).opacity = Math.min(1, pulse * 1.4);
      }
      for (let i = 0; i < this.finSmokePuffs.length; i++) {
        const sm = this.finSmokePuffs[i];
        sm.position.set(inward * 0.25 + (i % 2 === 0 ? 0.35 : -0.35), 0.5 + prog * (1.6 + i * 0.28), -0.15);
        sm.scale.setScalar(0.65 + prog * 1.25);
        (sm.material as THREE.MeshBasicMaterial).opacity = fade * 0.58;
      }
      this.finShockRing.scale.setScalar(0.5 + prog * 4.0);
      (this.finShockRing.material as THREE.MeshBasicMaterial).opacity = fade * 0.95;
      if (Math.random() < 0.5 && fade > 0.2) {
        this.spawnParticles(this.finishingFxX, this.finishingFxY + 0.25, 2, 0x38bdf8, 8.6, 0.14);
      }
    } else if (id === 'fin_black_hole') {
      const coreScale = prog < 0.72 ? 0.45 + (prog / 0.72) * 1.65 : Math.max(0.05, (1 - prog) * 5.2);
      this.finVortexCore.position.set(inward * 0.35, 0.1, 0.15);
      this.finVortexCore.scale.setScalar(coreScale);
      (this.finVortexCore.material as THREE.MeshBasicMaterial).opacity = fade;
      this.finVortexRing.position.set(inward * 0.35, 0.1, 0.18);
      this.finVortexRing.rotation.set(prog * 9.5, prog * 5.5, prog * 12.0);
      this.finVortexRing.scale.setScalar(0.75 + Math.sin(prog * Math.PI) * 1.85);
      (this.finVortexRing.material as THREE.MeshBasicMaterial).opacity = fade * 0.96;
      if (Math.random() < 0.55 && fade > 0.18) {
        this.spawnParticles(this.finishingFxX + inward * 0.35, this.finishingFxY + 0.15, 2, 0xc084fc, 6.8, 0.15);
      }
    } else if (id === 'fin_ice_shatter') {
      if (prog < 0.36) {
        this.finIceSpikes.forEach((sp) => (sp.visible = false));
        this.finShockRing.visible = false;
      } else {
        if (!this.finishingFxShattered) {
          this.finishingFxShattered = true;
          this.finIceSpikes.forEach((sp) => (sp.visible = true));
          this.finShockRing.visible = true;
          (this.finShockRing.material as THREE.MeshBasicMaterial).color.setHex(0xe0f2fe);
          this.spawnParticles(this.finishingFxX, this.finishingFxY + 0.35, 36, 0x7dd3fc, 10.8, 0.21);
          this.spawnParticles(this.finishingFxX, this.finishingFxY + 0.35, 24, 0xffffff, 9.2, 0.18);
        }
        const shatterProg = (prog - 0.36) / 0.64;
        const shatterFade = Math.max(0, 1 - shatterProg);
        for (let i = 0; i < this.finIceSpikes.length; i++) {
          const a = (i / this.finIceSpikes.length) * Math.PI * 2 + 0.2;
          const dist = 0.35 + shatterProg * 3.3;
          const sp = this.finIceSpikes[i];
          sp.position.set(
            Math.cos(a) * dist,
            Math.sin(a) * dist * 0.9 + 0.2 - shatterProg * shatterProg * 1.4,
            Math.sin(a * 2) * 0.45,
          );
          sp.rotation.set(shatterProg * 10 + i, shatterProg * 8, a);
          sp.scale.setScalar(Math.max(0.15, (1.4 - shatterProg * 0.65) * 1.25));
          (sp.material as THREE.MeshBasicMaterial).opacity = shatterFade;
        }
        this.finShockRing.scale.setScalar(0.5 + shatterProg * 3.4);
        (this.finShockRing.material as THREE.MeshBasicMaterial).opacity = shatterFade * 0.9;
      }
    } else if (id === 'fin_confetti_cannon') {
      this.finSpotlightLeft.position.set(-0.9, 1.55, -0.1);
      this.finSpotlightLeft.rotation.z = -0.35 + Math.sin(prog * 7) * 0.25;
      (this.finSpotlightLeft.material as THREE.MeshBasicMaterial).opacity = fade * 0.42;

      this.finSpotlightRight.position.set(0.9, 1.55, -0.1);
      this.finSpotlightRight.rotation.z = 0.35 - Math.sin(prog * 7) * 0.25;
      (this.finSpotlightRight.material as THREE.MeshBasicMaterial).opacity = fade * 0.42;

      for (let i = 0; i < this.finFireworkBursts.length; i++) {
        const fw = this.finFireworkBursts[i];
        const localP = Math.max(0, Math.min(1, prog * 1.4 - i * 0.16));
        fw.position.set(inward * (0.4 + i * 0.95), 1.35 + (i % 2) * 0.85, -0.2);
        fw.scale.setScalar(0.2 + localP * 1.85);
        fw.rotation.z = prog * 5 + i;
        (fw.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - localP) * 0.92);
      }

      if (Math.random() < 0.55 && fade > 0.15) {
        const palette = [0xfacc15, 0xec4899, 0x38bdf8, 0x22c55e];
        this.spawnParticles(
          this.finishingFxX + (Math.random() - 0.5) * 1.6,
          this.finishingFxY + 0.5,
          2,
          palette[Math.floor(Math.random() * palette.length)],
          6.8,
          0.16,
        );
      }
    } else if (id === 'fin_meteor_boom') {
      // Emerald fire-breathing Dragon bursts through shattered backboard glass!
      const lunge = Math.min(1, prog * 3.0);
      const emerge = Math.sin(lunge * Math.PI * 0.5);
      this.finDragonHeadGroup.position.set(inward * (-0.35 + emerge * 1.15), 0.42 + Math.sin(prog * 14) * 0.08, 0.08);
      this.finDragonHeadGroup.scale.setScalar(0.65 + emerge * 0.55);
      const breathPulse = 0.8 + Math.sin(prog * 34) * 0.25;
      this.finDragonFireCone.scale.set(breathPulse, 0.7 + emerge * 0.7, breathPulse);
      (this.finDragonFireCone.material as THREE.MeshBasicMaterial).opacity = fade * 0.92;

      this.finDragonPillar.position.set(0, 1.55 + prog * 0.45, -0.15);
      this.finDragonPillar.rotation.y = prog * 9.0;
      this.finDragonPillar.scale.set(0.75 + prog * 0.6, 0.55 + Math.sin(prog * Math.PI) * 0.85, 0.75 + prog * 0.6);
      (this.finDragonPillar.material as THREE.MeshBasicMaterial).opacity = fade * 0.56;
      for (let i = 0; i < this.finDragonRings.length; i++) {
        const dr = this.finDragonRings[i];
        dr.position.set(0, -0.1 + ((prog * 3.8 + i * 0.9) % 3.2), 0);
        dr.rotation.z = prog * 6 + i;
        dr.scale.setScalar(0.65 + prog * 1.15);
        (dr.material as THREE.MeshBasicMaterial).opacity = fade * 0.85;
      }
      if (Math.random() < 0.65 && fade > 0.15) {
        this.spawnParticles(
          this.finishingFxX + inward * (1.2 + Math.random() * 1.6),
          this.finishingFxY + 0.4 + (Math.random() - 0.5) * 0.4,
          2,
          Math.random() < 0.5 ? 0xf97316 : 0xfacc15,
          6.8,
          0.18,
        );
      }
    }

    if (this.finishingFxTimer <= 0) {
      this.finishingFxGroup.visible = false;
      this.finPlasmaDisk.visible = false;
      this.finDragonHeadGroup.visible = false;
    }
  }

  private animateImpactVfx(
    timer: number,
    maxTime: number,
    group: THREE.Group,
    core: THREE.Mesh,
    ring: THREE.Mesh,
    sparks: THREE.Mesh[],
    dt: number,
    scaleMult = 1.0,
  ): number {
    if (timer <= 0) return 0;
    const next = Math.max(0, timer - dt);
    const prog = 1 - next / Math.max(0.01, maxTime);
    const popScale =
      (prog < 0.25 ? 0.35 + (prog / 0.25) * 0.6 : 0.95 - (prog - 0.25) * 0.55) * scaleMult;

    group.scale.setScalar(Math.max(0.1, popScale));
    core.rotation.z = prog * 0.75;
    (core.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - Math.pow(prog, 1.5)) * 0.78);

    ring.scale.setScalar(0.45 + prog * 1.35);
    (ring.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - prog) * 0.72);

    for (let i = 0; i < sparks.length; i++) {
      const a = (i / sparks.length) * Math.PI * 2 + 0.35;
      const dist = 0.32 + prog * 1.35;
      sparks[i].position.set(Math.cos(a) * dist, Math.sin(a) * dist, 0.05);
      sparks[i].rotation.z = a;
      sparks[i].scale.set(Math.max(0.15, 0.95 - prog * 0.75), Math.max(0.2, 0.85 - prog * 0.6), 1);
      (sparks[i].material as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - prog) * 0.85);
    }

    if (next <= 0) {
      group.visible = false;
    }
    return next;
  }

  private updateAnimatedBackgrounds(t: number, dt: number): void {
    const animateBg = this.quality !== 'low';
    if (animateBg && this.currentArenaId === 'gym') {
      const cheerBoost = this.crowdCheerTimer > 0 ? 0.18 : 0.06;
      const cheerSpeed = this.crowdCheerTimer > 0 ? 15.0 : 5.2;
      const swayAmp = this.crowdCheerTimer > 0 ? 0.52 : 0.34;
      for (let i = 0; i < this.gymWaveFanX.length; i++) {
        const wave = Math.max(0, Math.sin(t * cheerSpeed + i * 0.65));
        _dummy.position.set(
          this.gymWaveFanX[i],
          this.gymWaveFanBaseY[i] + wave * cheerBoost,
          -4.9,
        );
        _dummy.rotation.set(0, 0, Math.sin(t * (cheerSpeed * 1.1) + i * 0.9) * swayAmp);
        _dummy.scale.setScalar(1);
        _dummy.updateMatrix();
        this.gymWaveFans.setMatrixAt(i, _dummy.matrix);
      }
      this.gymWaveFans.instanceMatrix.needsUpdate = true;

      for (let i = 0; i < this.gymBanners.length; i++) {
        this.gymBanners[i].rotation.z = Math.sin(t * 1.6 + i * 0.9) * 0.06;
      }

      for (let i = 0; i < this.gymFlashBulbs.length; i++) {
        const mat = this.gymFlashBulbs[i].material as THREE.MeshBasicMaterial;
        const pulse = Math.sin(t * (4.1 + i * 1.37) + i * 2.1);
        mat.opacity = pulse > 0.94 ? 0.95 : 0;
      }

      const activeIdx = Math.floor(t * 6) % this.gymLedLights.length;
      for (let i = 0; i < this.gymLedLights.length; i++) {
        const isLit = i === activeIdx || i === (activeIdx + 5) % this.gymLedLights.length;
        (this.gymLedLights[i].material as THREE.MeshBasicMaterial).color.setHex(
          isLit ? 0xffffff : i % 2 === 0 ? 0xfacc15 : 0x38bdf8,
        );
      }

      if (this.crowdCheerTimer > 0) {
        const hop = Math.abs(Math.sin(this.crowdCheerTimer * 18)) * 0.1;
        this.gymBackdropMesh.position.y = 7.6 + hop;
      } else {
        this.gymBackdropMesh.position.y = 7.6;
      }
    } else if (animateBg) {
      const clouds = this.parallaxCloudLayers[this.currentArenaId];
      if (clouds) {
        for (const c of clouds) {
          c.position.x += dt * 0.72;
          if (c.position.x > 46.0) c.position.x -= 92.0;
        }
      }
      const mid = this.parallaxMidLayers[this.currentArenaId];
      if (mid) {
        mid.position.x = -this.camX * 0.25;
      }

      if (this.currentArenaId === 'ice') {
        for (let i = 0; i < 36; i++) {
          const fx = ((i * 7.3) % 28) - 14 + Math.sin(t * 1.4 + i) * 0.5;
          const fy = 11 - ((t * (1.6 + (i % 4) * 0.35) + i * 1.9) % 11.5);
          _dummy.position.set(fx, fy, -4 - (i % 6) * 1.2);
          _dummy.rotation.set(0, 0, t + i);
          _dummy.scale.setScalar(1);
          _dummy.updateMatrix();
          this.iceSnowMesh.setMatrixAt(i, _dummy.matrix);
        }
        this.iceSnowMesh.instanceMatrix.needsUpdate = true;
      } else if (this.currentArenaId === 'beach') {
        for (let i = 0; i < this.beachWaves.length; i++) {
          this.beachWaves[i].position.z = -7.2 - i * 2.2 + Math.sin(t * 2.1 + i * 1.4) * 0.55;
        }
        for (let i = 0; i < this.beachGulls.length; i++) {
          const g = this.beachGulls[i];
          g.position.x += dt * (2.2 + i * 0.4);
          if (g.position.x > 20) g.position.x = -20;
          g.position.y = 7.8 + (i % 2) * 1.1 + Math.sin(t * 4.5 + i * 2) * 0.35;
        }
      } else if (this.currentArenaId === 'dungeon') {
        for (let i = 0; i < this.dungeonTorches.length; i++) {
          const fl = this.dungeonTorches[i];
          const flick = 0.82 + Math.sin(t * 14 + i * 2.3) * 0.24;
          fl.scale.set(0.9 + Math.cos(t * 11 + i) * 0.14, flick, 0.9);
        }
      }
    }

    // Animate 3D audience on the active arena (bobbing + energetic cheering on buckets/dunks!)
    const activeCrowd = this.arenaCrowds[this.currentArenaId];
    if (activeCrowd && animateBg) {
      const cheering = this.crowdCheerTimer > 0;
      const spd = cheering ? 13.5 : 3.2;
      const amp = cheering ? 0.24 : 0.05;
      for (let i = 0; i < activeCrowd.positions.length; i++) {
        const p = activeCrowd.positions[i];
        const hop = Math.max(0, Math.sin(t * spd + p.phase)) * amp;
        const sc = p.scale;

        _dummy.position.set(p.x, p.y + hop, p.z);
        _dummy.rotation.set(0, 0, Math.sin(t * (spd * 0.6) + p.phase) * (cheering ? 0.14 : 0.03));
        _dummy.scale.setScalar(sc);
        _dummy.updateMatrix();
        activeCrowd.torsoMesh.setMatrixAt(i, _dummy.matrix);

        _dummy.position.set(p.x, p.y + hop + 0.45 * sc, p.z);
        _dummy.rotation.set(0, 0, 0);
        _dummy.updateMatrix();
        activeCrowd.headMesh.setMatrixAt(i, _dummy.matrix);

        const armLift = cheering ? 0.26 + Math.abs(Math.sin(t * spd + p.phase)) * 0.16 : 0.08;
        _dummy.position.set(p.x, p.y + hop + armLift * sc, p.z);
        _dummy.rotation.set(0, 0, Math.sin(t * spd * 1.2 + p.phase) * (cheering ? 0.32 : 0.06));
        _dummy.updateMatrix();
        activeCrowd.armsMesh.setMatrixAt(i, _dummy.matrix);
      }
      activeCrowd.torsoMesh.instanceMatrix.needsUpdate = true;
      activeCrowd.headMesh.instanceMatrix.needsUpdate = true;
      activeCrowd.armsMesh.instanceMatrix.needsUpdate = true;
    }

    if (this.crowdCheerTimer > 0) {
      this.crowdCheerTimer = Math.max(0, this.crowdCheerTimer - dt);
    }

    this.blockImpactTimer = this.animateImpactVfx(
      this.blockImpactTimer,
      this.blockImpactMaxTime,
      this.blockImpactGroup,
      this.blockImpactCore,
      this.blockImpactRing,
      this.blockImpactSparks,
      dt,
      this.blockImpactScaleMult,
    );
    this.stealImpactTimer = this.animateImpactVfx(
      this.stealImpactTimer,
      this.stealImpactMaxTime,
      this.stealImpactGroup,
      this.stealImpactCore,
      this.stealImpactRing,
      this.stealImpactSparks,
      dt,
      0.85,
    );
    this.updateFinishingFx(dt, t);
    this.updateAbilityVfx(dt);
  }

  public syncAndRender(world: PhysicsWorld, dt: number, isTitleScreen: boolean): void {
    if (this.contextLost) return;

    const targetArenaId = this.previewArenaId ?? world.arena.id;
    if (targetArenaId !== this.currentArenaId) {
      this.applyArenaTheme(targetArenaId);
    }
    this.syncP2RigAppearance(world);

    // Dynamic Short / Medium / Long court slab & hoop positioning
    if (Math.abs(world.courtHalfWidth - this.currentCourtHalfWidth) > 0.01) {
      this.currentCourtHalfWidth = world.courtHalfWidth;
      const baseLen = COURT_HALF_WIDTH * 2 + 2.2;
      const nextLen = world.courtHalfWidth * 2 + 2.2;
      this.courtMesh.scale.x = nextLen / baseLen;
      this.apronMesh.scale.x = (world.courtHalfWidth * 2 + 3.0) / (COURT_HALF_WIDTH * 2 + 3.0);
    }

    // Dedicated Free Throw half-court stage
    const ft = world.freeThrow && world.freeThrow.active ? world.freeThrow : null;
    if (ft) {
      this.courtMesh.visible = false;
      this.ftStageGroup.visible = true;
      const side = ft.hoopSide;
      const baselineX = side * (world.courtHalfWidth + 0.6);
      const halfSpan = Math.abs(baselineX - (ft.ftLineX - side * 3.8));
      const slabCenterX = (baselineX + (ft.ftLineX - side * 3.8)) * 0.5;
      this.ftHalfCourtSlab.position.set(slabCenterX, -0.21, 0);
      this.ftHalfCourtSlab.scale.set(halfSpan / 11.6, 1, 1);

      const keyLen = Math.max(4.4, Math.abs(baselineX - ft.ftLineX));
      const keyCenterX = (baselineX + ft.ftLineX) * 0.5;
      this.ftKeyFill.position.set(keyCenterX, 0.015, 0);
      this.ftKeyFill.scale.set(keyLen / 5.6, 1, 1);
      this.ftLineBar.position.set(ft.ftLineX, 0.022, 0);
      this.ftLaneTop.position.set(keyCenterX, 0.022, -2.2);
      this.ftLaneTop.scale.set(keyLen / 5.6, 1, 1);
      this.ftLaneBot.position.set(keyCenterX, 0.022, 2.2);
      this.ftLaneBot.scale.set(keyLen / 5.6, 1, 1);

      const leftVisible = side === -1;
      const rightVisible = side === 1;
      this.hoopRigs[0].root.visible = leftVisible;
      this.hoopRigs[0].netLine.visible = leftVisible;
      this.hoopRigs[1].root.visible = rightVisible;
      this.hoopRigs[1].netLine.visible = rightVisible;
    } else {
      this.courtMesh.visible = true;
      this.ftStageGroup.visible = false;
      this.hoopRigs[0].root.visible = true;
      this.hoopRigs[0].netLine.visible = true;
      this.hoopRigs[1].root.visible = true;
      this.hoopRigs[1].netLine.visible = true;
    }

    // Sync basketball texture
    const texKey = resolveBallTextureKey(world.modifier.ballStyle, this.equippedCosmetics.ball);
    const targetMap = this.ballTextures[texKey];
    if (this.ballMat.map !== targetMap) {
      this.ballMat.map = targetMap;
      this.ballMat.roughness = texKey === 'steel' ? 0.25 : texKey === 'pixel_diamond' ? 0.18 : 0.58;
      this.ballMat.metalness = texKey === 'steel' ? 0.8 : texKey === 'gold' ? 0.65 : 0.04;
      this.ballMat.needsUpdate = true;
    }

    // True Rewind AND-1 Replay frame sampling
    const rep = world.andOneReplay && world.andOneReplay.active ? world.andOneReplay : null;
    const replayFrame =
      rep && rep.frames.length > 0
        ? rep.frames[Math.max(0, Math.min(rep.frames.length - 1, Math.floor(rep.playbackCursor)))]
        : null;

    const b = world.ball;
    const ballX = replayFrame ? replayFrame.ballX : b.x;
    const ballY = replayFrame ? replayFrame.ballY : b.y;
    const ballAngle = replayFrame ? replayFrame.ballAngle : b.angle;
    const ballRadius = replayFrame ? replayFrame.ballRadius : b.radius;

    this.ballMesh.position.set(ballX, ballY, 0);
    this.ballMesh.scale.setScalar(ballRadius);
    this.ballMesh.rotation.set(0, 0, ballAngle);
    this.ballMat.emissive.setHex(
      b.hitFlash > 0 ? 0xffffff : b.isHeatCheckBall || texKey === 'fireball' ? 0xb91c1c : 0x000000,
    );
    this.ballMat.emissiveIntensity = b.hitFlash > 0 ? 0.95 : b.isHeatCheckBall ? 0.55 : texKey === 'fireball' ? 0.3 : 0;

    const ballHeightFactor = Math.max(0.28, 1 - ballY * 0.09);
    this.ballShadow.position.set(ballX, 0.015, 0);
    this.ballShadow.scale.setScalar(ballRadius * 3.1 * ballHeightFactor);

    this.syncHoopRig(this.hoopRigs[0], world.hoops[0], world);
    this.syncHoopRig(this.hoopRigs[1], world.hoops[1], world);

    const activePlayerIds = new Set(world.players.map((p) => p.id));
    for (const [id, rig] of this.playerRigs.entries()) {
      const visible = activePlayerIds.has(id);
      rig.root.visible = visible;
      rig.shadowDisc.visible = visible;
      if (!visible) {
        rig.activeRing.visible = false;
      }
    }

    if (replayFrame) {
      for (const rp of replayFrame.players) {
        const rig = this.playerRigs.get(rp.id);
        if (!rig) continue;
        const zOffset = rp.id.startsWith('blue') ? 0.08 : -0.08;
        const hs = rp.heightScale || rig.heightScale;
        const ws = rp.widthScale || rig.widthScale;
        rig.root.position.set(rp.x, rp.y, zOffset);
        rig.root.rotation.set(0, 0, rp.angle);
        rig.bodyGroup.scale.set(ws, hs, ws);
        rig.bodyGroup.rotation.y = rp.dunkSpinAngle;
        rig.headPivot.rotation.z = rp.headAngle - rp.angle;
        rig.shootArmPivot.rotation.z = rp.armAngle - rp.angle;
        rig.offArmPivot.rotation.z = rp.offArmAngle - rp.angle;
        const sw = Math.sin(rp.legPhase) * rp.legSpread;
        rig.leftLegPivot.rotation.z = sw;
        rig.rightLegPivot.rotation.z = -sw;
        const hFactor = Math.max(0.32, 1 - Math.max(0, rp.y - 1.3 * hs) * 0.18);
        rig.shadowDisc.position.set(rp.x, 0.012, zOffset);
        rig.shadowDisc.scale.setScalar(hFactor);
        rig.activeRing.visible = false;
      }
    } else {
      for (const p of world.players) {
        const rig = this.playerRigs.get(p.id);
        if (rig) {
          this.syncPlayerRig(rig, p, world);
        }
      }
    }

    this.syncGreenShotTrail(world);
    this.syncAimArc(world, isTitleScreen);
    this.updateParticles(dt);
    this.updateAnimatedBackgrounds(world.elapsedTime, dt);

    const aspect = this.camera.aspect || 1.6;
    const desiredFov = aspect < 0.9 ? 42 : 31;
    if (Math.abs(this.camera.fov - desiredFov) > 0.1) {
      this.camera.fov = desiredFov;
      this.camera.updateProjectionMatrix();
    }

    const vFovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const halfSpanX = world.courtHalfWidth + 1.35;
    const requiredZ = halfSpanX / (Math.tan(vFovRad * 0.5) * Math.max(0.42, aspect));
    const baseZ = Math.max(19.2, Math.min(64, requiredZ));

    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.near = baseZ + 14;
      this.scene.fog.far = baseZ + 62;
    }

    const damp = 1 - Math.exp(-5.5 * dt);
    if (rep) {
      // True Rewind slow-mo zoom tracking the replayed action
      const zoomDamp = 1 - Math.exp(-7.0 * dt);
      const trackX = replayFrame ? (replayFrame.ballX * 0.55 + rep.focusX * 0.45) : rep.focusX;
      const trackY = replayFrame ? Math.max(1.85, replayFrame.ballY * 0.55 + rep.focusY * 0.45) : rep.focusY;
      const targetCamX = trackX * 0.85;
      const targetCamY = Math.max(2.15, trackY + 0.35);
      const targetCamZ = Math.min(baseZ * 0.44, 9.6);
      this.camX += (targetCamX - this.camX) * zoomDamp;
      this.camY += (targetCamY - this.camY) * zoomDamp;
      this.camZ += (targetCamZ - this.camZ) * zoomDamp;
      this.lookX += (trackX - this.lookX) * zoomDamp;
      this.lookY += (Math.max(1.5, trackY) - this.lookY) * zoomDamp;
    } else if (world.posterizer && world.posterizer.active) {
      const cut = world.posterizer;
      const zoomDamp = 1 - Math.exp(-8.0 * dt);
      const targetCamX = cut.rimX * 0.72;
      const targetCamY = cut.rimY + 0.1;
      const targetCamZ = Math.min(baseZ * 0.56, 12.2);
      this.camX += (targetCamX - this.camX) * zoomDamp;
      this.camY += (targetCamY - this.camY) * zoomDamp;
      this.camZ += (targetCamZ - this.camZ) * zoomDamp;
      this.lookX += (cut.rimX * 0.85 - this.lookX) * zoomDamp;
      this.lookY += (cut.rimY - 0.35 - this.lookY) * zoomDamp;
    } else if (world.abilityCamera && world.abilityCamera.active) {
      // Dramatic tight mini zoom-in cutscene on the star activating their signature ability!
      const ac = world.abilityCamera;
      const zoomDamp = 1 - Math.exp(-10.5 * dt);
      const targetCamX = ac.focusX * 0.9;
      const targetCamY = Math.max(2.0, ac.focusY + 0.35);
      const targetCamZ = Math.min(baseZ * 0.44, 10.2);
      this.camX += (targetCamX - this.camX) * zoomDamp;
      this.camY += (targetCamY - this.camY) * zoomDamp;
      this.camZ += (targetCamZ - this.camZ) * zoomDamp;
      this.lookX += (ac.focusX - this.lookX) * zoomDamp;
      this.lookY += (Math.max(1.65, ac.focusY + 0.18) - this.lookY) * zoomDamp;
    } else if (world.finishingCamera && world.finishingCamera.active) {
      const fc = world.finishingCamera;
      const zoomDamp = 1 - Math.exp(-7.5 * dt);
      const targetCamX = fc.rimX * 0.84;
      const targetCamY = fc.rimY + 0.25;
      const targetCamZ = Math.min(baseZ * 0.46, 10.6);
      this.camX += (targetCamX - this.camX) * zoomDamp;
      this.camY += (targetCamY - this.camY) * zoomDamp;
      this.camZ += (targetCamZ - this.camZ) * zoomDamp;
      this.lookX += (fc.rimX - this.lookX) * zoomDamp;
      this.lookY += (fc.rimY + 0.08 - this.lookY) * zoomDamp;
    } else if (ft) {
      const targetHoop = ft.hoopSide === 1 ? world.hoops[1] : world.hoops[0];
      const midX = (ft.ftLineX + targetHoop.rimX) * 0.5;
      const zoomDamp = 1 - Math.exp(-6.5 * dt);
      const targetCamZ = Math.min(baseZ * 0.62, 13.6);
      this.camX += (midX - this.camX) * zoomDamp;
      this.camY += (3.05 - this.camY) * zoomDamp;
      this.camZ += (targetCamZ - this.camZ) * zoomDamp;
      this.lookX += (midX - this.lookX) * zoomDamp;
      this.lookY += (2.35 - this.lookY) * zoomDamp;
    } else if (world.winner !== null && world.matchEndSloMoTimer > 0) {
      const zoomDamp = 1 - Math.exp(-4.2 * dt);
      const targetX = THREE.MathUtils.clamp(b.x * 0.55, -4.2, 4.2);
      this.camX += (targetX - this.camX) * zoomDamp;
      this.camY += (3.65 - this.camY) * zoomDamp;
      this.camZ += (Math.max(13.5, baseZ * 0.72) - this.camZ) * zoomDamp;
      this.lookX += (b.x * 0.65 - this.lookX) * zoomDamp;
      this.lookY += (Math.max(2.3, b.y * 0.85) - this.lookY) * zoomDamp;
    } else if (isTitleScreen) {
      const t = world.elapsedTime * 0.35;
      this.camX += (Math.sin(t) * 0.85 - this.camX) * damp;
      this.camY += (3.8 - this.camY) * damp;
      this.camZ += (Math.max(19.2, baseZ * 0.98) - this.camZ) * damp;
      this.lookX += (0 - this.lookX) * damp;
      this.lookY += (2.85 - this.lookY) * damp;
    } else if (this.cameraMode === 'follow') {
      // Follow-Player Camera option: smoothly tracks Player 1 with dynamic zoom
      const p1 = world.players.find((p) => p.id === 'blue-striker') ?? world.players[0];
      const followDamp = 1 - Math.exp(-6.8 * dt);
      const focusX = p1 ? THREE.MathUtils.clamp(p1.x * 0.78 + b.x * 0.22, -world.courtHalfWidth * 0.72, world.courtHalfWidth * 0.72) : 0;
      const focusY = p1 ? Math.max(1.8, p1.y * 0.6 + b.y * 0.2) : 2.5;
      const targetCamZ = Math.min(baseZ * 0.66, 14.4);
      this.camX += (focusX - this.camX) * followDamp;
      this.camY += (THREE.MathUtils.clamp(focusY + 1.05, 2.5, 4.4) - this.camY) * followDamp;
      this.camZ += (targetCamZ - this.camZ) * followDamp;
      this.lookX += (focusX - this.lookX) * followDamp;
      this.lookY += (THREE.MathUtils.clamp(focusY + 0.35, 1.9, 3.6) - this.lookY) * followDamp;
    } else {
      const followScale = aspect < 0.9 ? 0.1 : 0.2;
      const slomoZoom = world.slomoTimer > 0 ? 0.93 : 1.0;
      this.camX += (THREE.MathUtils.clamp(b.x * followScale, -2.4, 2.4) - this.camX) * damp;
      this.camY += (THREE.MathUtils.clamp(3.35 + (b.y - 3.0) * 0.14, 3.05, 4.4) - this.camY) * damp;
      this.camZ += (baseZ * slomoZoom - this.camZ) * damp;
      this.lookX += (b.x * (followScale * 0.7) - this.lookX) * damp;
      this.lookY += (2.65 + (b.y - 3.0) * 0.08 - this.lookY) * damp;
    }

    const inAbilityCutscene = Boolean(world.abilityCamera?.active);
    const inReplayOrSlomo = world.slomoTimer > 0 || Boolean(rep);
    if (inAbilityCutscene && world.abilityCamera?.accentHex) {
      const parsed = parseInt(world.abilityCamera.accentHex.replace('#', ''), 16);
      this.rimLight.color.setHex(Number.isFinite(parsed) ? parsed : 0xfacc15);
      this.rimLight.intensity = 1.45;
    } else {
      this.rimLight.color.setHex(inReplayOrSlomo ? 0xa855f7 : 0x93c5fd);
      this.rimLight.intensity = inReplayOrSlomo ? 1.15 : 0.55;
    }

    const shake = world.cameraTrauma * world.cameraTrauma;
    const shakeX = (Math.random() - 0.5) * shake * 0.65;
    const shakeY = (Math.random() - 0.5) * shake * 0.55;

    this.camera.position.set(this.camX + shakeX, this.camY + shakeY, this.camZ);
    this.camera.lookAt(this.lookX, this.lookY, 0);

    this.renderer.render(this.scene, this.camera);
  }

  private syncGreenShotTrail(world: PhysicsWorld): void {
    const b = world.ball;
    const showTrail =
      !b.holderId &&
      (b.isGreenShot || b.isHeatCheckBall || b.logoMagnet || b.unblockableShot || b.isJellyLay);
    this.greenTrailOuterMesh.visible = showTrail;
    this.greenTrailCoreMesh.visible = showTrail && this.quality !== 'low';
    if (!showTrail) {
      return;
    }

    this.greenTrailOuterMat.uniforms.uTime.value = world.elapsedTime;
    this.greenTrailCoreMat.uniforms.uTime.value = world.elapsedTime;
    const glowBoost = this.quality === 'high' ? 1.65 : this.quality === 'medium' ? 1.45 : 1.25;
    this.greenTrailOuterMat.uniforms.uIntensity.value = glowBoost;
    this.greenTrailCoreMat.uniforms.uIntensity.value = glowBoost * 1.15;

    const palette = TRAIL_PALETTES[this.equippedCosmetics.trail] ?? TRAIL_PALETTES.trail_emerald;
    const len = b.trailX.length;
    const count = Math.min(GREEN_TRAIL_NODES, len);

    const outerPos = this.greenTrailOuterGeo.getAttribute('position') as THREE.BufferAttribute;
    const outerCol = this.greenTrailOuterGeo.getAttribute('color') as THREE.BufferAttribute;
    const corePos = this.greenTrailCoreGeo.getAttribute('position') as THREE.BufferAttribute;
    const coreCol = this.greenTrailCoreGeo.getAttribute('color') as THREE.BufferAttribute;

    const ptsX: number[] = [];
    const ptsY: number[] = [];
    for (let i = 0; i < count; i++) {
      const idx = (b.trailHead - i + len) % len;
      ptsX.push(i === 0 ? b.x : b.trailX[idx]);
      ptsY.push(i === 0 ? b.y : b.trailY[idx]);
    }

    for (let i = 0; i < count; i++) {
      const frac = 1 - i / Math.max(1, count - 1);
      const prevI = Math.max(0, i - 1);
      const nextI = Math.min(count - 1, i + 1);
      let tx = ptsX[prevI] - ptsX[nextI];
      let ty = ptsY[prevI] - ptsY[nextI];
      const tLen = Math.hypot(tx, ty);
      if (tLen < 0.0001) {
        tx = 1;
        ty = 0;
      } else {
        tx /= tLen;
        ty /= tLen;
      }
      const nx = -ty;
      const ny = tx;
      // Wide luminous bloom aura + intense inner core
      const outerHalfW = Math.max(0.03, Math.pow(frac, 0.62) * 0.56);
      const coreHalfW = Math.max(0.012, Math.pow(frac, 0.78) * 0.22);
      const zOuter = -0.04 - i * 0.002;
      const zCore = -0.01 - i * 0.002;

      const v0 = i * 2;
      const v1 = v0 + 1;
      outerPos.setXYZ(v0, ptsX[i] + nx * outerHalfW, ptsY[i] + ny * outerHalfW, zOuter);
      outerPos.setXYZ(v1, ptsX[i] - nx * outerHalfW, ptsY[i] - ny * outerHalfW, zOuter);
      corePos.setXYZ(v0, ptsX[i] + nx * coreHalfW, ptsY[i] + ny * coreHalfW, zCore);
      corePos.setXYZ(v1, ptsX[i] - nx * coreHalfW, ptsY[i] - ny * coreHalfW, zCore);

      const cIdx =
        this.equippedCosmetics.trail === 'trail_rainbow'
          ? (i + Math.floor(world.elapsedTime * 18)) % palette.length
          : Math.min(palette.length - 1, Math.floor((1 - frac) * palette.length));
      _color.setHex(palette[cIdx]);
      const brightness = 0.75 + frac * 0.55;
      outerCol.setXYZ(v0, _color.r * brightness, _color.g * brightness, _color.b * brightness);
      outerCol.setXYZ(v1, _color.r * brightness, _color.g * brightness, _color.b * brightness);

      const mixAmt = (1 - frac) * 0.55;
      const cr = _whiteCol.r * (1 - mixAmt) + _color.r * mixAmt;
      const cg = _whiteCol.g * (1 - mixAmt) + _color.g * mixAmt;
      const cb = _whiteCol.b * (1 - mixAmt) + _color.b * mixAmt;
      coreCol.setXYZ(v0, cr, cg, cb);
      coreCol.setXYZ(v1, cr, cg, cb);
    }

    outerPos.needsUpdate = true;
    outerCol.needsUpdate = true;
    corePos.needsUpdate = true;
    coreCol.needsUpdate = true;

    const sparkProb = this.quality === 'high' ? 0.55 : this.quality === 'medium' ? 0.34 : 0.14;
    if (Math.random() < sparkProb) {
      const sparkHex = palette[Math.floor(Math.random() * palette.length)];
      this.spawnParticles(b.x, b.y, 1, sparkHex, 2.6, 0.13);
    }
  }

  private syncHoopRig(rig: HoopRig, hoop: HoopState, world: PhysicsWorld): void {
    rig.root.position.x = hoop.side * (world.courtHalfWidth - COURT_HALF_WIDTH);
    rig.boardAssembly.position.set(0, hoop.baseRimY, 0);
    rig.boardAssembly.rotation.set(0, 0, 0);
    rig.boardAssembly.scale.set(1, 1, 1);
    rig.rimPivot.rotation.z = hoop.flexAngle;

    // Reset intact vs destroyed hoop meshes each frame
    rig.glassBoard.visible = true;
    rig.shooterSquareGroup.visible = true;
    rig.rimTorus.visible = true;
    rig.shatteredFrameGroup.visible = false;
    rig.brokenRimLeft.visible = false;
    rig.brokenRimRight.visible = false;
    rig.icicleRimGroup.visible = false;
    rig.smokePlumeGroup.visible = false;
    rig.iceEncaseMesh.visible = false;
    rig.glassMat.color.setHex(0xe2f2ff);
    rig.glassMat.opacity = 0.52;
    rig.rimMat.emissive.setHex(0x000000);
    rig.rimMat.emissiveIntensity = 0;

    const showBrokenRim = (prog: number, swirlIntoVortex = false) => {
      rig.rimTorus.visible = false;
      rig.brokenRimLeft.visible = true;
      rig.brokenRimRight.visible = true;
      const p = Math.min(1, prog * 1.4);
      if (swirlIntoVortex) {
        const a = prog * 11.0;
        const r = Math.max(0.08, 0.72 * (1 - p * 0.7));
        rig.brokenRimLeft.position.set(-hoop.side * 0.6 + Math.cos(a) * r, Math.sin(a) * r * 0.7, 0.25);
        rig.brokenRimLeft.rotation.set(Math.PI / 2 + prog * 6, prog * 5, prog * 8);
        rig.brokenRimRight.position.set(-hoop.side * 0.6 - Math.cos(a) * r, -Math.sin(a) * r * 0.7, -0.25);
        rig.brokenRimRight.rotation.set(Math.PI / 2 - prog * 6, -prog * 5, Math.PI + prog * 8);
      } else {
        rig.brokenRimLeft.position.set(-hoop.side * (0.6 + p * 0.95), p * 0.45 - p * p * 0.95, 0.28 + p * 0.55);
        rig.brokenRimLeft.rotation.set(Math.PI / 2 + p * 2.2, p * 1.8, p * 2.5);
        rig.brokenRimRight.position.set(-hoop.side * (0.6 + p * 1.15), p * 0.6 - p * p * 1.1, -0.28 - p * 0.55);
        rig.brokenRimRight.rotation.set(Math.PI / 2 - p * 2.4, -p * 1.6, Math.PI - p * 2.3);
      }
    };

    const blowOutGlass = () => {
      rig.glassBoard.visible = false;
      rig.shooterSquareGroup.visible = false;
      rig.shatteredFrameGroup.visible = true;
    };

    // Shaq Backboard Breaker shattered glass state
    if (world.backboardShatteredSide === hoop.side || (hoop.destroyed && hoop.destroyType === 'shaq_shatter')) {
      blowOutGlass();
      rig.boardAssembly.rotation.z = hoop.side * 0.18;
      rig.boardAssembly.position.y = hoop.baseRimY - 0.18;
    }

    // Physical Hoop Destruction for ALL 6 Finishing Effects!
    if (this.finishingFxTimer > 0 && this.finishingFxHoopSide === hoop.side) {
      const prog = 1 - this.finishingFxTimer / this.finishingFxDuration;
      const id = this.finishingFxActiveId;
      if (id === 'fin_rim_inferno') {
        blowOutGlass();
        showBrokenRim(prog);
        rig.smokePlumeGroup.visible = true;
        const burn = Math.min(1, prog * 1.2);
        rig.boardAssembly.position.y = hoop.baseRimY - burn * burn * 0.55;
        rig.boardAssembly.rotation.z = hoop.side * burn * 0.34 + Math.sin(prog * 36) * 0.04;
        rig.rimMat.emissive.setHex(0xf97316);
        rig.rimMat.emissiveIntensity = 1.3;
      } else if (id === 'fin_ice_shatter') {
        rig.icicleRimGroup.visible = true;
        if (prog < 0.36) {
          const freeze = prog / 0.36;
          rig.iceEncaseMesh.visible = true;
          rig.iceEncaseMesh.scale.setScalar(0.68 + freeze * 0.38);
          rig.glassMat.color.setHex(0x7dd3fc);
          rig.glassMat.opacity = 0.86;
          rig.rimMat.emissive.setHex(0x38bdf8);
          rig.rimMat.emissiveIntensity = 0.9;
        } else {
          const sProg = (prog - 0.36) / 0.64;
          blowOutGlass();
          showBrokenRim(sProg);
          rig.boardAssembly.rotation.z = hoop.side * 0.24 * Math.min(1, sProg * 2);
          rig.rimMat.emissive.setHex(0xbae6fd);
          rig.rimMat.emissiveIntensity = 0.85;
        }
      } else if (id === 'fin_lightning_strike') {
        blowOutGlass();
        showBrokenRim(prog);
        rig.smokePlumeGroup.visible = true;
        const zapped = Math.sin(prog * 54) > 0;
        rig.boardAssembly.position.x = (Math.random() - 0.5) * 0.22;
        rig.boardAssembly.position.y = hoop.baseRimY + (Math.random() - 0.5) * 0.16;
        rig.rimMat.emissive.setHex(zapped ? 0x38bdf8 : 0xffffff);
        rig.rimMat.emissiveIntensity = zapped ? 1.5 : 0.7;
      } else if (id === 'fin_black_hole') {
        blowOutGlass();
        showBrokenRim(prog, true);
        const suck = prog < 0.72 ? prog / 0.72 : Math.max(0, (1 - prog) / 0.28);
        const s = Math.max(0.32, 1 - suck * 0.56);
        rig.boardAssembly.scale.set(s, s, s);
        rig.boardAssembly.rotation.z = Math.sin(prog * 18) * suck * 0.42;
        rig.rimMat.emissive.setHex(0xa855f7);
        rig.rimMat.emissiveIntensity = 1.25;
      } else if (id === 'fin_confetti_cannon') {
        blowOutGlass();
        showBrokenRim(prog);
        rig.rimMat.emissive.setHex(0xfacc15);
        rig.rimMat.emissiveIntensity = 0.75 + Math.sin(prog * 24) * 0.35;
      } else if (id === 'fin_meteor_boom') {
        blowOutGlass();
        showBrokenRim(prog);
        const bend = Math.sin(Math.min(1, prog * 1.5) * Math.PI);
        rig.boardAssembly.position.y = hoop.baseRimY - bend * 0.22;
        rig.rimMat.emissive.setHex(0x10b981);
        rig.rimMat.emissiveIntensity = 1.2;
      }
    } else if (hoop.destroyed) {
      blowOutGlass();
      showBrokenRim(0.95);
    }

    const posAttr = rig.netGeometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    const nodes = hoop.netNodes;

    const ringCount = 3;
    const radialSteps = 8;
    const rings: Array<{ cx: number; cy: number; rx: number; rz: number }> = [];
    for (let r = 0; r < ringCount; r++) {
      const leftN = nodes[r * 2];
      const rightN = nodes[r * 2 + 1];
      rings.push({
        cx: (leftN.x + rightN.x) * 0.5,
        cy: (leftN.y + rightN.y) * 0.5,
        rx: Math.max(0.18, Math.abs(rightN.x - leftN.x) * 0.5),
        rz: RIM_OPENING_RADIUS * (1 - r * 0.18),
      });
    }

    let ptr = 0;
    const pushSeg = (ax: number, ay: number, az: number, bx: number, by: number, bz: number) => {
      arr[ptr++] = ax;
      arr[ptr++] = ay;
      arr[ptr++] = az;
      arr[ptr++] = bx;
      arr[ptr++] = by;
      arr[ptr++] = bz;
    };

    for (let r = 0; r < ringCount - 1; r++) {
      const rA = rings[r];
      const rB = rings[r + 1];
      for (let k = 0; k < radialSteps; k++) {
        const a0 = (k / radialSteps) * Math.PI * 2;
        const a1 = ((k + 0.5) / radialSteps) * Math.PI * 2;
        const a2 = ((k - 0.5) / radialSteps) * Math.PI * 2;
        const x0 = rA.cx + Math.cos(a0) * rA.rx;
        const z0 = Math.sin(a0) * rA.rz;
        pushSeg(x0, rA.cy, z0, rB.cx + Math.cos(a1) * rB.rx, rB.cy, Math.sin(a1) * rB.rz);
        pushSeg(x0, rA.cy, z0, rB.cx + Math.cos(a2) * rB.rx, rB.cy, Math.sin(a2) * rB.rz);
      }
    }

    const rMid = rings[1];
    const rBot = rings[2];
    for (let k = 0; k < radialSteps; k++) {
      const a0 = (k / radialSteps) * Math.PI * 2;
      const a1 = ((k + 1) / radialSteps) * Math.PI * 2;
      pushSeg(
        rMid.cx + Math.cos(a0) * rMid.rx,
        rMid.cy,
        Math.sin(a0) * rMid.rz,
        rMid.cx + Math.cos(a1) * rMid.rx,
        rMid.cy,
        Math.sin(a1) * rMid.rz,
      );
      pushSeg(
        rBot.cx + Math.cos(a0) * rBot.rx,
        rBot.cy,
        Math.sin(a0) * rBot.rz,
        rBot.cx + Math.cos(a1) * rBot.rx,
        rBot.cy,
        Math.sin(a1) * rBot.rz,
      );
    }
    posAttr.needsUpdate = true;
  }

  /**
   * Projects a 3D world point (x, y, z) to viewport percentage (0..100) so the Contest Bar
   * and Shot Meter anchor cleanly next to the defending & shooting players!
   */
  public projectWorldToScreen(x: number, y: number, z = 0): { x: number; y: number } {
    _projVec.set(x, y, z);
    _projVec.project(this.camera);
    return {
      x: THREE.MathUtils.clamp((_projVec.x * 0.5 + 0.5) * 100, 8, 92),
      y: THREE.MathUtils.clamp((-_projVec.y * 0.5 + 0.5) * 100, 16, 84),
    };
  }

  private syncPlayerRig(rig: PlayerRig, p: RagdollPlayer, world: PhysicsWorld): void {
    // During Free Throw, place the defender along the far lane guideline (z = -1.7)
    const isFtDefender = Boolean(world.freeThrow?.active && world.freeThrow.shooterId !== p.id);
    const zOffset = isFtDefender ? -1.65 : p.team === 'blue' ? 0.08 : -0.08;
    const hs = p.heightScale || rig.heightScale;
    const ws = p.widthScale || rig.widthScale;
    const flatY = p.flattenedTimer > 0 ? 0.36 : 1.0;
    const flatX = p.flattenedTimer > 0 ? 1.48 : 1.0;
    rig.root.position.set(p.x, p.y, zOffset);
    rig.root.rotation.set(0, 0, p.angle);
    rig.bodyGroup.scale.set(p.squashX * ws * flatX, p.squashY * hs * flatY, ws);

    const jellySpin = p.layupPhase === 'jelly' && p.layupTimer > 0 ? p.facing * Math.sin(p.layupTimer * 16) * 0.72 : 0;
    const twoHandTwist = p.isTwoHandShooting && p.dunkPhase === 'none' ? p.facing * 0.34 : 0;
    const postUpTwist = p.isPostingUp && p.dunkPhase === 'none' ? -p.facing * 0.58 : 0;
    rig.bodyGroup.rotation.y = p.dunkSpinAngle + twoHandTwist + jellySpin + postUpTwist;

    rig.headPivot.scale.setScalar(world.modifier.headScale);
    rig.headPivot.rotation.z = p.headAngle - p.angle;

    const stretch = p.armStretchTimer > 0 ? p.armStretchScale : 1.0;
    const isRagdoll = p.ragdollTimer > 0 && p.ragdollMode !== 'none';
    const flail = isRagdoll ? Math.sin(p.ragdollLimbFlail) : 0;

    rig.shootArmPivot.rotation.z = isRagdoll ? flail * 1.45 : p.armAngle - p.angle;
    rig.shootArmPivot.position.z = p.isTwoHandShooting ? 0.2 : 0.31;
    rig.shootForearmGroup.scale.set(1, world.modifier.armLengthScale * stretch, 1);

    rig.offArmPivot.rotation.z = isRagdoll ? -flail * 1.55 : p.offArmAngle - p.angle;
    rig.offArmPivot.scale.set(1, world.modifier.armLengthScale * stretch, 1);
    if (p.isTwoHandShooting) {
      rig.offArmPivot.position.set(p.facing * 0.14, 0.36, -0.15);
    } else if (p.layupPhase === 'underhand' || p.layupPhase === 'jelly') {
      rig.offArmPivot.position.set(-p.facing * 0.12, 0.34, -0.34);
    } else {
      rig.offArmPivot.position.set(0, 0.36, -0.31);
    }

    const swing = isRagdoll
      ? Math.sin(p.ragdollLimbFlail * 1.25) * 1.15
      : p.grounded
        ? Math.sin(p.legPhase) * p.legSpread
        : 0.36;
    rig.leftLegPivot.rotation.z = swing;
    rig.rightLegPivot.rotation.z = isRagdoll ? Math.cos(p.ragdollLimbFlail * 1.1) * 1.1 : -swing;

    rig.jerseyMat.emissive.setHex(p.hitFlash > 0 ? 0xffffff : 0x000000);
    rig.jerseyMat.emissiveIntensity = p.hitFlash > 0 ? 0.75 : 0;

    const hFactor = Math.max(0.32, 1 - Math.max(0, p.y - 1.3 * hs) * 0.18);
    rig.shadowDisc.position.set(p.x, 0.012, zOffset);
    rig.shadowDisc.scale.setScalar(hFactor);

    rig.activeRing.visible = p.hasBall;
    if (p.hasBall) {
      rig.activeRing.position.set(p.x, 0.022, zOffset);
    }

    // Crazy rising anime energy aura when Character Signature Ability or Dunk Flight is active!
    const abilityGlow = p.abilityActiveTimer > 0 ? Math.min(1, p.abilityActiveTimer * 2.5) : 0;
    const dunkGlow = p.dunkPhase !== 'none' ? 0.85 : 0;
    const auraStrength = Math.max(abilityGlow, dunkGlow);
    rig.auraMesh.visible = auraStrength > 0.02;
    if (rig.auraMesh.visible) {
      rig.auraMat.uniforms.uTime.value = world.elapsedTime;
      rig.auraMat.uniforms.uIntensity.value = auraStrength;
      const ch = getCharacterById(p.characterId);
      const colA = parseInt(ch.trimHex.replace('#', ''), 16);
      const colB = parseInt(ch.jerseyHex.replace('#', ''), 16);
      if (Number.isFinite(colA)) rig.auraMat.uniforms.uColorA.value.setHex(colA);
      if (Number.isFinite(colB)) rig.auraMat.uniforms.uColorB.value.setHex(colB);
    }
  }

  private syncAimArc(world: PhysicsWorld, isTitleScreen: boolean): void {
    const carrier =
      !isTitleScreen && world.ball.holderId
        ? world.players.find((p) => p.id === world.ball.holderId)
        : null;

    const isHumanCarrier =
      carrier !== null &&
      carrier !== undefined &&
      carrier.isHoldingAction &&
      (carrier.team === 'blue' || world.mode === '2p');

    if (!isHumanCarrier || !carrier) {
      for (let i = 0; i < AIM_DOT_COUNT; i++) {
        _dummy.position.set(0, -100, 0);
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        this.aimDotMesh.setMatrixAt(i, _dummy.matrix);
      }
      this.aimDotMesh.instanceMatrix.needsUpdate = true;
      return;
    }

    const hand = getPlayerHandPosition(carrier, world.modifier.armLengthScale);
    const shot = computeShotVelocity(world, carrier, false);
    const g = world.arena.gravity;

    for (let i = 0; i < AIM_DOT_COUNT; i++) {
      const t = (i + 1) * 0.075;
      const px = hand.x + shot.vx * t;
      const py = hand.y + shot.vy * t - 0.5 * g * t * t;
      const scale = Math.max(0.35, 1.0 - i * 0.065);
      _dummy.position.set(px, py, 0.14);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.setScalar(py > 0.2 ? scale : 0);
      _dummy.updateMatrix();
      this.aimDotMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.aimDotMesh.instanceMatrix.needsUpdate = true;
  }

  private updateParticles(dt: number): void {
    let anyDirty = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyDirty = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        _dummy.position.set(0, -100, 0);
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      p.vy -= 14 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const t = p.life / p.maxLife;
      _dummy.position.set(p.x, Math.max(0.05, p.y), p.z);
      _dummy.rotation.set(0, 0, p.life * 6);
      _dummy.scale.setScalar(p.size * t);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
      this.particleMesh.setColorAt(i, p.color);
    }
    if (anyDirty) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) {
        this.particleMesh.instanceColor.needsUpdate = true;
      }
    }
  }

  public resize(width: number, height: number): void {
    if (width <= 0 || height <= 0) return;
    const aspect = width / height;
    this.camera.aspect = aspect;
    this.camera.fov = aspect < 0.9 ? 42 : 31;
    this.camera.updateProjectionMatrix();

    const vFovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const halfSpanX = COURT_HALF_WIDTH + 1.35;
    const requiredZ = halfSpanX / (Math.tan(vFovRad * 0.5) * Math.max(0.42, aspect));
    this.camZ = Math.max(22.2, Math.min(58, requiredZ));

    this.renderer.setSize(width, height);
    this.setQuality(this.quality);
  }

  public dispose(): void {
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLostBound);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestoredBound);

    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => m?.dispose());
      }
    });

    Object.values(this.courtMaterials).forEach((m) => {
      m.map?.dispose();
      m.bumpMap?.dispose();
      m.dispose();
    });
    Object.values(this.skyMaterials).forEach((t) => t.dispose());
    Object.values(this.ballTextures).forEach((t) => t.dispose());
    Object.values(this.jerseyTextures).forEach((t) => t.dispose());
    this.starJerseyTextures.forEach((t) => t.dispose());
    this.starFaceTextures.forEach((t) => t.dispose());
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
