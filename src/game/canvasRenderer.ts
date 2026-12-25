import { getCharacterById } from './characters';
import { getCosmeticItem } from './cosmetics';
import { getLayupZoneLineX, getThreePointLineX } from './physics';
import type {
  BallCosmeticId,
  CosmeticId,
  EffectCosmeticId,
  FinishingEffectId,
  GraphicsQuality,
  HoopState,
  PhysicsEvent,
  PhysicsWorld,
  PlayerCosmetics,
  RagdollPlayer,
  ScreenPoint,
  SneakerCosmeticId,
  TrailCosmeticId,
} from './types';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function hexNumToCss(n: number): string {
  return `#${(n & 0xffffff).toString(16).padStart(6, '0')}`;
}

function shadeHex(hex: string, factor: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = clamp(Math.round(parseInt(clean.slice(0, 2), 16) * factor), 0, 255);
  const g = clamp(Math.round(parseInt(clean.slice(2, 4), 16) * factor), 0, 255);
  const b = clamp(Math.round(parseInt(clean.slice(4, 6), 16) * factor), 0, 255);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

interface HorizonTheme {
  id: string;
  skyTop: string;
  skyMid: string;
  skyBot: string;
  sunColor: string;
  sunGlow: string;
  farRidge: string;
  midRidge: string;
  nearRidge: string;
  accentGlow: string;
  starTint: string;
  feature: 'aurora' | 'balloons' | 'cove' | 'windmill' | 'birds' | 'snow';
}

const HORIZON_THEMES: HorizonTheme[] = [
  {
    id: 'aurora_ridge',
    skyTop: '#061326',
    skyMid: '#0c2b45',
    skyBot: '#155469',
    sunColor: '#e0f2fe',
    sunGlow: 'rgba(56, 189, 248, 0.35)',
    farRidge: '#0f283e',
    midRidge: '#0b1e30',
    nearRidge: '#071320',
    accentGlow: '#34d399',
    starTint: '#d1fae5',
    feature: 'aurora',
  },
  {
    id: 'twilight_temple',
    skyTop: '#1a1130',
    skyMid: '#6a2c5f',
    skyBot: '#f0877a',
    sunColor: '#fff3d6',
    sunGlow: 'rgba(255, 192, 148, 0.45)',
    farRidge: '#6a355b',
    midRidge: '#462146',
    nearRidge: '#24112c',
    accentGlow: '#fde047',
    starTint: '#fde68a',
    feature: 'balloons',
  },
  {
    id: 'jade_cove',
    skyTop: '#0d2247',
    skyMid: '#176670',
    skyBot: '#53b69d',
    sunColor: '#d9f99d',
    sunGlow: 'rgba(94, 234, 212, 0.34)',
    farRidge: '#1d696e',
    midRidge: '#144954',
    nearRidge: '#0c2c38',
    accentGlow: '#fb923c',
    starTint: '#a7f3d0',
    feature: 'cove',
  },
  {
    id: 'orchard_dawn',
    skyTop: '#244759',
    skyMid: '#5a8f8c',
    skyBot: '#d9e3c3',
    sunColor: '#fef9c3',
    sunGlow: 'rgba(254, 240, 138, 0.36)',
    farRidge: '#4c7675',
    midRidge: '#335558',
    nearRidge: '#1d363b',
    accentGlow: '#67e8f9',
    starTint: '#ecfccb',
    feature: 'windmill',
  },
  {
    id: 'amber_canyon',
    skyTop: '#1f163b',
    skyMid: '#9a344c',
    skyBot: '#f59e56',
    sunColor: '#fef08a',
    sunGlow: 'rgba(251, 146, 60, 0.44)',
    farRidge: '#7a2f43',
    midRidge: '#4f1e35',
    nearRidge: '#2b1224',
    accentGlow: '#fbbf24',
    starTint: '#fed7aa',
    feature: 'birds',
  },
  {
    id: 'starlight_summit',
    skyTop: '#0b1026',
    skyMid: '#232b5e',
    skyBot: '#6b6da8',
    sunColor: '#f1f5f9',
    sunGlow: 'rgba(196, 181, 253, 0.4)',
    farRidge: '#363b70',
    midRidge: '#21254c',
    nearRidge: '#121530',
    accentGlow: '#c4b5fd',
    starTint: '#e0e7ff',
    feature: 'snow',
  },
];

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  gravity: number;
  shape: 'pixel' | 'shard' | 'ring' | 'confetti';
  rot: number;
  vrot: number;
  additive?: boolean;
}

interface BoltSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

interface ActiveBolt {
  segments: BoltSegment[];
  life: number;
  maxLife: number;
  color: string;
}

const SNEAKER_PALETTE: Record<SneakerCosmeticId, { main: string; trim: string }> = {
  retro_white: { main: '#f8fafc', trim: '#ef4444' },
  bred_1s: { main: '#18181b', trim: '#dc2626' },
  neon_volt: { main: '#a3e635', trim: '#0f172a' },
  gold_shimmer: { main: '#f59e0b', trim: '#fef08a' },
};

const TRAIL_PALETTE: Record<
  TrailCosmeticId,
  { outer: string; mid: string; core: string; rainbow?: boolean }
> = {
  trail_emerald: { outer: '#22c55e', mid: '#86efac', core: '#f0fdf4' },
  trail_flame: { outer: '#ea580c', mid: '#facc15', core: '#fef9c3' },
  trail_lightning: { outer: '#06b6d4', mid: '#c084fc', core: '#ffffff' },
  trail_rainbow: { outer: '#ec4899', mid: '#38bdf8', core: '#ffffff', rainbow: true },
  trail_stardust: { outer: '#eab308', mid: '#fef08a', core: '#ffffff' },
};

const FX_PALETTE: Record<EffectCosmeticId, [string, string, string]> = {
  fx_classic: ['#f97316', '#38bdf8', '#4ade80'],
  fx_electric: ['#22d3ee', '#a855f7', '#ffffff'],
  fx_inferno: ['#ef4444', '#facc15', '#fb923c'],
  fx_cosmic: ['#7c3aed', '#f472b6', '#38bdf8'],
  fx_gold_crown: ['#f59e0b', '#fef08a', '#ffffff'],
};

/**
 * High-FPS 2.5D HTML5 Canvas Renderer for Hoop Story.
 * Combines Alto / Tengami / Child of Light glowing silhouette horizon worlds
 * with a crisp pixel-art court foreground and chunky pixelated bobblehead players.
 */
export class HoopStoryRenderer {
  public readonly isSoftwareGl = false;

  private container: HTMLElement;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private width = 1280;
  private height = 720;
  private dpr = 1;
  private quality: GraphicsQuality = 'medium';

  private cosmetics: PlayerCosmetics = {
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
  private camY = 3.1;
  private camZoom = 1;
  private shakeX = 0;
  private shakeY = 0;
  private pixelsPerMeter = 68;
  private animTime = 0;

  private particles: Particle[] = [];
  private bolts: ActiveBolt[] = [];

  // Static deterministic starfield seeds
  private stars: Array<{ x: number; y: number; size: number; phase: number }> = [];

  constructor(container: HTMLElement, quality: GraphicsQuality = 'medium') {
    this.container = container;
    this.quality = quality;

    this.canvas = document.createElement('canvas');
    this.canvas.style.width = '100%';
    this.canvas.style.height = '100%';
    this.canvas.style.display = 'block';
    this.container.appendChild(this.canvas);

    const ctx = this.canvas.getContext('2d', { alpha: false });
    if (!ctx) {
      throw new Error('Canvas 2D context unavailable');
    }
    this.ctx = ctx;

    // Seed deterministic starfield
    for (let i = 0; i < 90; i++) {
      const s1 = Math.sin(i * 127.1 + 311.7) * 43758.5453;
      const s2 = Math.sin(i * 269.5 + 183.3) * 43758.5453;
      const s3 = Math.sin(i * 419.2 + 97.1) * 43758.5453;
      this.stars.push({
        x: s1 - Math.floor(s1),
        y: (s2 - Math.floor(s2)) * 0.52,
        size: (s3 - Math.floor(s3)) > 0.72 ? 3 : 2,
        phase: (s3 - Math.floor(s3)) * Math.PI * 2,
      });
    }

    this.resize(
      Math.max(320, container.clientWidth || window.innerWidth),
      Math.max(240, container.clientHeight || window.innerHeight),
    );
  }

  public setQuality(quality: GraphicsQuality): void {
    this.quality = quality;
    this.resize(this.width, this.height);
  }

  public resize(width: number, height: number): void {
    this.width = Math.max(320, Math.round(width));
    this.height = Math.max(240, Math.round(height));
    const maxDpr = this.quality === 'high' ? 2 : this.quality === 'medium' ? 1.5 : 1;
    this.dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
  }

  public applyCosmetics(cosmetics: PlayerCosmetics): void {
    this.cosmetics = { ...cosmetics };
  }

  private getMaxParticles(): number {
    return this.quality === 'high' ? 260 : this.quality === 'medium' ? 160 : 85;
  }

  private spawnParticle(p: Particle): void {
    const cap = this.getMaxParticles();
    if (this.particles.length >= cap) {
      this.particles.shift();
    }
    this.particles.push(p);
  }

  private spawnBurst(
    x: number,
    y: number,
    count: number,
    colors: string[],
    opts: {
      speedMin?: number;
      speedMax?: number;
      upBias?: number;
      gravity?: number;
      sizeMin?: number;
      sizeMax?: number;
      lifeMin?: number;
      lifeMax?: number;
      shape?: Particle['shape'];
      additive?: boolean;
    } = {},
  ): void {
    const qScale = this.quality === 'high' ? 1 : this.quality === 'medium' ? 0.78 : 0.5;
    const total = Math.max(3, Math.round(count * qScale));
    for (let i = 0; i < total; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = lerp(opts.speedMin ?? 2.2, opts.speedMax ?? 8.0, Math.random());
      const maxLife = lerp(opts.lifeMin ?? 0.35, opts.lifeMax ?? 0.9, Math.random());
      this.spawnParticle({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd + (opts.upBias ?? 2.2),
        size: lerp(opts.sizeMin ?? 4, opts.sizeMax ?? 8, Math.random()),
        color: colors[i % colors.length],
        alpha: 1,
        life: maxLife,
        maxLife,
        gravity: opts.gravity ?? 12.5,
        shape: opts.shape ?? 'pixel',
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 14,
        additive: opts.additive,
      });
    }
  }

  private spawnLightningBolt(x1: number, y1: number, x2: number, y2: number, color: string): void {
    const segments: BoltSegment[] = [];
    const steps = 9;
    let cx = x1;
    let cy = y1;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const nx = lerp(x1, x2, t) + (i < steps ? (Math.random() - 0.5) * 0.75 : 0);
      const ny = lerp(y1, y2, t) + (i < steps ? (Math.random() - 0.5) * 0.25 : 0);
      segments.push({ x1: cx, y1: cy, x2: nx, y2: ny });
      if (i % 3 === 0 && i < steps) {
        // Forked branch
        segments.push({
          x1: nx,
          y1: ny,
          x2: nx + (Math.random() - 0.5) * 1.4,
          y2: ny - 0.5 - Math.random() * 0.7,
        });
      }
      cx = nx;
      cy = ny;
    }
    this.bolts.push({ segments, life: 0.45, maxLife: 0.45, color });
  }

