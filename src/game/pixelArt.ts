import * as THREE from 'three';
import type { ArenaId } from './types';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [canvas, ctx];
}

function toNearestTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Helper: crisp pixel-art cumulus cloud matching the warm-lit layered pixel style */
function drawPixelCloud(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  topHex: string,
  midHex: string,
  shadowHex: string,
): void {
  const puffs = [
    [0, 3, 18, 5],
    [4, 1, 12, 4],
    [11, 2, 11, 5],
    [18, 4, 9, 4],
    [-4, 4, 8, 4],
  ];
  for (const [px, py, pw, ph] of puffs) {
    ctx.fillStyle = shadowHex;
    ctx.fillRect(
      Math.round(x + px * scale),
      Math.round(y + (py + 1.4) * scale),
      Math.round(pw * scale),
      Math.round(ph * scale),
    );
  }
  for (const [px, py, pw, ph] of puffs) {
    ctx.fillStyle = midHex;
    ctx.fillRect(
      Math.round(x + px * scale),
      Math.round(y + py * scale),
      Math.round(pw * scale),
      Math.round(ph * scale),
    );
  }
  for (const [px, py, pw, ph] of puffs) {
    ctx.fillStyle = topHex;
    ctx.fillRect(
      Math.round(x + (px + 1) * scale),
      Math.round(y + py * scale),
      Math.round(Math.max(2, (pw - 2) * scale)),
      Math.round(Math.max(1, ph * 0.45 * scale)),
    );
  }
}

/** Helper: lush pixel-art foliage tree with dark outline, 3-tone leafy cluster & textured trunk */
function drawPixelTree(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  height: number,
  outlineHex: string,
  darkHex: string,
  midHex: string,
  hiHex: string,
  trunkHex: string,
): void {
  const trunkW = Math.max(3, Math.round(height * 0.14));
  const trunkH = Math.round(height * 0.42);
  ctx.fillStyle = outlineHex;
  ctx.fillRect(cx - Math.floor(trunkW / 2) - 1, baseY - trunkH, trunkW + 2, trunkH);
  ctx.fillStyle = trunkHex;
  ctx.fillRect(cx - Math.floor(trunkW / 2), baseY - trunkH, trunkW, trunkH);

  const canopyY = baseY - Math.round(height * 0.68);
  const rx = Math.round(height * 0.34);
  const ry = Math.round(height * 0.32);

  const blobs = [
    [0, 0, rx, ry],
    [-Math.round(rx * 0.55), Math.round(ry * 0.25), Math.round(rx * 0.72), Math.round(ry * 0.7)],
    [Math.round(rx * 0.55), Math.round(ry * 0.22), Math.round(rx * 0.72), Math.round(ry * 0.7)],
    [0, -Math.round(ry * 0.42), Math.round(rx * 0.72), Math.round(ry * 0.62)],
  ];

  // Dark pixel silhouette outline
  ctx.fillStyle = outlineHex;
  for (const [ox, oy, bx, by] of blobs) {
    ctx.fillRect(cx + ox - bx - 1, canopyY + oy - by - 1, bx * 2 + 2, by * 2 + 2);
  }
  // Base shadow green
  ctx.fillStyle = darkHex;
  for (const [ox, oy, bx, by] of blobs) {
    ctx.fillRect(cx + ox - bx, canopyY + oy - by, bx * 2, by * 2);
  }
  // Mid foliage clusters
  ctx.fillStyle = midHex;
  for (const [ox, oy, bx, by] of blobs) {
    ctx.fillRect(cx + ox - bx + 1, canopyY + oy - by, Math.max(2, bx * 2 - 3), Math.max(2, by * 2 - 4));
  }
  // Sunlit top-left highlights & dither leaf dots
  ctx.fillStyle = hiHex;
  for (const [ox, oy, bx, by] of blobs) {
    ctx.fillRect(cx + ox - bx + 2, canopyY + oy - by + 1, Math.max(2, Math.round(bx * 1.1)), Math.max(2, Math.round(by * 0.65)));
  }
}

/** Helper: crisp 16-bit layered cliff/mountain ridge with pixel dithering */
function drawPixelRidge(
  ctx: CanvasRenderingContext2D,
  W: number,
  baseY: number,
  points: Array<[number, number]>,
  fillHex: string,
  highlightHex?: string,
): void {
  ctx.fillStyle = fillHex;
  for (let i = 0; i < points.length - 1; i++) {
    const [x0, y0] = points[i];
    const [x1, y1] = points[i + 1];
    const steps = Math.max(1, Math.abs(x1 - x0));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const px = Math.round(x0 + (x1 - x0) * t);
      const py = Math.round(y0 + (y1 - y0) * t);
      if (px >= 0 && px < W) {
        ctx.fillRect(px, py, 2, Math.max(1, baseY - py));
        if (highlightHex && (px % 4 < 2)) {
          ctx.fillStyle = highlightHex;
          ctx.fillRect(px, py, 2, 2);
          ctx.fillStyle = fillHex;
        }
      }
    }
  }
}

/**
 * Creates a crisp 16-bit sunlit indoor Varsity Gym panorama (NO black background!).
 * Features warm wood paneling, high sunlit clerestory windows showing blue sky & clouds,
 * detailed arena rafters, glowing overhead gym lamps, lively bleachers, benches & press table.
 */