  public handlePhysicsEvents(events: PhysicsEvent[], _world: PhysicsWorld): void {
    const fxColors = FX_PALETTE[this.cosmetics.effect] ?? FX_PALETTE.fx_classic;

    for (const ev of events) {
      switch (ev.type) {
        case 'bounce':
          this.spawnBurst(ev.x, Math.max(0.08, ev.y), 5, ['#fde68a', '#f8fafc'], {
            speedMin: 1.0,
            speedMax: 3.4,
            upBias: 1.6,
            sizeMin: 3,
            sizeMax: 5,
            lifeMin: 0.18,
            lifeMax: 0.34,
          });
          break;
        case 'rim_hit':
        case 'backboard_hit':
          this.spawnBurst(ev.x, ev.y, 8, ['#fb923c', '#fef08a', '#e0f2fe'], {
            speedMin: 1.8,
            speedMax: 5.5,
            upBias: 1.5,
            sizeMin: 3,
            sizeMax: 6,
            lifeMin: 0.2,
            lifeMax: 0.45,
            additive: true,
          });
          break;
        case 'jump':
          this.spawnBurst(ev.x, 0.08, 6, ['#e2e8f0', '#cbd5e1'], {
            speedMin: 1.2,
            speedMax: 3.6,
            upBias: 0.9,
            gravity: 6,
            sizeMin: 3,
            sizeMax: 6,
            lifeMin: 0.2,
            lifeMax: 0.35,
          });
          break;
        case 'green_release': {
          const trail = TRAIL_PALETTE[this.cosmetics.trail] ?? TRAIL_PALETTE.trail_emerald;
          this.spawnBurst(ev.x, ev.y, 16, [trail.outer, trail.mid, trail.core], {
            speedMin: 2.0,
            speedMax: 6.5,
            upBias: 1.2,
            gravity: 3.5,
            sizeMin: 4,
            sizeMax: 7,
            lifeMin: 0.25,
            lifeMax: 0.55,
            additive: true,
          });
          break;
        }
        case 'jelly_lay':
          this.spawnBurst(ev.x, ev.y, 18, ['#22d3ee', '#f472b6', '#fef08a', '#ffffff'], {
            speedMin: 2.2,
            speedMax: 7.2,
            upBias: 2.0,
            gravity: 4,
            sizeMin: 4,
            sizeMax: 7,
            lifeMin: 0.3,
            lifeMax: 0.65,
            additive: true,
          });
          break;
        case 'steal':
        case 'block':
          this.spawnBurst(ev.x, ev.y, 16, fxColors, {
            speedMin: 3.0,
            speedMax: 8.5,
            upBias: 2.2,
            sizeMin: 4,
            sizeMax: 8,
            lifeMin: 0.28,
            lifeMax: 0.58,
            additive: true,
          });
          this.spawnParticle({
            x: ev.x,
            y: ev.y,
            vx: 0,
            vy: 0,
            size: 16,
            color: fxColors[0],
            alpha: 0.95,
            life: 0.35,
            maxLife: 0.35,
            gravity: 0,
            shape: 'ring',
            rot: 0,
            vrot: 0,
            additive: true,
          });
          break;
        case 'skill': {
          const charItem = ev.characterId ? getCosmeticItem(ev.characterId as CosmeticId) : null;
          const colors = charItem
            ? [charItem.swatchPrimary, charItem.swatchSecondary, '#ffffff']
            : fxColors;
          this.spawnBurst(ev.x, ev.y, 24, colors, {
            speedMin: 2.8,
            speedMax: 9.0,
            upBias: 2.4,
            gravity: 5,
            sizeMin: 4,
            sizeMax: 8,
            lifeMin: 0.35,
            lifeMax: 0.75,
            additive: true,
          });
          this.spawnParticle({
            x: ev.x,
            y: ev.y,
            vx: 0,
            vy: 0,
            size: 20,
            color: colors[0],
            alpha: 1,
            life: 0.45,
            maxLife: 0.45,
            gravity: 0,
            shape: 'ring',
            rot: 0,
            vrot: 0,
            additive: true,
          });
          break;
        }
        case 'score':
        case 'swish':
        case 'dunk':
        case 'posterizer':
        case 'and_one': {
          const scoreColors =
            ev.type === 'posterizer'
              ? ['#ef4444', '#facc15', '#ffffff', '#fb923c']
              : ev.type === 'and_one'
                ? ['#f59e0b', '#fef08a', '#38bdf8']
                : fxColors;
          this.spawnBurst(ev.x, ev.y, ev.isDunk ? 34 : 20, scoreColors, {
            speedMin: 2.8,
            speedMax: 10.2,
            upBias: 3.4,
            sizeMin: 4,
            sizeMax: 9,
            lifeMin: 0.45,
            lifeMax: 1.05,
            additive: true,
          });
          break;
        }
        case 'finishing_fx': {
          this.triggerFinishingBurst(ev.finishingId ?? this.cosmetics.finishing, ev.x, ev.y);
          break;
        }
        default:
          break;
      }
    }
  }

  private triggerFinishingBurst(finId: FinishingEffectId, x: number, y: number): void {
    switch (finId) {
      case 'fin_rim_inferno':
        this.spawnBurst(x, y, 48, ['#ef4444', '#f97316', '#fde047', '#1f2937'], {
          speedMin: 3.5,
          speedMax: 12.0,
          upBias: 4.5,
          gravity: 9.5,
          sizeMin: 5,
          sizeMax: 11,
          lifeMin: 0.6,
          lifeMax: 1.35,
          shape: 'shard',
          additive: true,
        });
        break;
      case 'fin_ice_shatter':
        this.spawnBurst(x, y, 52, ['#38bdf8', '#e0f2fe', '#7dd3fc', '#ffffff'], {
          speedMin: 3.5,
          speedMax: 12.5,
          upBias: 3.6,
          gravity: 13.5,
          sizeMin: 5,
          sizeMax: 11,
          lifeMin: 0.6,
          lifeMax: 1.35,
          shape: 'shard',
        });
        break;
      case 'fin_lightning_strike':
        this.spawnLightningBolt(x + 0.3, y + 6.5, x, y, '#38bdf8');
        this.spawnLightningBolt(x - 0.4, y + 6.5, x + 0.15, y - 0.1, '#ffffff');
        this.spawnBurst(x, y, 46, ['#22d3ee', '#38bdf8', '#c084fc', '#ffffff'], {
          speedMin: 4.0,
          speedMax: 13.0,
          upBias: 2.8,
          gravity: 10,
          sizeMin: 4,
          sizeMax: 9,
          lifeMin: 0.45,
          lifeMax: 1.1,
          additive: true,
        });
        break;
      case 'fin_black_hole':
        this.spawnBurst(x, y, 50, ['#7c3aed', '#a855f7', '#22d3ee', '#0f172a'], {
          speedMin: 2.0,
          speedMax: 9.5,
          upBias: 0.8,
          gravity: 1.5,
          sizeMin: 5,
          sizeMax: 10,
          lifeMin: 0.75,
          lifeMax: 1.5,
          shape: 'shard',
          additive: true,
        });
        break;
      case 'fin_confetti_cannon':
        this.spawnBurst(x, y + 0.2, 68, ['#facc15', '#ec4899', '#38bdf8', '#22c55e', '#f97316', '#ffffff'], {
          speedMin: 3.0,
          speedMax: 12.5,
          upBias: 6.5,
          gravity: 7.5,
          sizeMin: 5,
          sizeMax: 9,
          lifeMin: 0.9,
          lifeMax: 1.75,
          shape: 'confetti',
        });
        break;
      case 'fin_meteor_boom':
        // Dragon Nova: emerald scales + golden-orange fire blast!
        this.spawnBurst(x, y, 56, ['#10b981', '#34d399', '#facc15', '#f97316', '#ef4444'], {
          speedMin: 4.0,
          speedMax: 13.5,
          upBias: 3.4,
          gravity: 8.0,
          sizeMin: 5,
          sizeMax: 11,
          lifeMin: 0.65,
          lifeMax: 1.45,
          shape: 'shard',
          additive: true,
        });
        break;
    }
  }

  private updateCamera(world: PhysicsWorld, dt: number): void {
    const baseMetersWidth = world.courtHalfWidth * 2 + 3.0;
    const baseMetersHeight = 9.4;
    const ppmX = this.width / baseMetersWidth;
    const ppmY = this.height / baseMetersHeight;
    this.pixelsPerMeter = Math.min(ppmX, ppmY);

    let targetX = 0;
    let targetY = 3.15;
    let targetZoom = 1.0;

    if (world.andOneReplay?.active) {
      targetX = world.andOneReplay.focusX;
      targetY = clamp(world.andOneReplay.focusY + 0.2, 1.8, 4.4);
      targetZoom = 1.78;
    } else if (world.freeThrow?.active) {
      const side = world.freeThrow.hoopSide;
      const hoop = side === 1 ? world.hoops[1] : world.hoops[0];
      targetX = (world.freeThrow.ftLineX + hoop.rimX) * 0.5;
      targetY = 2.65;
      targetZoom = 1.56;
    } else if (world.posterizer?.active) {
      targetX = world.posterizer.rimX * 0.72;
      targetY = clamp(world.posterizer.rimY - 0.45, 2.2, 4.1);
      targetZoom = 1.52;
    } else if (world.finishingCamera?.active) {
      targetX = world.finishingCamera.rimX * 0.78;
      targetY = clamp(world.finishingCamera.rimY - 0.3, 2.2, 4.3);
      targetZoom = 1.48;
    } else if (world.abilityCamera?.active) {
      targetX = world.abilityCamera.focusX * 0.75;
      targetY = clamp(world.abilityCamera.focusY + 0.3, 2.0, 4.4);
      targetZoom = clamp(world.abilityCamera.zoom, 1.2, 1.58);
    } else {
      // Gentle subtle follow toward ball during normal play
      targetX = clamp(world.ball.x * 0.14, -1.6, 1.6);
      targetY = 3.15 + clamp((world.ball.y - 3.0) * 0.08, -0.25, 0.75);
      targetZoom = 1.0;
    }

    const smooth = 1 - Math.exp(-7.5 * dt);
    this.camX = lerp(this.camX, targetX, smooth);
    this.camY = lerp(this.camY, targetY, smooth);
    this.camZoom = lerp(this.camZoom, targetZoom, smooth);

    const trauma = world.cameraTrauma * world.cameraTrauma;
    this.shakeX = (Math.sin(this.animTime * 67) * 0.5 + Math.cos(this.animTime * 113) * 0.5) * trauma * 16;
    this.shakeY = (Math.cos(this.animTime * 79) * 0.5 + Math.sin(this.animTime * 97) * 0.5) * trauma * 12;
  }

  private worldToPx(x: number, y: number): ScreenPoint {
    const scale = this.pixelsPerMeter * this.camZoom;
    const cx = this.width * 0.5 + this.shakeX;
    const cy = this.height * 0.58 + this.shakeY;
    return {
      x: cx + (x - this.camX) * scale,
      y: cy - (y - this.camY) * scale,
    };
  }

  public projectWorldToScreen(x: number, y: number, _z = 0): ScreenPoint {
    const pt = this.worldToPx(x, y);
    return {
      x: clamp((pt.x / Math.max(1, this.width)) * 100, 5, 95),
      y: clamp((pt.y / Math.max(1, this.height)) * 100, 8, 92),
    };
  }

  private getRoundTheme(world: PhysicsWorld): HorizonTheme {
    const arenaOffset =
      world.arena.id === 'gym'
        ? 0
        : world.arena.id === 'rooftop'
          ? 1
          : world.arena.id === 'beach'
            ? 2
            : world.arena.id === 'ice'
              ? 5
              : 3;
    const idx = Math.abs(world.roundNumber - 1 + arenaOffset) % HORIZON_THEMES.length;
    return HORIZON_THEMES[idx];
  }

  public syncAndRender(world: PhysicsWorld, dt: number): void {
    const clampedDt = Math.min(0.05, Math.max(0.001, dt));
    this.animTime += clampedDt;
    this.updateCamera(world, clampedDt);
    this.updateParticles(clampedDt, world);

    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    const theme = this.getRoundTheme(world);

    // 1. Alto / Tengami / Child of Light Luminous Animated Horizon World
    this.drawHorizonBackdrop(ctx, theme, world);

    // 2. Crisp Pixel-Art Foreground Court (with Free Throw half-court clipping!)
    this.drawCourt(ctx, world, theme);

    // 3. Chaos Modifier Ambient Visuals (Court Wind streaks)
    if (world.modifier.windForce) {
      this.drawWindStreaks(ctx, world);
    }

    // 4. Hoops & Stanchions (back layer + destroyed FX)
    const ftSide = world.freeThrow?.active ? world.freeThrow.hoopSide : null;
    for (const hoop of world.hoops) {
      if (ftSide !== null && hoop.side !== ftSide) continue;
      this.drawHoopBack(ctx, hoop, world);
    }

    // 5. Pixelated Bobblehead Players
    for (const p of world.players) {
      this.drawBobbleheadPlayer(ctx, p, world);
    }

    // 6. Glowing Additive Shot Trail & Basketball
    this.drawShotTrail(ctx, world);
    this.drawBasketball(ctx, world);

    // 7. Hoop Front Rim, Verlet Net, and Live Hoop-Destroying Finishing FX
    for (const hoop of world.hoops) {
      if (ftSide !== null && hoop.side !== ftSide) continue;
      this.drawHoopFront(ctx, hoop, world);
    }

    if (world.finishingCamera?.active) {
      this.drawFinishingOverlay(ctx, world);
    }

    // 8. Particles & Lightning Bolts
    this.drawParticles(ctx);
    this.drawBolts(ctx);

    // 9. Subtle atmospheric edge vignette for frame depth
    const vig = ctx.createRadialGradient(
      this.width * 0.5,
      this.height * 0.48,
      this.width * 0.28,
      this.width * 0.5,
      this.height * 0.5,
      this.width * 0.72,
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(4,7,18,0.34)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, this.width, this.height);

    ctx.restore();
  }