export function createSunlitGymBackdropTexture(): THREE.CanvasTexture {
  const W = 420;
  const H = 210;
  const [canvas, ctx] = makeCanvas(W, H);

  // 1. Warm sunlit gymnasium upper ceiling & wall (NO black!)
  const wallBands = ['#364c6b', '#415c80', '#506e94', '#d8c5a3', '#cdb48d'];
  ctx.fillStyle = wallBands[0];
  ctx.fillRect(0, 0, W, 24);
  ctx.fillStyle = wallBands[1];
  ctx.fillRect(0, 24, W, 24);
  ctx.fillStyle = '#c9b38f';
  ctx.fillRect(0, 48, W, 62);
  // Subtle warm brick/block masonry texture on upper gym wall
  ctx.fillStyle = '#b89f78';
  for (let y = 48; y < 108; y += 6) {
    ctx.fillRect(0, y, W, 1);
    const offset = (y / 6) % 2 === 0 ? 0 : 8;
    for (let x = offset; x < W; x += 16) {
      ctx.fillRect(x, y, 1, 6);
    }
  }

  // 2. Architectural pixel steel rafters + hanging sunlit gym lamps
  ctx.fillStyle = '#24344d';
  ctx.fillRect(0, 12, W, 4);
  ctx.fillRect(0, 38, W, 4);
  for (let x = 0; x < W; x += 28) {
    ctx.fillStyle = '#2c405e';
    ctx.fillRect(x, 0, 3, 44);
    ctx.fillRect(x + 12, 16, 2, 22);
    // Warm glowing gym ceiling light fixture
    if (x % 56 === 0 && x > 10 && x < W - 20) {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(x + 5, 34, 14, 5);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(x + 7, 39, 10, 3);
      // Soft golden sunbeam cone below lamp
      ctx.fillStyle = 'rgba(254, 243, 199, 0.13)';
      ctx.fillRect(x + 2, 42, 20, 48);
      ctx.fillRect(x - 4, 64, 32, 42);
    }
  }

  // 3. Tall Sunlit Clerestory Gym Windows showing vibrant blue sky & pixel clouds!
  const windowXs = [24, 92, 160, 228, 296, 364];
  for (const wx of windowXs) {
    // Dark cedar window frame
    ctx.fillStyle = '#4a321e';
    ctx.fillRect(wx - 2, 50, 44, 42);
    // Crisp sunlit sky inside window (matching pixel art sky palette!)
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(wx, 52, 40, 15);
    ctx.fillStyle = '#7dd3fc';
    ctx.fillRect(wx, 67, 40, 13);
    ctx.fillStyle = '#bae6fd';
    ctx.fillRect(wx, 80, 40, 10);
    // Tiny sunlit pixel cloud & distant tree silhouette outside window
    drawPixelCloud(ctx, wx + 8, 56, 0.75, '#fff7ed', '#fed7aa', '#fdba74');
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(wx + 2, 84, 10, 6);
    ctx.fillStyle = '#15803d';
    ctx.fillRect(wx + 26, 83, 12, 7);
    // Window mullions
    ctx.fillStyle = '#5c3f26';
    ctx.fillRect(wx + 19, 52, 2, 38);
    ctx.fillRect(wx, 70, 40, 2);
    // Diagonal sunlit rays streaming onto the gym wall!
    ctx.fillStyle = 'rgba(254, 249, 195, 0.14)';
    for (let s = 0; s < 20; s += 2) {
      ctx.fillRect(wx + s, 92 + s, 32, 2);
    }
  }

  // 4. Warm Oak Gym Wainscoting & Varsity Red/Blue Trim Stripe
  ctx.fillStyle = '#8b5a2b';
  ctx.fillRect(0, 96, W, 14);
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(0, 96, W, 3);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 99, W, 2);
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(0, 101, W, 3);

  // 5. Detailed Multi-Tier Wooden Bleachers & Lively Pixel Crowd (y = 110..158)
  const shirtPalette = [
    '#dc2626',
    '#2563eb',
    '#eab308',
    '#16a34a',
    '#f8fafc',
    '#ea580c',
    '#7c3aed',
    '#0d9488',
  ];
  const skinPalette = ['#f3c69f', '#dca173', '#b87648', '#7d4a26'];
  const hairPalette = ['#18181b', '#451a03', '#78350f', '#d4d4d8', '#a16207'];

  for (let row = 0; row < 3; row++) {
    const baseY = 111 + row * 15;
    // Wooden bleacher step plank
    ctx.fillStyle = row % 2 === 0 ? '#9a6837' : '#85572c';
    ctx.fillRect(0, baseY, W, 15);
    ctx.fillStyle = '#5c3a1a';
    ctx.fillRect(0, baseY + 13, W, 2);

    for (let i = 0; i < 40; i++) {
      const seed = row * 89 + i * 29;
      const fx = 6 + i * 10 + (row % 2) * 4;
      const fy = baseY + 1 + (seed % 2);
      const shirt = shirtPalette[seed % shirtPalette.length];
      const skin = skinPalette[(seed * 3) % skinPalette.length];
      const hair = hairPalette[(seed * 5) % hairPalette.length];

      // Crisp 1px dark outline pixel fan
      ctx.fillStyle = '#1c1917';
      ctx.fillRect(fx, fy + 4, 8, 9);
      ctx.fillRect(fx + 1, fy, 6, 5);
      // Shirt + bright collar highlight
      ctx.fillStyle = shirt;
      ctx.fillRect(fx + 1, fy + 5, 6, 7);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(fx + 3, fy + 5, 2, 1);
      // Head + hair + eyes
      ctx.fillStyle = skin;
      ctx.fillRect(fx + 2, fy + 1, 4, 4);
      ctx.fillStyle = hair;
      ctx.fillRect(fx + 2, fy + 1, 4, 2);
      ctx.fillStyle = '#09090b';
      ctx.fillRect(fx + 3, fy + 3, 1, 1);
      ctx.fillRect(fx + 5, fy + 3, 1, 1);
    }
  }

  // Metal bleacher front rail
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 157, W, 4);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 158, W, 1);

  // 6. Courtside Warm Apron + Team Benches + Center RIM RATTLE Press Table (y = 161..210)
  ctx.fillStyle = '#5c381c';
  ctx.fillRect(0, 161, W, 49);
  ctx.fillStyle = '#3f2411';
  ctx.fillRect(0, 161, W, 6);

  const drawBenchSide = (startX: number, isHome: boolean) => {
    for (let seat = 0; seat < 5; seat++) {
      const sx = startX + seat * 19;
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(sx + 1, 174, 14, 24);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(sx + 2, 175, 12, 9);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(sx + 3, 177, 10, 5);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(sx + 2, 194, 2, 12);
      ctx.fillRect(sx + 12, 194, 2, 12);

      if (seat === 4 || seat === 0 || seat === 1) {
        const isCoach = seat === 4;
        const px = sx + 3;
        const py = 163;
        const skin = skinPalette[(seat + (isHome ? 1 : 2)) % skinPalette.length];
        ctx.fillStyle = '#18181b';
        ctx.fillRect(px + 2, py, 7, 8);
        ctx.fillStyle = skin;
        ctx.fillRect(px + 3, py + 1, 5, 6);
        ctx.fillStyle = '#292524';
        ctx.fillRect(px + 3, py + 1, 5, 2);
        if (isCoach) {
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(px, py + 8, 11, 15);
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(px + 4, py + 8, 3, 6);
          ctx.fillStyle = '#dc2626';
          ctx.fillRect(px + 5, py + 9, 1, 4);
        } else {
          ctx.fillStyle = isHome ? '#b91c1c' : '#e2e8f0';
          ctx.fillRect(px, py + 8, 11, 15);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(px + 1, py + 8, 3, 8);
        }
        ctx.fillStyle = '#334155';
        ctx.fillRect(px + 1, py + 23, 9, 9);
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(px + 1, py + 32, 4, 4);
        ctx.fillRect(px + 6, py + 32, 4, 4);
      }
    }
  };
  drawBenchSide(12, true);
  drawBenchSide(W - 108, false);

  // Center Press Table & Announcers
  for (let a = 0; a < 7; a++) {
    const ax = 128 + a * 24;
    const skin = skinPalette[(a * 2 + 1) % skinPalette.length];
    ctx.fillStyle = '#18181b';
    ctx.fillRect(ax + 2, 162, 8, 9);
    ctx.fillStyle = skin;
    ctx.fillRect(ax + 3, 163, 6, 7);
    ctx.fillStyle = hairPalette[a % hairPalette.length];
    ctx.fillRect(ax + 3, 163, 6, 2);
    ctx.fillStyle = a % 2 === 0 ? '#1e3a8a' : '#334155';
    ctx.fillRect(ax, 171, 12, 11);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(ax + 4, 171, 4, 6);
  }

  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(116, 179, 188, 4);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(116, 182, 188, 2);
  ctx.fillStyle = '#1d3a8a';
  ctx.fillRect(116, 184, 188, 23);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2;
  ctx.strokeRect(116, 184, 188, 23);

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(136, 187, 148, 17);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1;
  ctx.strokeRect(136, 187, 148, 17);

  // Purple & Gold pixel crest on broadcast table (no text)
  ctx.fillStyle = '#4c1d95';
  ctx.fillRect(140, 190, 140, 11);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(144, 193, 46, 5);
  ctx.fillRect(230, 193, 46, 5);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(202, 191, 16, 9);
  ctx.fillStyle = '#a855f7';
  ctx.fillRect(205, 193, 10, 5);

  ctx.fillStyle = '#29180c';
  ctx.fillRect(0, 207, W, 3);

  return toNearestTexture(canvas);
}