  private drawHorizonBackdrop(
    ctx: CanvasRenderingContext2D,
    theme: HorizonTheme,
    world: PhysicsWorld,
  ): void {
    const W = this.width;
    const H = this.height;
    const t = this.animTime;
    const floorScreenY = this.worldToPx(0, 0).y;
    const horizonY = clamp(floorScreenY - 12, H * 0.42, H * 0.84);
    const parallax = -this.camX * 8;

    // Sky gradient
    const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY + 80);
    skyGrad.addColorStop(0, theme.skyTop);
    skyGrad.addColorStop(0.55, theme.skyMid);
    skyGrad.addColorStop(1, theme.skyBot);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, W, H);

    // Twinkling pixel stars
    ctx.fillStyle = theme.starTint;
    const starCount = this.quality === 'low' ? 35 : this.quality === 'medium' ? 60 : 85;
    for (let i = 0; i < starCount; i++) {
      const s = this.stars[i];
      const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.4 + s.phase));
      ctx.globalAlpha = twinkle * 0.85;
      const sx = ((s.x * W + parallax * 0.12) % W + W) % W;
      const sy = s.y * horizonY;
      ctx.fillRect(Math.round(sx), Math.round(sy), s.size, s.size);
    }
    ctx.globalAlpha = 1;

    // Radiant Sun / Moon Halo (Alto signature centerpiece)
    const orbX = W * 0.5 + parallax * 0.18;
    const orbY = horizonY * 0.64;
    const orbRadius = Math.min(W, H) * 0.085;
    const glowGrad = ctx.createRadialGradient(orbX, orbY, orbRadius * 0.2, orbX, orbY, orbRadius * 4.2);
    glowGrad.addColorStop(0, theme.sunGlow);
    glowGrad.addColorStop(0.5, 'rgba(255,255,255,0.08)');
    glowGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glowGrad;
    ctx.fillRect(orbX - orbRadius * 4.2, orbY - orbRadius * 4.2, orbRadius * 8.4, orbRadius * 8.4);

    ctx.fillStyle = theme.sunColor;
    ctx.beginPath();
    ctx.arc(orbX, orbY, orbRadius, 0, Math.PI * 2);
    ctx.fill();

    // Companion Crescent Moon (upper right, Alto silhouette style)
    const moonX = W * 0.68 + parallax * 0.15;
    const moonY = horizonY * 0.28;
    const moonR = Math.min(W, H) * 0.026;
    ctx.save();
    ctx.fillStyle = theme.sunColor;
    ctx.globalAlpha = 0.82;
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = theme.skyTop;
    ctx.beginPath();
    ctx.arc(moonX + moonR * 0.42, moonY - moonR * 0.25, moonR * 0.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Animated Feature Layer 1: Aurora Borealis Ribbons
    if (theme.feature === 'aurora') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const bands = this.quality === 'low' ? 2 : 3;
      for (let b = 0; b < bands; b++) {
        ctx.beginPath();
        const baseY = horizonY * (0.24 + b * 0.11);
        for (let x = 0; x <= W; x += 24) {
          const wave =
            Math.sin(x * 0.0055 + t * (0.55 + b * 0.18) + b * 1.7) * 28 +
            Math.cos(x * 0.011 - t * 0.35 + b) * 14;
          if (x === 0) ctx.moveTo(x, baseY + wave);
          else ctx.lineTo(x, baseY + wave);
        }
        ctx.lineTo(W, baseY - 68);
        ctx.lineTo(0, baseY - 68);
        ctx.closePath();
        const aGrad = ctx.createLinearGradient(0, baseY - 70, 0, baseY + 35);
        aGrad.addColorStop(0, 'rgba(52, 211, 153, 0)');
        aGrad.addColorStop(0.5, b === 1 ? 'rgba(56, 189, 248, 0.24)' : 'rgba(52, 211, 153, 0.26)');
        aGrad.addColorStop(1, 'rgba(167, 139, 250, 0)');
        ctx.fillStyle = aGrad;
        ctx.fill();
      }
      ctx.restore();
    }

    // Animated Feature Layer 2: Drifting Hot-Air Balloons (Alto Twilight Temple)
    if (theme.feature === 'balloons') {
      const balloonData = [
        { base: 0.22, y: 0.46, r: 16, speed: 7, phase: 0 },
        { base: 0.34, y: 0.38, r: 22, speed: 5.5, phase: 1.8 },
        { base: 0.77, y: 0.42, r: 18, speed: 6.2, phase: 3.1 },
      ];
      ctx.fillStyle = theme.midRidge;
      for (const b of balloonData) {
        const bx = ((b.base * W + t * b.speed + parallax * 0.3) % (W + 120)) - 60;
        const by = b.y * horizonY + Math.sin(t * 0.9 + b.phase) * 9;
        ctx.beginPath();
        ctx.arc(bx, by, b.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(bx - b.r * 0.65, by + b.r * 0.55);
        ctx.lineTo(bx + b.r * 0.65, by + b.r * 0.55);
        ctx.lineTo(bx + b.r * 0.24, by + b.r * 1.15);
        ctx.lineTo(bx - b.r * 0.24, by + b.r * 1.15);
        ctx.closePath();
        ctx.fill();
        ctx.fillRect(bx - 3, by + b.r * 1.25, 6, 4);
      }
    }

    // Animated Feature Layer 3: Soaring Silhouette Birds (Amber Canyon)
    if (theme.feature === 'birds') {
      ctx.strokeStyle = theme.nearRidge;
      ctx.lineWidth = 2;
      for (let i = 0; i < 6; i++) {
        const bx = ((W * (0.1 + i * 0.14) + t * (26 + i * 3)) % (W + 80)) - 40;
        const by = horizonY * (0.32 + (i % 3) * 0.08) + Math.sin(t * 2.2 + i) * 6;
        const flap = Math.sin(t * 6.5 + i * 1.3) * 5;
        ctx.beginPath();
        ctx.moveTo(bx - 8, by + flap);
        ctx.quadraticCurveTo(bx - 3, by - 4, bx, by);
        ctx.quadraticCurveTo(bx + 3, by - 4, bx + 8, by + flap);
        ctx.stroke();
      }
    }

    // Layered Mountain & Temple / Cliff Silhouettes
    this.drawMountainLayer(ctx, W, horizonY + 10, 88, 0.0042, 0.4, parallax * 0.28, theme.farRidge);
    this.drawMountainLayer(ctx, W, horizonY + 18, 62, 0.0068, 2.1, parallax * 0.52, theme.midRidge);

    // Centerpiece Architectural Silhouette (Temple Spire / Lighthouse / Windmill)
    const structX = W * 0.5 + parallax * 0.45;
    if (theme.feature === 'balloons' || theme.feature === 'aurora') {
      // Tiered temple spire silhouette with warm glowing lanterns
      ctx.fillStyle = theme.midRidge;
      ctx.fillRect(structX - 58, horizonY - 38, 116, 54);
      ctx.fillRect(structX - 38, horizonY - 64, 76, 30);
      ctx.fillRect(structX - 18, horizonY - 94, 36, 34);
      ctx.beginPath();
      ctx.moveTo(structX - 24, horizonY - 94);
      ctx.lineTo(structX, horizonY - 122);
      ctx.lineTo(structX + 24, horizonY - 94);
      ctx.closePath();
      ctx.fill();
      // Warm glowing temple lantern dots
      ctx.fillStyle = theme.accentGlow;
      for (let i = -2; i <= 2; i++) {
        const lx = structX + i * 22;
        const ly = horizonY - 46;
        ctx.beginPath();
        ctx.arc(lx, ly, 2.6 + Math.sin(t * 3 + i) * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (theme.feature === 'cove') {
      // Tengami watchtower + flickering glowing ember beacon
      ctx.fillStyle = theme.nearRidge;
      ctx.beginPath();
      ctx.moveTo(structX - 24, horizonY + 14);
      ctx.lineTo(structX - 14, horizonY - 82);
      ctx.lineTo(structX + 14, horizonY - 82);
      ctx.lineTo(structX + 24, horizonY + 14);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(structX - 32, horizonY - 98, 64, 10);
      ctx.fillStyle = '#e0f2fe';
      ctx.globalAlpha = 0.72;
      ctx.fillRect(structX - 16, horizonY - 88, 32, 12);
      ctx.globalAlpha = 1;
      // Flickering ember beacon on right cliff
      const bx = structX + 130;
      const by = horizonY - 26;
      const flick = 1 + Math.sin(t * 14) * 0.2;
      const bGrad = ctx.createRadialGradient(bx, by, 2, bx, by, 34 * flick);
      bGrad.addColorStop(0, 'rgba(251, 146, 60, 0.85)');
      bGrad.addColorStop(0.5, 'rgba(45, 212, 191, 0.35)');
      bGrad.addColorStop(1, 'rgba(45, 212, 191, 0)');
      ctx.fillStyle = bGrad;
      ctx.fillRect(bx - 42, by - 42, 84, 84);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(Math.round(bx - 3), Math.round(by - 5), 6, 8);
    } else if (theme.feature === 'windmill') {
      // Child of Light distant rotating windmill + drifting cyan motes
      const wx = structX + 95;
      const wy = horizonY - 64;
      ctx.fillStyle = theme.midRidge;
      ctx.fillRect(wx - 16, wy, 32, 76);
      ctx.save();
      ctx.translate(wx, wy + 8);
      ctx.rotate(t * 0.55);
      ctx.fillStyle = theme.nearRidge;
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI * 0.5);
        ctx.fillRect(-3, 0, 6, 48);
        ctx.fillRect(-7, 14, 14, 28);
      }
      ctx.restore();
      // Drifting glowing firefly wisps
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = theme.accentGlow;
      for (let i = 0; i < 14; i++) {
        const mx = ((W * (i / 14) + Math.sin(t * 0.7 + i * 2.1) * 45) % W + W) % W;
        const my = horizonY * 0.35 + ((i * 53 + Math.cos(t * 0.9 + i) * 32) % (horizonY * 0.6));
        ctx.globalAlpha = 0.35 + 0.55 * Math.abs(Math.sin(t * 2.4 + i));
        ctx.fillRect(Math.round(mx), Math.round(my), 4, 4);
      }
      ctx.restore();
    }

    // Near Silhouette Ridge
    this.drawMountainLayer(ctx, W, horizonY + 26, 36, 0.0115, 4.3, parallax * 0.76, theme.nearRidge);

    // Falling Pixel Snow for Starlight Summit or Ice Arena
    if (theme.feature === 'snow' || world.arena.id === 'ice') {
      ctx.fillStyle = '#f8fafc';
      const flakes = this.quality === 'low' ? 24 : 52;
      for (let i = 0; i < flakes; i++) {
        const fx = ((i * 97 + t * (16 + (i % 4) * 5) + Math.sin(t + i) * 18) % W + W) % W;
        const fy = ((i * 61 + t * (34 + (i % 5) * 9)) % (horizonY + 40));
        ctx.globalAlpha = 0.55 + (i % 3) * 0.15;
        ctx.fillRect(Math.round(fx), Math.round(fy), 3, 3);
      }
      ctx.globalAlpha = 1;
    }

    // Soft glowing horizon mist strip separating background world from crisp foreground court
    const mistGrad = ctx.createLinearGradient(0, horizonY - 36, 0, horizonY + 46);
    mistGrad.addColorStop(0, 'rgba(255,255,255,0)');
    mistGrad.addColorStop(0.55, theme.sunGlow);
    mistGrad.addColorStop(1, 'rgba(8,10,18,0.65)');
    ctx.fillStyle = mistGrad;
    ctx.fillRect(0, horizonY - 36, W, 82);
  }

  private drawMountainLayer(
    ctx: CanvasRenderingContext2D,
    W: number,
    baseY: number,
    amp: number,
    freq: number,
    seed: number,
    offset: number,
    color: string,
  ): void {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, this.height);
    const step = 28;
    for (let x = 0; x <= W + step; x += step) {
      const wx = x - offset;
      const h =
        Math.sin(wx * freq + seed) * amp * 0.55 +
        Math.cos(wx * freq * 2.1 + seed * 1.7) * amp * 0.3 +
        Math.abs(Math.sin(wx * freq * 0.65 + seed * 0.5)) * amp * 0.45;
      ctx.lineTo(x, baseY - h);
    }
    ctx.lineTo(W + step, this.height);
    ctx.closePath();
    ctx.fill();
  }

  private drawCourt(
    ctx: CanvasRenderingContext2D,
    world: PhysicsWorld,
    theme: HorizonTheme,
  ): void {
    const hw = world.courtHalfWidth;
    const ftActive = Boolean(world.freeThrow?.active);
    const ftSide = world.freeThrow?.hoopSide ?? 1;

    // During Free Throws, hide the other half of the court so only the shooter's half-court exists!
    const leftWorldX = ftActive ? (ftSide === 1 ? -0.4 : -hw - 0.8) : -hw - 0.8;
    const rightWorldX = ftActive ? (ftSide === 1 ? hw + 0.8 : 0.4) : hw + 0.8;

    const pLeft = this.worldToPx(leftWorldX, 0);
    const pRight = this.worldToPx(rightWorldX, 0);
    const floorY = Math.round(pLeft.y);
    const deckHeight = Math.max(120, this.height - floorY + 20);
    const courtW = Math.max(10, pRight.x - pLeft.x);

    // Arena-styled crisp pixel deck colors
    const baseHex = hexNumToCss(world.arena.floorBaseHex);
    const accentHex = hexNumToCss(world.arena.floorAccentHex);
    const plankDark = shadeHex(baseHex, 0.82);
    const plankEdge = shadeHex(baseHex, 0.52);

    // Subtle dark base beneath court
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, floorY, this.width, deckHeight);

    // Main court surface with crisp 16-bit plank stripes
    const deckGrad = ctx.createLinearGradient(0, floorY, 0, floorY + 95);
    deckGrad.addColorStop(0, shadeHex(baseHex, 1.12));
    deckGrad.addColorStop(0.24, baseHex);
    deckGrad.addColorStop(1, plankDark);
    ctx.fillStyle = deckGrad;
    ctx.fillRect(pLeft.x, floorY, courtW, deckHeight);

    // Pixel hardwood/boardwalk plank grid lines
    ctx.fillStyle = 'rgba(0,0,0,0.14)';
    const plankStep = Math.max(14, Math.round(this.pixelsPerMeter * this.camZoom * 0.45));
    for (let x = pLeft.x; x < pRight.x; x += plankStep) {
      ctx.fillRect(Math.round(x), floorY, 2, deckHeight);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(pLeft.x, floorY, courtW, 4);
    ctx.fillStyle = plankEdge;
    ctx.fillRect(pLeft.x, floorY + 4, courtW, 3);

    // Painted key lanes beneath each visible hoop
    for (const hoop of world.hoops) {
      if (ftActive && hoop.side !== ftSide) continue;
      const laneOuterX = hoop.side * (hw * 0.56);
      const laneInnerX = hoop.side * (hw + 0.35);
      const lx1 = this.worldToPx(Math.min(laneOuterX, laneInnerX), 0).x;
      const lx2 = this.worldToPx(Math.max(laneOuterX, laneInnerX), 0).x;
      ctx.fillStyle = accentHex;
      ctx.globalAlpha = 0.24;
      ctx.fillRect(lx1, floorY + 5, lx2 - lx1, 34);
      ctx.globalAlpha = 1;

      // 3-point line tick mark
      const threeX = this.worldToPx(getThreePointLineX(world, hoop.side), 0).x;
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(Math.round(threeX) - 2, floorY + 2, 4, 24);

      // Layup midpoint boundary subtle tick (between center logo and opponent 3PT line)
      const layX = this.worldToPx(getLayupZoneLineX(world, hoop.side), 0).x;
      ctx.fillStyle = 'rgba(254, 240, 138, 0.45)';
      ctx.fillRect(Math.round(layX) - 1, floorY + 3, 2, 14);
    }

    // Extended Free Throw line marker when in Free Throw stage
    if (ftActive && world.freeThrow) {
      const ftX = this.worldToPx(world.freeThrow.ftLineX, 0).x;
      ctx.fillStyle = '#facc15';
      ctx.fillRect(Math.round(ftX) - 3, floorY + 1, 6, 42);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('FT LINE', ftX, floorY + 56);
    } else {
      // Center-court line & Hoop Story medallion
      const centerX = this.worldToPx(0, 0).x;
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.fillRect(Math.round(centerX) - 2, floorY + 2, 4, 46);
      ctx.fillStyle = accentHex;
      ctx.globalAlpha = 0.32;
      ctx.beginPath();
      ctx.ellipse(centerX, floorY + 22, 34 * this.camZoom, 11 * this.camZoom, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.85;
      ctx.strokeStyle = '#fef3c7';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Glowing court edge trim reflecting current horizon theme
    ctx.fillStyle = theme.accentGlow;
    ctx.globalAlpha = 0.45;
    ctx.fillRect(pLeft.x, floorY - 2, courtW, 2);
    ctx.globalAlpha = 1;
  }

  private drawWindStreaks(ctx: CanvasRenderingContext2D, world: PhysicsWorld): void {
    const dir = Math.sin(world.elapsedTime * 1.45) >= 0 ? 1 : -1;
    ctx.save();
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.38)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 10; i++) {
      const y = 70 + i * ((this.height * 0.55) / 10);
      const speed = 260 + (i % 3) * 85;
      const x = (((this.animTime * speed * dir + i * 190) % (this.width + 180)) + this.width + 180) % (this.width + 180) - 90;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + dir * 72, y + Math.sin(this.animTime * 4 + i) * 4);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawHoopBack(ctx: CanvasRenderingContext2D, hoop: HoopState, world: PhysicsWorld): void {
    const scale = this.pixelsPerMeter * this.camZoom;
    const poleWorldX = hoop.backboardX + hoop.side * 0.46;
    const poleBase = this.worldToPx(poleWorldX, 0);
    const poleTop = this.worldToPx(poleWorldX, hoop.rimY + 0.6);
    const boardCenter = this.worldToPx(hoop.backboardX, (hoop.backboardBottomY + hoop.backboardTopY) * 0.5);
    const boardTop = this.worldToPx(hoop.backboardX, hoop.backboardTopY);
    const boardBot = this.worldToPx(hoop.backboardX, hoop.backboardBottomY);

    // Pixel stanchion pole & angled neck
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(Math.round(poleBase.x - 10), Math.round(poleTop.y), 20, Math.round(poleBase.y - poleTop.y));
    ctx.fillStyle = '#334155';
    ctx.fillRect(Math.round(poleBase.x - 7), Math.round(poleTop.y + 2), 14, Math.round(poleBase.y - poleTop.y - 2));
    // Padded base
    ctx.fillStyle = hoop.team === 'blue' ? '#1d4ed8' : '#b91c1c';
    ctx.fillRect(Math.round(poleBase.x - 12), Math.round(poleBase.y - 44), 24, 44);
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 2;
    ctx.strokeRect(Math.round(poleBase.x - 12), Math.round(poleBase.y - 44), 24, 44);

    // Crossbar connecting stanchion to backboard
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = Math.max(4, scale * 0.12);
    ctx.beginPath();
    ctx.moveTo(poleTop.x, poleTop.y + 8);
    ctx.lineTo(boardCenter.x, boardCenter.y);
    ctx.stroke();

    // Backboard glass slab (shows jagged shattered blast hole if destroyed!)
    const boardH = Math.max(24, boardBot.y - boardTop.y);
    const boardW = Math.max(10, scale * 0.16);
    const bx = Math.round(boardCenter.x - boardW * 0.5);
    const by = Math.round(boardTop.y);

    const isShattered =
      hoop.destroyed || world.backboardShatteredSide === hoop.side;

    ctx.fillStyle = isShattered ? 'rgba(148, 163, 184, 0.24)' : 'rgba(226, 232, 240, 0.72)';
    ctx.fillRect(bx, by, boardW, boardH);
    ctx.strokeStyle = isShattered ? '#ef4444' : '#0f172a';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(bx, by, boardW, boardH);

    // Target box stripe on inner glass face
    ctx.fillStyle = hoop.team === 'blue' ? '#38bdf8' : '#f97316';
    ctx.fillRect(
      hoop.side === 1 ? bx : bx + boardW - 3,
      by + boardH * 0.44,
      3,
      boardH * 0.3,
    );

    if (isShattered) {
      // Jagged pixel blast hole & cracks
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(bx, by + boardH * 0.35);
      ctx.lineTo(bx + boardW, by + boardH * 0.5);
      ctx.lineTo(bx, by + boardH * 0.72);
      ctx.stroke();
    }
  }

  private drawHoopFront(ctx: CanvasRenderingContext2D, hoop: HoopState, world: PhysicsWorld): void {
    const scale = this.pixelsPerMeter * this.camZoom;
    const isVoidPull =
      hoop.destroyed && hoop.destroyType === 'fin_black_hole' && world.finishingCamera?.active;

    // Pull offset when Void Vortex rips the hoop apart!
    const vortexPull = isVoidPull
      ? Math.sin(this.animTime * 22) * 8
      : 0;

    // 1. Verlet Pixel Net Strings
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.88)';
    ctx.lineWidth = Math.max(1.5, scale * 0.032);
    const nodes = hoop.netNodes;
    const cols = 4;
    const rows = Math.floor(nodes.length / cols);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c;
        const a = nodes[idx];
        if (!a) continue;
        const sa = this.worldToPx(a.x, a.y);
        if (c + 1 < cols && nodes[idx + 1]) {
          const sb = this.worldToPx(nodes[idx + 1].x, nodes[idx + 1].y);
          ctx.beginPath();
          ctx.moveTo(sa.x + vortexPull * 0.4, sa.y);
          ctx.lineTo(sb.x + vortexPull * 0.4, sb.y);
          ctx.stroke();
        }
        if (r + 1 < rows && nodes[idx + cols]) {
          const sc = this.worldToPx(nodes[idx + cols].x, nodes[idx + cols].y);
          ctx.beginPath();
          ctx.moveTo(sa.x + vortexPull * 0.4, sa.y);
          ctx.lineTo(sc.x + vortexPull * 0.4, sc.y);
          ctx.stroke();
        }
      }
    }

    // 2. Magnet Rim pulse rings if active
    const rimCenter = this.worldToPx(hoop.rimX, hoop.rimY);
    if (world.modifier.rimMagnet) {
      const pulse = (this.animTime * 2.2) % 1;
      ctx.save();
      ctx.strokeStyle = `rgba(56, 189, 248, ${(1 - pulse) * 0.65})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(rimCenter.x, rimCenter.y, (18 + pulse * 34) * this.camZoom, (7 + pulse * 14) * this.camZoom, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 3. Rim iron bar (splits cleanly into broken halves when hoop.destroyed!)
    const frontPt = this.worldToPx(hoop.frontRimX, hoop.rimY + Math.sin(hoop.flexAngle) * 0.14);
    const backPt = this.worldToPx(hoop.backRimX, hoop.rimY);
    const rimThick = Math.max(4, scale * 0.085);

    if (hoop.destroyed) {
      // Split broken glowing rim pieces
      ctx.strokeStyle = hoop.destroyType === 'fin_ice_shatter' ? '#38bdf8' : '#f97316';
      ctx.lineWidth = rimThick;
      ctx.lineCap = 'square';
      ctx.beginPath();
      ctx.moveTo(backPt.x, backPt.y);
      ctx.lineTo(lerp(backPt.x, frontPt.x, 0.45), backPt.y + 8);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(frontPt.x + vortexPull, frontPt.y + 14);
      ctx.lineTo(lerp(backPt.x, frontPt.x, 0.6) + vortexPull, frontPt.y + 22);
      ctx.stroke();
    } else {
      // Dark outline + bright arcade orange iron (plus silver steel double-rim bar for double_rim modifier!)
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = rimThick + 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(backPt.x, backPt.y);
      ctx.lineTo(frontPt.x, frontPt.y);
      ctx.stroke();

      ctx.strokeStyle = world.modifier.id === 'double_rim' ? '#94a3b8' : '#ea580c';
      ctx.lineWidth = rimThick;
      ctx.beginPath();
      ctx.moveTo(backPt.x, backPt.y);
      ctx.lineTo(frontPt.x, frontPt.y);
      ctx.stroke();

      if (world.modifier.id === 'double_rim') {
        ctx.strokeStyle = '#f97316';
        ctx.lineWidth = Math.max(2, rimThick * 0.55);
        ctx.beginPath();
        ctx.moveTo(backPt.x, backPt.y + 4);
        ctx.lineTo(frontPt.x, frontPt.y + 4);
        ctx.stroke();
      }
    }
  }

  /**
   * Draws a chunky, expressive Pixelated Bobblehead player rigidly anchored at the neck
   * so heads never detach or spin wildly.
   */
  private drawBobbleheadPlayer(
    ctx: CanvasRenderingContext2D,
    p: RagdollPlayer,
    world: PhysicsWorld,
  ): void {
    const scale = this.pixelsPerMeter * this.camZoom;
    const star = getCharacterById(p.characterId);
    const isBlueCustom = p.team === 'blue' && p.characterId === 'char_custom';
    const isRedCustom = p.team === 'red' && p.characterId === 'char_custom';

    const jerseyHex = isBlueCustom ? '#2563eb' : isRedCustom ? '#dc2626' : star.jerseyHex;
    const shortsHex = isBlueCustom ? '#1e40af' : isRedCustom ? '#991b1b' : star.shortsHex;
    const trimHex = isBlueCustom ? '#93c5fd' : isRedCustom ? '#fca5a5' : star.trimHex;
    const numHex = star.numHex;
    const skinCss = hexNumToCss(star.skinHex);
    const skinShade = shadeHex(skinCss, 0.78);
    const hairCss = hexNumToCss(star.hairHex);
    const bandCss = hexNumToCss(star.bandHex);

    const sneakerStyle =
      p.team === 'blue' && this.cosmetics.sneaker !== 'retro_white'
        ? SNEAKER_PALETTE[this.cosmetics.sneaker]
        : { main: hexNumToCss(star.sneakerHex), trim: trimHex };

    const activeHeadgear =
      p.team === 'blue' && p.characterId === 'char_custom'
        ? this.cosmetics.headgear
        : p.team === 'blue' && this.cosmetics.headgear !== 'headband'
          ? this.cosmetics.headgear
          : star.hairStyle === 'afro'
            ? 'afro'
            : star.hairStyle === 'goggles'
              ? 'goggles'
              : star.hairStyle === 'headband_beard'
                ? 'headband'
                : 'none';

    const footScreen = this.worldToPx(p.x, 0);
    const bodyScreen = this.worldToPx(p.x, p.y);

    // 1. Cast drop shadow on court deck
    const heightAboveFloor = Math.max(0, p.y - 1.1 * p.heightScale);
    const shadowScale = clamp(1 - heightAboveFloor * 0.14, 0.38, 1);
    ctx.fillStyle = 'rgba(0,0,0,0.38)';
    ctx.beginPath();
    ctx.ellipse(
      footScreen.x,
      footScreen.y + 4,
      scale * 0.44 * p.widthScale * shadowScale,
      scale * 0.1 * shadowScale,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();

    // 2. Active Ability / Surge Aura Glow
    if (p.abilityActiveTimer > 0 || p.surgeTimer > 0 || p.repelShieldTimer > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const auraR = scale * 0.95;
      const auraGrad = ctx.createRadialGradient(bodyScreen.x, bodyScreen.y, 6, bodyScreen.x, bodyScreen.y, auraR);
      auraGrad.addColorStop(0, p.team === 'blue' ? 'rgba(56,189,248,0.45)' : 'rgba(249,115,22,0.45)');
      auraGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = auraGrad;
      ctx.beginPath();
      ctx.arc(bodyScreen.x, bodyScreen.y, auraR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const hUnit = scale * p.heightScale;
    const wUnit = scale * p.widthScale;
    const flatY = p.flattenedTimer > 0 ? 0.42 : 1;

    ctx.save();
    ctx.translate(bodyScreen.x, bodyScreen.y);
    ctx.rotate(-p.angle);
    ctx.scale(p.squashX, p.squashY * flatY);

    // Subtle horizontal spin squeeze during 360 dunk or Jelly twist
    if (Math.abs(p.dunkSpinAngle) > 0.08) {
      const cosSpin = Math.cos(p.dunkSpinAngle);
      ctx.scale(Math.sign(cosSpin || 1) * Math.max(0.35, Math.abs(cosSpin)), 1);
    }

    const torsoW = wUnit * 0.46;
    const torsoH = hUnit * 0.56;
    const hipY = torsoH * 0.45;
    const shoulderY = -torsoH * 0.38;
    const armLen = hUnit * 0.68 * world.modifier.armLengthScale * p.armStretchScale;
    const legLen = hUnit * 0.58;

    // 3. Back Arm (off-arm — visibly scoops upward during two-stage Jelly hand-switch!)
    this.drawPixelArm(
      ctx,
      -p.facing * torsoW * 0.34,
      shoulderY,
      p.offArmAngle - p.angle,
      armLen * 0.94,
      wUnit * 0.13,
      skinShade,
      bandCss,
    );

    // 4. Legs & Pixel Sneakers
    const stride = Math.sin(p.legPhase) * p.legSpread * 0.72;
    this.drawPixelLeg(ctx, -torsoW * 0.22, hipY, -stride, legLen, wUnit * 0.14, shortsHex, sneakerStyle, p.facing);
    this.drawPixelLeg(ctx, torsoW * 0.22, hipY, stride, legLen, wUnit * 0.14, shortsHex, sneakerStyle, p.facing);

    // 5. Compact Pixel Basketball Shorts
    const shortsW = torsoW * 1.04;
    const shortsH = torsoH * 0.36;
    ctx.fillStyle = shortsHex;
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 2.5;
    ctx.fillRect(-shortsW * 0.5, hipY - shortsH * 0.35, shortsW, shortsH);
    ctx.strokeRect(-shortsW * 0.5, hipY - shortsH * 0.35, shortsW, shortsH);
    ctx.fillStyle = trimHex;
    ctx.fillRect(-shortsW * 0.5 + 2, hipY - shortsH * 0.35 + 2, 3, shortsH - 4);

    // 6. Compact Athletic Pixel Jersey Torso
    ctx.fillStyle = p.hitFlash > 0 ? '#ffffff' : jerseyHex;
    ctx.fillRect(-torsoW * 0.5, -torsoH * 0.52, torsoW, torsoH * 0.88);
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(-torsoW * 0.5, -torsoH * 0.52, torsoW, torsoH * 0.88);
    // Jersey collar & side trim
    ctx.fillStyle = trimHex;
    ctx.fillRect(-torsoW * 0.3, -torsoH * 0.52 + 2, torsoW * 0.6, 4);
    // Crisp Jersey Number
    ctx.fillStyle = numHex;
    ctx.font = `900 ${Math.max(9, Math.round(torsoH * 0.42))}px monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.jerseyNumber), 0, -torsoH * 0.08);

    // 7. Oversized Pixelated Bobblehead RIGIDLY anchored at neck socket (clamped headAngle!)
    const neckY = -torsoH * 0.54;
    const clampedHeadAngle = clamp(p.headAngle - p.angle * 0.35, -0.58, 0.58);
    const headScaleMod = world.modifier.headScale;
    // Bobblehead proportion (~1.46x head ratio matching Kobe bobblehead reference)
    const headW = wUnit * 0.62 * headScaleMod;
    const headH = hUnit * 0.58 * headScaleMod;

    ctx.save();
    ctx.translate(0, neckY);
    ctx.rotate(-clampedHeadAngle);

    // Neck peg connector
    ctx.fillStyle = skinShade;
    ctx.fillRect(-headW * 0.14, -4, headW * 0.28, 7);

    // Chunky Pixel Head silhouette with 1px-style dark border
    const hx = -headW * 0.5;
    const hy = -headH - 2;
    ctx.fillStyle = p.hitFlash > 0 ? '#ffffff' : skinCss;
    ctx.fillRect(hx, hy, headW, headH);
    // Side shadow pixel strip
    ctx.fillStyle = skinShade;
    ctx.fillRect(p.facing === 1 ? hx : hx + headW * 0.82, hy, headW * 0.18, headH);
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 2.6;
    ctx.strokeRect(hx, hy, headW, headH);

    // Expressive Bobblehead Eyes & Brow facing direction
    const eyeShift = p.facing * headW * 0.08;
    const eyeY = hy + headH * 0.36;
    const eyeW = Math.max(4, headW * 0.2);
    const eyeH = Math.max(4, headH * 0.2);
    // Left & right white sclera + dark pupil
    for (const side of [-1, 1]) {
      const ex = eyeShift + side * headW * 0.2 - eyeW * 0.5;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ex, eyeY, eyeW, eyeH);
      ctx.fillStyle = '#09090b';
      ctx.fillRect(
        p.facing === 1 ? ex + eyeW * 0.45 : ex,
        eyeY,
        eyeW * 0.55,
        eyeH,
      );
      // Brow bar
      ctx.fillRect(ex, eyeY - 3, eyeW, 2.5);
    }

    // Bobblehead smile / determined mouth (wide grin or O-mouth when ragdolling!)
    const mouthY = hy + headH * 0.72;
    if (p.ragdollMode !== 'none') {
      ctx.fillStyle = '#09090b';
      ctx.fillRect(eyeShift - headW * 0.12, mouthY - 2, headW * 0.24, headH * 0.16);
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(eyeShift - headW * 0.17, mouthY, headW * 0.34, Math.max(3, headH * 0.11));
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(eyeShift - headW * 0.17, mouthY, headW * 0.34, Math.max(3, headH * 0.11));
    }

    // Beard / Goatee
    if (star.hairStyle === 'headband_beard' || star.hairStyle === 'mullet_stache') {
      ctx.fillStyle = hairCss;
      ctx.fillRect(hx + 2, hy + headH * 0.66, headW - 4, headH * 0.34);
      ctx.fillStyle = '#09090b';
      ctx.fillRect(eyeShift - headW * 0.12, mouthY + 1, headW * 0.24, 3);
    } else if (star.hairStyle === 'goatee') {
      ctx.fillStyle = hairCss;
      ctx.fillRect(eyeShift - headW * 0.16, hy + headH * 0.74, headW * 0.32, headH * 0.22);
    }

    // Hair Styles & Headgear
    if (activeHeadgear === 'afro') {
      ctx.fillStyle = '#18181b';
      ctx.fillRect(hx - headW * 0.16, hy - headH * 0.34, headW * 1.32, headH * 0.48);
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 2.4;
      ctx.strokeRect(hx - headW * 0.16, hy - headH * 0.34, headW * 1.32, headH * 0.48);
    } else if (star.hairStyle !== 'bald') {
      ctx.fillStyle = hairCss;
      const hairH =
        star.hairStyle === 'tall_fade' ||
        star.hairStyle === 'fluffy' ||
        star.hairStyle === 'braids' ||
        star.hairStyle === 'dyed_worm'
          ? headH * 0.34
          : headH * 0.2;
      ctx.fillRect(hx - 1, hy - hairH + 4, headW + 2, hairH);
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 2;
      ctx.strokeRect(hx - 1, hy - hairH + 4, headW + 2, hairH);
    }

    if (activeHeadgear === 'headband') {
      ctx.fillStyle = bandCss;
      ctx.fillRect(hx - 1, hy + headH * 0.12, headW + 2, Math.max(4, headH * 0.14));
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(hx - 1, hy + headH * 0.12, headW + 2, Math.max(4, headH * 0.14));
    } else if (activeHeadgear === 'goggles') {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(hx - 1, eyeY - 2, headW + 2, eyeH + 4);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(eyeShift - headW * 0.34, eyeY, eyeW * 1.2, eyeH);
      ctx.fillRect(eyeShift + headW * 0.1, eyeY, eyeW * 1.2, eyeH);
    } else if (activeHeadgear === 'cap') {
      ctx.fillStyle = '#2563eb';
      ctx.fillRect(hx - 1, hy - headH * 0.22, headW + 2, headH * 0.3);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(p.facing === 1 ? hx - headW * 0.28 : hx + headW * 0.72, hy + headH * 0.02, headW * 0.55, 4);
    } else if (activeHeadgear === 'crown') {
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(hx + 2, hy + 2);
      ctx.lineTo(hx + 2, hy - headH * 0.32);
      ctx.lineTo(hx + headW * 0.28, hy - headH * 0.12);
      ctx.lineTo(hx + headW * 0.5, hy - headH * 0.38);
      ctx.lineTo(hx + headW * 0.72, hy - headH * 0.12);
      ctx.lineTo(hx + headW - 2, hy - headH * 0.32);
      ctx.lineTo(hx + headW - 2, hy + 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();

    // 8. Front Shooting / Layup Arm
    this.drawPixelArm(
      ctx,
      p.facing * torsoW * 0.34,
      shoulderY,
      p.armAngle - p.angle,
      armLen,
      wUnit * 0.14,
      p.hitFlash > 0 ? '#ffffff' : skinCss,
      bandCss,
    );

    // 9. Two-Stage Hand-Switch Jelly Visual Arc (shows ball transfer from primary hand to off-hand!)
    if (p.layupPhase === 'jelly' && p.layupTimer > 0) {
      const jPhase = p.jellySwitchPhase;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = jPhase < 0.45 ? '#38bdf8' : '#f472b6';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, shoulderY, armLen * 0.65, -Math.PI * 0.85, Math.PI * 0.15);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();

    // 10. Subtle P1 / P2 indicator chevron above bobblehead
    if (!world.freeThrow?.active) {
      const tagPos = this.worldToPx(p.x, p.y + 1.48 * p.heightScale);
      ctx.fillStyle = p.team === 'blue' ? '#38bdf8' : '#f87171';
      ctx.beginPath();
      ctx.moveTo(tagPos.x, tagPos.y + 6);
      ctx.lineTo(tagPos.x - 5, tagPos.y - 1);
      ctx.lineTo(tagPos.x + 5, tagPos.y - 1);
      ctx.closePath();
      ctx.fill();
    }
  }

  private drawPixelArm(
    ctx: CanvasRenderingContext2D,
    sx: number,
    sy: number,
    localAngle: number,
    length: number,
    thickness: number,
    skinColor: string,
    bandColor: string,
  ): void {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(-localAngle);
    const t = Math.max(5, thickness);
    // Upper + forearm crisp pixel bar
    ctx.fillStyle = skinColor;
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 2.2;
    ctx.fillRect(-t * 0.5, -length, t, length);
    ctx.strokeRect(-t * 0.5, -length, t, length);
    // Wristband near hand
    ctx.fillStyle = bandColor;
    ctx.fillRect(-t * 0.5 + 1, -length + 4, t - 2, Math.max(3, t * 0.5));
    ctx.restore();
  }

  private drawPixelLeg(
    ctx: CanvasRenderingContext2D,
    hx: number,
    hy: number,
    swingAngle: number,
    length: number,
    thickness: number,
    shortsColor: string,
    sneaker: { main: string; trim: string },
    facing: 1 | -1,
  ): void {
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(swingAngle);
    const t = Math.max(6, thickness);
    // Legging / calf
    ctx.fillStyle = '#1e2433';
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 2.2;
    ctx.fillRect(-t * 0.5, 0, t, length * 0.82);
    ctx.strokeRect(-t * 0.5, 0, t, length * 0.82);
    // Upper short leg cuff
    ctx.fillStyle = shortsColor;
    ctx.fillRect(-t * 0.55, 0, t * 1.1, length * 0.25);
    // Pixel High-Top Sneaker
    const shoeW = t * 1.65;
    const shoeH = Math.max(6, t * 0.72);
    const shoeX = facing === 1 ? -t * 0.5 : -shoeW + t * 0.5;
    ctx.fillStyle = sneaker.main;
    ctx.fillRect(shoeX, length * 0.76, shoeW, shoeH);
    ctx.fillStyle = sneaker.trim;
    ctx.fillRect(shoeX + 2, length * 0.76, shoeW - 4, 3);
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 2.2;
    ctx.strokeRect(shoeX, length * 0.76, shoeW, shoeH);
    ctx.restore();
  }

  /**
   * Glowing multi-pass additive shot trail for green releases, jelly layups, and heat-checks!
   */
  private drawShotTrail(ctx: CanvasRenderingContext2D, world: PhysicsWorld): void {
    const b = world.ball;
    if (b.holderId !== null) return;
    const speed = Math.hypot(b.vx, b.vy);
    const showGlowTrail =
      b.isGreenShot || b.isJellyLay || b.isHeatCheckBall || b.logoMagnet || speed > 9.5;
    if (!showGlowTrail) return;

    const palette = TRAIL_PALETTE[this.cosmetics.trail] ?? TRAIL_PALETTE.trail_emerald;
    const len = b.trailX.length;
    const pts: ScreenPoint[] = [];
    for (let i = 0; i < len; i++) {
      const idx = (b.trailHead + i) % len;
      pts.push(this.worldToPx(b.trailX[idx], b.trailY[idx]));
    }
    pts.push(this.worldToPx(b.x, b.y));

    if (pts.length < 2) return;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const passes = this.quality === 'low' ? 2 : 3;
    for (let pass = 0; pass < passes; pass++) {
      for (let i = 1; i < pts.length; i++) {
        const frac = i / pts.length;
        const p0 = pts[i - 1];
        const p1 = pts[i];
        if (Math.hypot(p1.x - p0.x, p1.y - p0.y) > 140) continue;

        let strokeColor: string;
        if (palette.rainbow) {
          const hue = (this.animTime * 240 + i * 24) % 360;
          strokeColor = pass === passes - 1 ? '#ffffff' : `hsl(${hue}, 95%, ${pass === 0 ? 55 : 70}%)`;
        } else {
          strokeColor = pass === 0 ? palette.outer : pass === 1 ? palette.mid : palette.core;
        }

        const baseW = (b.isGreenShot || b.isJellyLay ? 22 : 12) * this.camZoom * frac;
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = pass === 0 ? baseW : pass === 1 ? baseW * 0.52 : Math.max(2, baseW * 0.24);
        ctx.globalAlpha = pass === 0 ? frac * 0.32 : pass === 1 ? frac * 0.65 : frac * 0.9;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  private drawBasketball(ctx: CanvasRenderingContext2D, world: PhysicsWorld): void {
    const b = world.ball;
    const scale = this.pixelsPerMeter * this.camZoom;
    const pos = this.worldToPx(b.x, b.y);
    const r = Math.max(7, b.radius * scale);

    // Subtle ground shadow when loose
    if (!b.holderId) {
      const floorPos = this.worldToPx(b.x, 0);
      const sScale = clamp(1 - b.y * 0.12, 0.3, 1);
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.beginPath();
      ctx.ellipse(floorPos.x, floorPos.y + 4, r * 1.05 * sScale, r * 0.32 * sScale, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Glowing halo for green shots, heat checks, or fireball
    if (b.isGreenShot || b.isHeatCheckBall || b.isJellyLay || this.cosmetics.ball === 'fireball') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const trail = TRAIL_PALETTE[this.cosmetics.trail] ?? TRAIL_PALETTE.trail_emerald;
      const haloColor =
        b.isHeatCheckBall || this.cosmetics.ball === 'fireball' ? '#f97316' : trail.outer;
      const g = ctx.createRadialGradient(pos.x, pos.y, r * 0.4, pos.x, pos.y, r * 2.3);
      g.addColorStop(0, haloColor);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, r * 2.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Determine active ball cosmetic colors
    const ballCosmetic: BallCosmeticId = this.cosmetics.ball;
    const item = getCosmeticItem(ballCosmetic);
    let primary = item.swatchPrimary;
    let seam = item.swatchSecondary;
    let accent = item.swatchAccent ?? '#ffffff';

    if (world.modifier.ballStyle === 'steel') {
      primary = '#64748b';
      seam = '#1e293b';
      accent = '#e2e8f0';
    } else if (world.modifier.ballStyle === 'beach') {
      primary = '#f43f5e';
      seam = '#facc15';
      accent = '#38bdf8';
    } else if (world.modifier.ballStyle === 'gold') {
      primary = '#f59e0b';
      seam = '#78350f';
      accent = '#fef08a';
    }

    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.rotate(-b.angle);

    // Main sphere body
    ctx.fillStyle = b.hitFlash > 0 ? '#ffffff' : primary;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // Specular pixel highlight
    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.48;
    ctx.beginPath();
    ctx.arc(-r * 0.3, -r * 0.3, r * 0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Classic basketball seams
    ctx.strokeStyle = seam;
    ctx.lineWidth = Math.max(1.5, r * 0.14);
    ctx.beginPath();
    ctx.moveTo(-r, 0);
    ctx.lineTo(r, 0);
    ctx.moveTo(0, -r);
    ctx.lineTo(0, r);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(-r * 0.65, 0, r * 0.68, -Math.PI * 0.42, Math.PI * 0.42);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(r * 0.65, 0, r * 0.68, Math.PI * 0.58, Math.PI * 1.42);
    ctx.stroke();

    // Crisp outer dark border
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  }

  /**
   * Renders dedicated animated foreground spectacle for all 6 Hoop-Destroying Finishing FX!
   */
  private drawFinishingOverlay(ctx: CanvasRenderingContext2D, world: PhysicsWorld): void {
    const fc = world.finishingCamera;
    if (!fc) return;
    const pt = this.worldToPx(fc.rimX, fc.rimY);
    const prog = clamp(1 - fc.timer / Math.max(0.01, fc.duration), 0, 1);
    const scale = this.pixelsPerMeter * this.camZoom;
    const t = this.animTime;

    ctx.save();
    if (fc.finishingId === 'fin_black_hole') {
      // VOID VORTEX: Swirling purple-cyan black hole tearing apart hoop & pulling opponent!
      const radius = scale * (0.45 + Math.sin(Math.min(1, prog * 1.6) * Math.PI * 0.5) * 0.95);
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 4; i++) {
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(t * (5 + i * 1.8) * (i % 2 === 0 ? 1 : -1));
        ctx.strokeStyle = i % 2 === 0 ? '#a855f7' : '#22d3ee';
        ctx.lineWidth = 5 - i;
        ctx.globalAlpha = 0.72 * (1 - prog * 0.35);
        ctx.beginPath();
        ctx.arc(0, 0, radius * (0.55 + i * 0.22), 0, Math.PI * 1.45);
        ctx.stroke();
        ctx.restore();
      }
      ctx.globalCompositeOperation = 'source-over';
      const coreGrad = ctx.createRadialGradient(pt.x, pt.y, 4, pt.x, pt.y, radius * 0.8);
      coreGrad.addColorStop(0, '#020617');
      coreGrad.addColorStop(0.65, '#1e1b4b');
      coreGrad.addColorStop(1, 'rgba(124,58,237,0)');
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, radius * 0.8, 0, Math.PI * 2);
      ctx.fill();
    } else if (fc.finishingId === 'fin_meteor_boom') {
      // DRAGON NOVA: Pixel emerald fire-breathing dragon bursting out of the shattered backboard!
      const emerge = clamp(prog * 2.4, 0, 1);
      const dir = -fc.hoopSide; // Bursts inward onto the court
      const dx = pt.x + dir * scale * (0.35 + emerge * 0.85);
      const dy = pt.y - scale * 0.12 + Math.sin(t * 16) * 4;

      // Blazing fire breath stream
      ctx.globalCompositeOperation = 'lighter';
      const breathLen = scale * (1.2 + Math.sin(t * 28) * 0.25) * emerge;
      const fireGrad = ctx.createLinearGradient(dx, dy, dx + dir * breathLen, dy);
      fireGrad.addColorStop(0, '#fef08a');
      fireGrad.addColorStop(0.45, '#f97316');
      fireGrad.addColorStop(1, 'rgba(239,68,68,0)');
      ctx.fillStyle = fireGrad;
      ctx.beginPath();
      ctx.moveTo(dx + dir * 18, dy - 10);
      ctx.lineTo(dx + dir * breathLen, dy - 30);
      ctx.lineTo(dx + dir * breathLen, dy + 28);
      ctx.lineTo(dx + dir * 18, dy + 12);
      ctx.closePath();
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';

      // Chunky Pixel Emerald Dragon Head & Spines
      ctx.save();
      ctx.translate(dx, dy);
      ctx.scale(dir, 1);
      const u = Math.max(4, scale * 0.09);
      ctx.fillStyle = '#059669';
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 2.5;
      // Neck & skull
      ctx.fillRect(-u * 6, -u * 2.2, u * 6, u * 4.4);
      ctx.strokeRect(-u * 6, -u * 2.2, u * 6, u * 4.4);
      // Upper snout & lower roaring jaw
      ctx.fillStyle = '#10b981';
      ctx.fillRect(-u * 0.5, -u * 2.6, u * 4.6, u * 2.4);
      ctx.strokeRect(-u * 0.5, -u * 2.6, u * 4.6, u * 2.4);
      ctx.fillRect(0, u * 0.8, u * 3.8, u * 1.4);
      ctx.strokeRect(0, u * 0.8, u * 3.8, u * 1.4);
      // Golden dorsal horns & glowing yellow eye
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-u * 4.5, -u * 3.8, u * 1.6, u * 1.6);
      ctx.fillRect(-u * 2.0, -u * 4.0, u * 1.6, u * 1.8);
      ctx.fillRect(u * 0.6, -u * 1.8, u * 1.2, u * 1.0);
      // White pixel fangs
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(u * 2.2, -u * 0.2, u * 0.8, u * 0.9);
      ctx.fillRect(u * 3.2, -u * 0.2, u * 0.8, u * 0.9);
      ctx.restore();
    } else if (fc.finishingId === 'fin_rim_inferno') {
      // RIM INFERNO: Roaring flames engulfing broken hoop
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 6; i++) {
        const fx = pt.x + (i - 2.5) * 14;
        const fh = (34 + Math.sin(t * 22 + i) * 14) * (1 - prog * 0.4);
        const fGrad = ctx.createLinearGradient(fx, pt.y + 10, fx, pt.y - fh);
        fGrad.addColorStop(0, '#ef4444');
        fGrad.addColorStop(0.55, '#f97316');
        fGrad.addColorStop(1, 'rgba(253, 224, 71, 0)');
        ctx.fillStyle = fGrad;
        ctx.beginPath();
        ctx.arc(fx, pt.y - fh * 0.35, 16, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (fc.finishingId === 'fin_ice_shatter') {
      // FROST SHATTER: Crystalline ice starburst spikes radiating from rim
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = '#bae6fd';
      ctx.lineWidth = 3;
      const r = scale * (0.55 + prog * 0.65);
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2 + 0.2;
        ctx.globalAlpha = (1 - prog * 0.7) * 0.85;
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y);
        ctx.lineTo(pt.x + Math.cos(ang) * r, pt.y + Math.sin(ang) * r);
        ctx.stroke();
      }
    } else if (fc.finishingId === 'fin_lightning_strike' && prog < 0.65 && Math.random() < 0.35) {
      this.spawnLightningBolt(fc.rimX + (Math.random() - 0.5) * 0.6, fc.rimY + 6.2, fc.rimX, fc.rimY, '#38bdf8');
    }
    ctx.restore();
  }

  private updateParticles(dt: number, world: PhysicsWorld): void {
    const fc = world.finishingCamera;
    const vortexActive = fc?.active && fc.finishingId === 'fin_black_hole';

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      if (vortexActive && fc && p.shape !== 'ring') {
        // Pull particles swirl-wise toward the black hole rim
        const dx = fc.rimX - p.x;
        const dy = fc.rimY - p.y;
        const dist = Math.max(0.2, Math.hypot(dx, dy));
        p.vx += ((dx / dist) * 18 - (dy / dist) * 9) * dt;
        p.vy += ((dy / dist) * 18 + (dx / dist) * 9) * dt;
      } else {
        p.vy -= p.gravity * dt;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.y < 0.05 && p.shape !== 'ring') {
        p.y = 0.05;
        p.vy = Math.abs(p.vy) * 0.35;
        p.vx *= 0.75;
      }
      p.rot += p.vrot * dt;
      p.alpha = clamp(p.life / p.maxLife, 0, 1);
    }

    for (let i = this.bolts.length - 1; i >= 0; i--) {
      this.bolts[i].life -= dt;
      if (this.bolts[i].life <= 0) {
        this.bolts.splice(i, 1);
      }
    }
  }

  private drawParticles(ctx: CanvasRenderingContext2D): void {
    for (const p of this.particles) {
      const pt = this.worldToPx(p.x, p.y);
      ctx.save();
      if (p.additive) {
        ctx.globalCompositeOperation = 'lighter';
      }
      ctx.globalAlpha = p.alpha;
      ctx.translate(pt.x, pt.y);

      if (p.shape === 'ring') {
        const prog = 1 - p.life / p.maxLife;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(2, (1 - prog) * 6);
        ctx.beginPath();
        ctx.arc(0, 0, p.size * (0.6 + prog * 3.4) * this.camZoom, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.shape === 'confetti') {
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size * 0.65, -p.size * 0.3, p.size * 1.3, p.size * 0.6);
      } else if (p.shape === 'shard') {
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(-p.size * 0.6, -p.size * 0.4);
        ctx.lineTo(p.size * 0.7, 0);
        ctx.lineTo(-p.size * 0.2, p.size * 0.6);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillStyle = p.color;
        const s = Math.max(2, Math.round(p.size * this.camZoom));
        ctx.fillRect(-s * 0.5, -s * 0.5, s, s);
      }
      ctx.restore();
    }
  }

  private drawBolts(ctx: CanvasRenderingContext2D): void {
    if (this.bolts.length === 0) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (const bolt of this.bolts) {
      const a = clamp(bolt.life / bolt.maxLife, 0, 1);
      // Outer cyan glow
      ctx.strokeStyle = bolt.color;
      ctx.lineWidth = 8 * a;
      ctx.globalAlpha = a * 0.55;
      ctx.beginPath();
      for (const seg of bolt.segments) {
        const p1 = this.worldToPx(seg.x1, seg.y1);
        const p2 = this.worldToPx(seg.x2, seg.y2);
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
      }
      ctx.stroke();

      // White core
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.8 * a;
      ctx.globalAlpha = a;
      ctx.stroke();
    }
    ctx.restore();
  }

  public dispose(): void {
    if (this.canvas.parentElement === this.container) {
      this.container.removeChild(this.canvas);
    }
  }
}