/**
 * Generates lush, crisp 16-bit layered pixel-art panoramas (far sky/mountains + mid foliage/architecture)
 * directly inspired by classic 16-bit hand-painted pixel-art landscapes (image_e38cbd42.png)!
 */
export function createPixelArenaBackdrop(
  arenaId: Exclude<ArenaId, 'gym' | 'dungeon'>,
): { farTex: THREE.CanvasTexture; midTex: THREE.CanvasTexture; cloudTex: THREE.CanvasTexture } {
  const W = 420;
  const H = 210;

  // 1. Far Sky + Atmospheric Mountain/Horizon Layer
  const [farCanvas, fCtx] = makeCanvas(W, H);
  // 2. Midground Transparent Pixel Art Silhouette/Terrain/Foliage Layer (for parallax!)
  const [midCanvas, mCtx] = makeCanvas(W, H);
  // 3. Drifting Sunlit Pixel Clouds Layer (transparent!)
  const [cloudCanvas, cCtx] = makeCanvas(W, 96);

  if (arenaId === 'beach') {
    // Directly channels the vibrant turquoise sky, warm peach clouds, blue peaks, lush cliffs & palms!
    const skyBands = ['#249fde', '#2cb3eb', '#45c5f2', '#6dd5f7', '#9ce6fb', '#c7f2fd'];
    skyBands.forEach((hex, idx) => {
      fCtx.fillStyle = hex;
      fCtx.fillRect(0, idx * 24, W, 25);
    });
    // Distant misty blue volcanic peaks
    drawPixelRidge(
      fCtx,
      W,
      152,
      [
        [0, 118],
        [48, 62],
        [96, 112],
        [146, 52],
        [204, 122],
        [268, 78],
        [334, 48],
        [390, 98],
        [420, 88],
      ],
      '#3da6d9',
      '#5bc0eb',
    );
    // Shimmering turquoise tropical ocean bands
    fCtx.fillStyle = '#0284c7';
    fCtx.fillRect(0, 142, W, 68);
    fCtx.fillStyle = '#0ea5e9';
    for (let y = 148; y < 204; y += 8) {
      for (let x = (y % 16); x < W; x += 26) {
        fCtx.fillRect(x, y, 14, 2);
      }
    }
    fCtx.fillStyle = '#bae6fd';
    for (let x = 8; x < W; x += 34) {
      fCtx.fillRect(x, 152, 16, 2);
      fCtx.fillRect(x + 12, 174, 12, 2);
    }

    // Midground: Terraced sunlit sandstone cliffs + lush dark-outlined pixel foliage & palms!
    const drawCliff = (x: number, y: number, w: number, h: number) => {
      mCtx.fillStyle = '#2d1a14';
      mCtx.fillRect(x - 1, y - 1, w + 2, h + 2);
      mCtx.fillStyle = '#b45d3c';
      mCtx.fillRect(x, y + 6, w, h - 6);
      // Warm cliff highlight & crevice shadow vertical bands
      for (let cx = x + 3; cx < x + w - 3; cx += 9) {
        mCtx.fillStyle = '#d97b4a';
        mCtx.fillRect(cx, y + 6, 4, h - 8);
        mCtx.fillStyle = '#7c3422';
        mCtx.fillRect(cx + 5, y + 8, 2, h - 10);
      }
      // Lush emerald grass top lip
      mCtx.fillStyle = '#14532d';
      mCtx.fillRect(x, y, w, 7);
      mCtx.fillStyle = '#22c55e';
      mCtx.fillRect(x + 1, y + 1, w - 2, 4);
      mCtx.fillStyle = '#4ade80';
      mCtx.fillRect(x + 2, y + 1, w - 4, 2);
    };

    drawCliff(0, 134, 72, 76);
    drawCliff(322, 118, 98, 92);
    drawCliff(358, 96, 62, 114);

    // Rich dark-outlined trees on the coastal cliffs
    drawPixelTree(mCtx, 28, 136, 44, '#0f291e', '#14532d', '#16a34a', '#4ade80', '#5c331c');
    drawPixelTree(mCtx, 58, 144, 34, '#0f291e', '#14532d', '#22c55e', '#86efac', '#5c331c');
    drawPixelTree(mCtx, 346, 120, 48, '#0f291e', '#14532d', '#16a34a', '#4ade80', '#5c331c');
    drawPixelTree(mCtx, 392, 98, 52, '#0f291e', '#14532d', '#22c55e', '#86efac', '#5c331c');

    // Warm peach-highlighted cumulus pixel clouds
    drawPixelCloud(cCtx, 18, 14, 2.2, '#ffedd5', '#fdba74', '#ea8c55');
    drawPixelCloud(cCtx, 154, 28, 1.8, '#ffedd5', '#fdba74', '#ea8c55');
    drawPixelCloud(cCtx, 294, 12, 2.3, '#ffedd5', '#fdba74', '#ea8c55');
  } else if (arenaId === 'rooftop') {
    // Golden-Hour Sunset Skyline in crisp layered pixel art
    const skyBands = ['#1e1b4b', '#312e81', '#581c87', '#9d174d', '#ea580c', '#f59e0b', '#fde047'];
    skyBands.forEach((hex, idx) => {
      fCtx.fillStyle = hex;
      fCtx.fillRect(0, idx * 24, W, 25);
    });
    // Giant banded retro pixel sun
    const sx = 210;
    const sy = 108;
    for (let r = 36; r >= 2; r -= 2) {
      fCtx.fillStyle = r > 26 ? '#fb923c' : r > 14 ? '#facc15' : '#fef9c3';
      fCtx.fillRect(sx - r, sy - r, r * 2, r * 2);
    }
    // Distant purple-violet pixel skyline silhouette
    const farTowers = [
      [8, 92, 34],
      [44, 72, 28],
      [78, 102, 36],
      [120, 62, 32],
      [160, 88, 30],
      [252, 68, 38],
      [296, 86, 32],
      [336, 56, 36],
      [378, 84, 38],
    ];
    for (const [tx, ty, tw] of farTowers) {
      fCtx.fillStyle = '#2e1d4a';
      fCtx.fillRect(tx, ty, tw, H - ty);
      fCtx.fillStyle = '#4c2a6a';
      fCtx.fillRect(tx, ty, 3, H - ty);
    }

    // Midground: Detailed pixel-art brick rooftops, water towers, fire escapes & warm glowing windows!
    const midBuildings = [
      [0, 126, 78, '#251a30', '#3d294a'],
      [82, 138, 66, '#1f1829', '#342442'],
      [272, 134, 72, '#251a30', '#3d294a'],
      [346, 118, 74, '#1c1526', '#332440'],
    ] as const;
    for (const [bx, by, bw, base, hi] of midBuildings) {
      mCtx.fillStyle = '#090710';
      mCtx.fillRect(bx - 1, by - 1, bw + 2, H - by + 2);
      mCtx.fillStyle = base;
      mCtx.fillRect(bx, by, bw, H - by);
      mCtx.fillStyle = hi;
      mCtx.fillRect(bx, by, bw, 4);
      // Warm glowing sunset apartment windows
      for (let wy = by + 10; wy < H - 18; wy += 12) {
        for (let wx = bx + 6; wx < bx + bw - 10; wx += 11) {
          const lit = (wx * 7 + wy * 13) % 5 !== 0;
          mCtx.fillStyle = lit ? '#fde047' : '#140f1d';
          mCtx.fillRect(wx, wy, 6, 7);
          if (lit) {
            mCtx.fillStyle = '#fef9c3';
            mCtx.fillRect(wx, wy, 6, 2);
          }
        }
      }
    }
    // Iconic pixel rooftop water tower on left building
    mCtx.fillStyle = '#090710';
    mCtx.fillRect(24, 98, 22, 28);
    mCtx.fillStyle = '#7c2d12';
    mCtx.fillRect(25, 104, 20, 14);
    mCtx.fillStyle = '#9a3412';
    mCtx.fillRect(27, 104, 14, 14);
    mCtx.fillStyle = '#451a03';
    mCtx.fillRect(23, 100, 24, 4);
    mCtx.fillRect(28, 118, 3, 10);
    mCtx.fillRect(39, 118, 3, 10);

    // Warm sunlit clouds drifting across sunset sky
    drawPixelCloud(cCtx, 28, 22, 2.1, '#fef08a', '#fb923c', '#c2410c');
    drawPixelCloud(cCtx, 210, 14, 1.9, '#fef08a', '#fb923c', '#c2410c');
    drawPixelCloud(cCtx, 332, 30, 1.7, '#fde047', '#f97316', '#9a3412');
  } else if (arenaId === 'ice') {
    // Crisp 16-bit Alpine Winter Valley with snow-capped mountains & lush pixel evergreens!
    const skyBands = ['#1e3a5f', '#2c5282', '#3b73a8', '#5fa0d1', '#8ecae6', '#cdebfa'];
    skyBands.forEach((hex, idx) => {
      fCtx.fillStyle = hex;
      fCtx.fillRect(0, idx * 28, W, 29);
    });
    // Shimmering pixel aurora ribbons high in the alpine sky
    fCtx.fillStyle = 'rgba(52, 211, 153, 0.35)';
    for (let x = 30; x < 380; x += 6) {
      const y = 24 + Math.round(Math.sin(x * 0.03) * 10);
      fCtx.fillRect(x, y, 6, 14);
    }
    // Towering blue-shaded alpine snow peaks
    drawPixelRidge(
      fCtx,
      W,
      172,
      [
        [0, 116],
        [62, 46],
        [118, 104],
        [188, 36],
        [248, 96],
        [314, 42],
        [376, 98],
        [420, 74],
      ],
      '#4f7ea8',
      '#e0f2fe',
    );
    // Closer snowy pine hills
    drawPixelRidge(
      fCtx,
      W,
      210,
      [
        [0, 146],
        [80, 128],
        [165, 144],
        [250, 124],
        [340, 142],
        [420, 126],
      ],
      '#b8dcf0',
      '#f8fafc',
    );

    // Midground: Dark-outlined snow-dusted pixel evergreens flanking the pond!
    const drawSnowPine = (cx: number, by: number, h: number) => {
      const tiers = 4;
      mCtx.fillStyle = '#0c2329';
      mCtx.fillRect(cx - 3, by - 10, 6, 10);
      mCtx.fillStyle = '#5c3a21';
      mCtx.fillRect(cx - 2, by - 10, 4, 10);
      for (let t = 0; t < tiers; t++) {
        const w = Math.round((tiers - t) * (h * 0.22));
        const ty = by - 12 - t * Math.round(h * 0.2);
        const th = Math.round(h * 0.24);
        mCtx.fillStyle = '#0a1f24';
        mCtx.fillRect(cx - w - 1, ty - th - 1, w * 2 + 2, th + 2);
        mCtx.fillStyle = '#115e59';
        mCtx.fillRect(cx - w, ty - th, w * 2, th);
        mCtx.fillStyle = '#14b8a6';
        mCtx.fillRect(cx - w + 1, ty - th, w, Math.max(2, th - 3));
        // Thick crisp snow cap!
        mCtx.fillStyle = '#f8fafc';
        mCtx.fillRect(cx - w + 1, ty - th, w * 2 - 2, Math.max(2, Math.round(th * 0.36)));
      }
    };
    drawSnowPine(26, 188, 66);
    drawSnowPine(62, 194, 54);
    drawSnowPine(98, 198, 44);
    drawSnowPine(324, 196, 48);
    drawSnowPine(358, 192, 58);
    drawSnowPine(394, 188, 68);

    drawPixelCloud(cCtx, 36, 18, 2.0, '#ffffff', '#e0f2fe', '#bae6fd');
    drawPixelCloud(cCtx, 238, 24, 1.9, '#ffffff', '#e0f2fe', '#bae6fd');
  } else {
    // Lunar Dome: Deep 16-bit Cosmic Nebula + Pixel Crater Ridge + Geodesic Glass Arches!
    const skyBands = ['#070b1a', '#0f172a', '#1e1b4b', '#312e81', '#1e293b', '#0f172a'];
    skyBands.forEach((hex, idx) => {
      fCtx.fillStyle = hex;
      fCtx.fillRect(0, idx * 35, W, 36);
    });
    // Dithered cosmic nebula band & twinkling pixel stars
    fCtx.fillStyle = 'rgba(56, 189, 248, 0.22)';
    for (let x = 0; x < W; x += 4) {
      const ny = 64 + Math.round(Math.sin(x * 0.02) * 18);
      fCtx.fillRect(x, ny, 4, 16);
    }
    for (let i = 0; i < 95; i++) {
      const sx = (i * 53) % W;
      const sy = (i * 29) % 132;
      fCtx.fillStyle = i % 3 === 0 ? '#bae6fd' : i % 5 === 0 ? '#fde047' : '#ffffff';
      fCtx.fillRect(sx, sy, i % 7 === 0 ? 2 : 1, i % 7 === 0 ? 2 : 1);
    }
    // Giant Pixel Earthrise
    const ex = 312;
    const ey = 66;
    for (let dy = -26; dy <= 26; dy += 2) {
      for (let dx = -26; dx <= 26; dx += 2) {
        if (dx * dx + dy * dy <= 26 * 26) {
          const isLand = Math.sin(dx * 0.25 + dy * 0.15) > 0.35;
          fCtx.fillStyle = isLand ? '#22c55e' : '#2563eb';
          fCtx.fillRect(ex + dx, ey + dy, 2, 2);
        }
      }
    }
    // Lunar pixel crater mountains
    drawPixelRidge(
      fCtx,
      W,
      210,
      [
        [0, 152],
        [72, 128],
        [142, 148],
        [216, 134],
        [286, 148],
        [362, 124],
        [420, 142],
      ],
      '#334155',
      '#64748b',
    );
    // Midground geodesic dome glass support ribs
    mCtx.fillStyle = 'rgba(56, 189, 248, 0.28)';
    for (let x = 24; x < W; x += 68) {
      mCtx.fillRect(x, 0, 3, H);
    }
    mCtx.fillRect(0, 56, W, 2);
    mCtx.fillRect(0, 118, W, 2);
    // Crisp lunar space clouds / nebula wisps
    drawPixelCloud(cCtx, 64, 24, 1.8, '#e0f2fe', '#38bdf8', '#1d4ed8');
  }

  return {
    farTex: toNearestTexture(farCanvas),
    midTex: toNearestTexture(midCanvas),
    cloudTex: toNearestTexture(cloudCanvas),
  };
}

/**
 * Creates luminous spiky anime/arcade impact burst sprites matching reference image_60077075.png:
 * - 'orange' for BLOCK impacts (blinding white-yellow core + jagged golden-orange spikes + ember halo)
 * - 'blue' for STEAL impacts (blinding white-cyan core + elongated electric blue spikes + violet plasma flecks)
 */
export function createImpactBurstTexture(variant: 'orange' | 'blue'): THREE.CanvasTexture {
  const S = 128;
  const [canvas, ctx] = makeCanvas(S, S);
  const cx = S / 2;
  const cy = S / 2;

  const isOrange = variant === 'orange';

  // 1. Soft vibrant radial glow aura
  const halo = ctx.createRadialGradient(cx, cy, 4, cx, cy, 58);
  if (isOrange) {
    halo.addColorStop(0, 'rgba(255, 255, 255, 1)');
    halo.addColorStop(0.28, 'rgba(253, 224, 71, 0.92)');
    halo.addColorStop(0.55, 'rgba(249, 115, 22, 0.65)');
    halo.addColorStop(0.85, 'rgba(234, 88, 12, 0.18)');
    halo.addColorStop(1, 'rgba(234, 88, 12, 0)');
  } else {
    halo.addColorStop(0, 'rgba(255, 255, 255, 1)');
    halo.addColorStop(0.26, 'rgba(186, 230, 253, 0.95)');
    halo.addColorStop(0.52, 'rgba(56, 189, 248, 0.68)');
    halo.addColorStop(0.82, 'rgba(59, 130, 246, 0.22)');
    halo.addColorStop(1, 'rgba(37, 99, 235, 0)');
  }
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, S, S);

  // 2. Asymmetric razor-sharp spiky starburst rays (matching the dramatic irregular spikes in image_60077075.png!)
  const spikeAngles = isOrange
    ? [-0.15, 0.35, 0.92, 1.85, 2.55, 3.25, 4.15, 5.25]
    : [-0.45, 0.25, 1.15, 2.05, 2.72, 3.65, 4.78];
  const spikeLens = isOrange
    ? [60, 44, 58, 56, 48, 54, 42, 52]
    : [58, 38, 62, 56, 44, 58, 54];

  const drawSpikes = (scaleLen: number, baseW: number, fill: string) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    for (let i = 0; i < spikeAngles.length; i++) {
      const a = spikeAngles[i];
      const len = spikeLens[i] * scaleLen;
      const tipX = cx + Math.cos(a) * len;
      const tipY = cy + Math.sin(a) * len;
      const perpX = -Math.sin(a) * baseW;
      const perpY = Math.cos(a) * baseW;
      ctx.moveTo(cx + perpX, cy + perpY);
      ctx.lineTo(tipX, tipY);
      ctx.lineTo(cx - perpX, cy - perpY);
    }
    ctx.closePath();
    ctx.fill();
  };

  drawSpikes(1.0, 12, isOrange ? '#f97316' : '#0284c7');
  drawSpikes(0.88, 9, isOrange ? '#fde047' : '#38bdf8');
  drawSpikes(0.68, 6.5, '#ffffff');

  // 3. Blinding hot white core + crackling thin arc lines
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx, cy, 17, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = isOrange ? 'rgba(254, 240, 138, 0.9)' : 'rgba(192, 132, 252, 0.9)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 28, 0.3, 1.4);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 31, 3.4, 4.5);
  ctx.stroke();

  // 4. Accent flying teardrop plasma sparks (purple/cyan flecks matching image_60077075.png!)
  const sparkHex = isOrange ? '#a855f7' : '#c084fc';
  ctx.fillStyle = sparkHex;
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + 0.4;
    const r = 34 + (i % 3) * 10;
    ctx.save();
    ctx.translate(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    ctx.rotate(a);
    ctx.fillRect(-5, -1.5, 10, 3);
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
