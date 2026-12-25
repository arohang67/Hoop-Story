import * as THREE from 'three';
import type { ArenaId, BallCosmeticId } from './types';

function createPixelCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [canvas, ctx];
}

function toPixelTexture(canvas: HTMLCanvasElement, isColor = true): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

/**
 * 16-Bit Genesis / SNES style court hardwood & arena floors.
 * Gym matches the reference NBA Playoffs golden-amber planks with crisp black lines & center crest!
 */
export function createCourtTexture(
  arenaId: ArenaId,
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const W = 320;
  const H = 160;
  const [canvas, ctx] = createPixelCanvas(W, H);
  const [bumpCanvas, bCtx] = createPixelCanvas(W, H);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, W, H);

  if (arenaId === 'gym') {
    // Glossy maple hardwood planks with vibrant purple apron, gold painted keys, and purple 5-point star (NO TEXT)
    const plankColors = ['#d89e52', '#cf9246', '#e0a95f', '#c7893d'];
    const rowH = 5;
    for (let y = 0; y < H; y += rowH) {
      let x = -((y * 13) % 36);
      const rowIdx = Math.floor(y / rowH);
      while (x < W) {
        const pw = 24 + ((rowIdx * 17 + x) % 28);
        const col = plankColors[(rowIdx + Math.floor(x / 18)) % plankColors.length];
        ctx.fillStyle = col;
        ctx.fillRect(x, y, pw, rowH);
        // Subtle glossy light grain highlight
        ctx.fillStyle = 'rgba(255,244,214,0.14)';
        ctx.fillRect(x + 2, y + 1, Math.max(2, pw - 4), 1);
        // Subtle wood seam
        ctx.fillStyle = '#9c6626';
        ctx.fillRect(x, y + rowH - 1, pw, 1);
        ctx.fillRect(x + pw - 1, y, 1, rowH);

        bCtx.fillStyle = '#5c5c5c';
        bCtx.fillRect(x, y + rowH - 1, pw, 1);
        x += pw;
      }
    }
    drawReferenceCourtLines(ctx, W, H, '#ffffff', '#4c1d95', '#facc15', '#581c87', '#7c3aed');
  } else if (arenaId === 'rooftop') {
    // Gritty streetball blacktop with dithered speckles
    ctx.fillStyle = '#2d333f';
    ctx.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 2) {
      for (let x = 0; x < W; x += 2) {
        const h = (x * 37 + y * 53) % 11;
        if (h === 0) {
          ctx.fillStyle = '#3b4352';
          ctx.fillRect(x, y, 2, 2);
        } else if (h === 1) {
          ctx.fillStyle = '#212630';
          ctx.fillRect(x, y, 2, 2);
        }
      }
    }
    drawReferenceCourtLines(ctx, W, H, '#f5f5f4', '#1e293b', '#ea580c', '#181c24', '#f97316');
  } else if (arenaId === 'ice') {
    // Frozen pond pixel ice
    ctx.fillStyle = '#9ad4f5';
    ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 60; i++) {
      const ix = (i * 43) % W;
      const iy = (i * 29) % H;
      ctx.fillStyle = i % 2 === 0 ? '#cceeff' : '#7cbce6';
      ctx.fillRect(ix, iy, 16 + (i % 18), 2);
    }
    drawReferenceCourtLines(ctx, W, H, '#ffffff', '#1e3a8a', '#38bdf8', '#1e40af', '#0284c7');
  } else if (arenaId === 'beach') {
    // Weathered boardwalk planks
    const cols = ['#d29f5b', '#c48f4d', '#dcac6a', '#b88240'];
    for (let x = 0; x < W; x += 8) {
      ctx.fillStyle = cols[(x / 8) % cols.length];
      ctx.fillRect(x, 0, 7, H);
      ctx.fillStyle = '#754d22';
      ctx.fillRect(x + 7, 0, 1, H);
    }
    drawReferenceCourtLines(ctx, W, H, '#ffffff', '#0f766e', '#f59e0b', '#0d9488', '#e11d48');
  } else if (arenaId === 'dungeon') {
    // Carved obsidian dungeon coliseum stone blocks with glowing ember runes (NO TEXT)
    const stoneCols = ['#272434', '#2f2b3f', '#211e2d', '#342f46'];
    for (let y = 0; y < H; y += 10) {
      const off = ((y / 10) % 2) * 12;
      for (let x = -12; x < W; x += 24) {
        const idx = Math.abs(Math.floor((x + y * 3) / 10)) % stoneCols.length;
        ctx.fillStyle = stoneCols[idx];
        ctx.fillRect(x + off, y, 23, 9);
        ctx.fillStyle = '#13111c';
        ctx.fillRect(x + off, y + 9, 24, 1);
        ctx.fillRect(x + off + 23, y, 1, 10);
        bCtx.fillStyle = '#484848';
        bCtx.fillRect(x + off, y + 9, 24, 1);
      }
    }
    drawReferenceCourtLines(ctx, W, H, '#fde047', '#3b0764', '#ea580c', '#1c102b', '#f97316');
  } else {
    // Lunar basalt grid
    ctx.fillStyle = '#3f4756';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#323947';
    for (let x = 0; x < W; x += 16) ctx.fillRect(x, 0, 1, H);
    for (let y = 0; y < H; y += 16) ctx.fillRect(0, y, W, 1);
    drawReferenceCourtLines(ctx, W, H, '#38bdf8', '#1e293b', '#0ea5e9', '#1e2430', '#a855f7');
  }

  return {
    map: toPixelTexture(canvas, true),
    bumpMap: toPixelTexture(bumpCanvas, false),
  };
}

function drawStarPolygon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerRx: number,
  outerRy: number,
  innerRx: number,
  innerRy: number,
  points = 5,
): void {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / points;
    const rx = i % 2 === 0 ? outerRx : innerRx;
    const ry = i % 2 === 0 ? outerRy : innerRy;
    const px = cx + Math.cos(a) * rx;
    const py = cy + Math.sin(a) * ry;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawReferenceCourtLines(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  lineHex: string,
  centerFillHex: string,
  keyFillHex: string,
  apronHex: string,
  starFillHex: string,
): void {
  const apron = 10;
  const cy = Math.floor(H / 2);
  const cx = Math.floor(W / 2);

  // Rich colored outer apron border (NO TEXT anywhere!)
  ctx.fillStyle = apronHex;
  ctx.fillRect(0, 0, W, apron);
  ctx.fillRect(0, H - apron, W, apron);
  ctx.fillRect(0, 0, apron, H);
  ctx.fillRect(W - apron, 0, apron, H);

  // Subtle floor gloss sheen band across court center
  const sheenGrad = ctx.createLinearGradient(0, apron, 0, H - apron);
  sheenGrad.addColorStop(0, 'rgba(255,255,255,0.08)');
  sheenGrad.addColorStop(0.5, 'rgba(255,255,255,0.16)');
  sheenGrad.addColorStop(1, 'rgba(0,0,0,0.06)');
  ctx.fillStyle = sheenGrad;
  ctx.fillRect(apron, apron, W - apron * 2, H - apron * 2);

  // Left & Right Golden Painted Keys (matching Reference Image 1!)
  const keyW = 58;
  const keyH = 48;
  ctx.fillStyle = keyFillHex;
  ctx.fillRect(apron, cy - keyH / 2, keyW, keyH);
  ctx.fillRect(W - apron - keyW, cy - keyH / 2, keyW, keyH);

  // Crisp inner court boundary lines
  ctx.strokeStyle = lineHex;
  ctx.lineWidth = 2;
  ctx.strokeRect(apron, apron, W - apron * 2, H - apron * 2);

  // Center half-court line
  ctx.fillStyle = lineHex;
  ctx.fillRect(cx - 1, apron, 2, H - apron * 2);

  // Center court oval emblem with crisp white rim + 5-point star (ZERO text)
  ctx.fillStyle = lineHex;
  ctx.beginPath();
  ctx.ellipse(cx, cy, 35, 25, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = centerFillHex;
  ctx.beginPath();
  ctx.ellipse(cx, cy, 32, 22, 0, 0, Math.PI * 2);
  ctx.fill();

  // White star outline + vibrant purple/accent inner star
  drawStarPolygon(ctx, cx, cy, 24, 19, 10, 8, 5);
  ctx.fillStyle = lineHex;
  ctx.fill();
  drawStarPolygon(ctx, cx, cy, 19, 15, 8, 6.5, 5);
  ctx.fillStyle = starFillHex;
  ctx.fill();

  // Left & Right 3-point arcs
  ctx.strokeStyle = lineHex;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(apron + 14, cy, 62, -1.16, 1.16);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(W - apron - 14, cy, 62, Math.PI - 1.16, Math.PI + 1.16);
  ctx.stroke();

  // Key lane outlines + Free-Throw circles
  ctx.strokeRect(apron, cy - keyH / 2, keyW, keyH);
  ctx.strokeRect(W - apron - keyW, cy - keyH / 2, keyW, keyH);

  ctx.beginPath();
  ctx.arc(apron + keyW, cy, 19, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(W - apron - keyW, cy, 19, 0, Math.PI * 2);
  ctx.stroke();

  // Hash ticks along sidelines
  ctx.fillStyle = lineHex;
  for (const tx of [54, 104, W - 104, W - 54]) {
    ctx.fillRect(tx, apron, 2, 5);
    ctx.fillRect(tx, H - apron - 5, 2, 5);
  }
}

/**
 * Generates the iconic 16-bit Genesis Arena Backdrop matching the reference image:
 * - Upper packed pixel-art crowd in the stands
 * - Middle court-side Press / Scorer's Table (royal blue + crisp white banner + seated announcers)
 * - Left & Right Team Benches (folding chairs, suited coaches, reserve players with white towels)
 */
export function create16BitCrowdAndBenchTexture(): THREE.CanvasTexture {
  const W = 320;
  const H = 104;
  const [canvas, ctx] = createPixelCanvas(W, H);

  // Dark stadium arena backing
  ctx.fillStyle = '#0c0c12';
  ctx.fillRect(0, 0, W, H);

  // 1. UPPER STANDS CROWD (y = 0..48) — 3 dense staggered rows of 16-bit fans!
  const shirtPalette = [
    '#b91c1c',
    '#1d4ed8',
    '#d97706',
    '#cbd5e1',
    '#475569',
    '#991b1b',
    '#334155',
    '#eab308',
    '#0f766e',
  ];
  const skinPalette = ['#f3c69f', '#dca173', '#b87648', '#7d4a26'];
  const hairPalette = ['#111111', '#3b2415', '#6b4226', '#cbd5e1', '#92400e'];

  for (let row = 0; row < 3; row++) {
    const baseY = 4 + row * 14;
    // Row step shadow
    ctx.fillStyle = '#181822';
    ctx.fillRect(0, baseY + 11, W, 3);

    for (let i = 0; i < 36; i++) {
      const seed = row * 97 + i * 31;
      const fx = i * 9 + (row % 2) * 4;
      const fy = baseY + (seed % 2);
      const shirt = shirtPalette[seed % shirtPalette.length];
      const skin = skinPalette[(seed * 3) % skinPalette.length];
      const hair = hairPalette[(seed * 7) % hairPalette.length];

      // Black silhouette outline
      ctx.fillStyle = '#050508';
      ctx.fillRect(fx, fy + 4, 8, 9);
      ctx.fillRect(fx + 1, fy, 6, 5);
      // Shirt torso
      ctx.fillStyle = shirt;
      ctx.fillRect(fx + 1, fy + 5, 6, 7);
      // Head + face
      ctx.fillStyle = skin;
      ctx.fillRect(fx + 2, fy + 1, 4, 4);
      // Hair top
      ctx.fillStyle = hair;
      ctx.fillRect(fx + 2, fy + 1, 4, 2);
      // Tiny eye pixels
      ctx.fillStyle = '#09090b';
      ctx.fillRect(fx + 3, fy + 3, 1, 1);
      ctx.fillRect(fx + 5, fy + 3, 1, 1);
    }
  }

  // Horizontal metal arena barrier railing separating stands from courtside (y = 48..52)
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 48, W, 4);
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(0, 49, W, 1);

  // 2. COURTSIDE BENCH & SCORER'S TABLE FLOOR (y = 52..104)
  ctx.fillStyle = '#382213';
  ctx.fillRect(0, 52, W, 52);
  ctx.fillStyle = '#1b1109';
  ctx.fillRect(0, 52, W, 8);

  // 3. LEFT & RIGHT TEAM BENCHES (folding chairs, seated coaches & reserves with towels!)
  const drawBenchSide = (startX: number, teamRed: boolean) => {
    for (let seat = 0; seat < 5; seat++) {
      const sx = startX + seat * 16;
      // Folding chair backrest & frame
      ctx.fillStyle = '#111827';
      ctx.fillRect(sx + 1, 66, 13, 24);
      ctx.fillStyle = '#9ca3af';
      ctx.fillRect(sx + 2, 67, 11, 10);
      ctx.fillStyle = '#6b7280';
      ctx.fillRect(sx + 3, 69, 9, 6);
      // Chair legs
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(sx + 2, 86, 2, 13);
      ctx.fillRect(sx + 11, 86, 2, 13);

      // Put coach on inner seat & reserve players on outer seats
      if (seat === 4 || seat === 0 || seat === 1) {
        const isCoach = seat === 4;
        const px = sx + 2;
        const py = 54;
        const skin = skinPalette[(seat + (teamRed ? 1 : 2)) % skinPalette.length];

        // Head
        ctx.fillStyle = '#09090b';
        ctx.fillRect(px + 2, py, 7, 8);
        ctx.fillStyle = skin;
        ctx.fillRect(px + 3, py + 1, 5, 6);
        ctx.fillStyle = '#1f1712';
        ctx.fillRect(px + 3, py + 1, 5, 2);

        // Torso (Coach wears dark suit + white shirt & tie; reserve wears team warmups + towel!)
        if (isCoach) {
          ctx.fillStyle = '#111827';
          ctx.fillRect(px, py + 8, 11, 16);
          ctx.fillStyle = '#e5e7eb';
          ctx.fillRect(px + 4, py + 8, 3, 7);
          ctx.fillStyle = '#dc2626';
          ctx.fillRect(px + 5, py + 9, 1, 5);
        } else {
          ctx.fillStyle = teamRed ? '#b91c1c' : '#e2e8f0';
          ctx.fillRect(px, py + 8, 11, 16);
          // White towel draped over shoulder
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(px + 1, py + 8, 3, 9);
        }
        // Seated knees & shoes
        ctx.fillStyle = '#1f2937';
        ctx.fillRect(px + 1, py + 24, 9, 10);
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(px + 1, py + 34, 4, 4);
        ctx.fillRect(px + 6, py + 34, 4, 4);
      }
    }
  };

  drawBenchSide(4, true);
  drawBenchSide(W - 84, false);

  // 4. CENTER PRESS / SCORER'S TABLE (x = 88..232, matching the iconic EA Sports center table!)
  // Seated announcers behind table (y = 52..72)
  for (let a = 0; a < 7; a++) {
    const ax = 94 + a * 19;
    const skin = skinPalette[(a * 2 + 1) % skinPalette.length];
    const suit = a % 2 === 0 ? '#1e293b' : '#334155';
    ctx.fillStyle = '#09090b';
    ctx.fillRect(ax + 2, 52, 8, 9);
    ctx.fillStyle = skin;
    ctx.fillRect(ax + 3, 53, 6, 7);
    ctx.fillStyle = hairPalette[a % hairPalette.length];
    ctx.fillRect(ax + 3, 53, 6, 2);
    ctx.fillStyle = suit;
    ctx.fillRect(ax, 61, 12, 12);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(ax + 4, 61, 4, 6);
  }

  // Table top surface
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(88, 70, 144, 4);
  ctx.fillStyle = '#09090b';
  ctx.fillRect(88, 73, 144, 2);

  // Royal Blue table skirt (matches reference!)
  ctx.fillStyle = '#101d7a';
  ctx.fillRect(88, 75, 144, 26);
  ctx.strokeStyle = '#070b2b';
  ctx.lineWidth = 2;
  ctx.strokeRect(88, 75, 144, 26);

  // Crisp White center broadcast signage board
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(104, 78, 112, 18);
  ctx.strokeStyle = '#0b0b0b';
  ctx.lineWidth = 1;
  ctx.strokeRect(104, 78, 112, 18);

  // Left & Right tiny red/blue league emblem badges on the banner
  for (const bx of [109, 204]) {
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(bx, 81, 4, 12);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(bx + 4, 81, 4, 12);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(bx + 3, 83, 2, 8);
  }

  // Geometric pixel court stripes on press table (no text)
  ctx.fillStyle = '#4c1d95';
  ctx.fillRect(120, 81, 80, 12);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(124, 84, 26, 6);
  ctx.fillRect(170, 84, 26, 6);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(156, 83, 8, 8);

  // Bottom dark trim shadow meeting the hardwood
  ctx.fillStyle = '#09090b';
  ctx.fillRect(0, 101, W, 3);

  return toPixelTexture(canvas, true);
}

/**
 * Generates crisp 16-bit pixel-art Jersey textures for the CPU rival.
 */
export function createPixelJerseyTexture(
  jerseyId: 'cpu_white' | 'cpu_red',
): THREE.CanvasTexture {
  const [canvas, ctx] = createPixelCanvas(32, 32);

  const styles: Record<
    'cpu_white' | 'cpu_red',
    { bg: string; shade: string; trim: string; num: string; numCol: string; sash?: string }
  > = {
    cpu_white: { bg: '#f1f5f9', shade: '#cbd5e1', trim: '#dc2626', num: '22', numCol: '#111827', sash: '#dc2626' },
    cpu_red: { bg: '#1d4ed8', shade: '#1e3a8a', trim: '#ffffff', num: '11', numCol: '#ffffff' },
  };

  const s = styles[jerseyId] ?? styles.cpu_white;

  // Base jersey fill + 16-bit side pixel shading
  ctx.fillStyle = s.bg;
  ctx.fillRect(0, 0, 32, 32);
  ctx.fillStyle = s.shade;
  ctx.fillRect(0, 0, 4, 32);
  ctx.fillRect(28, 0, 4, 32);
  ctx.fillRect(0, 28, 32, 4);

  // Diagonal sash for Rip City / Blazers classic look!
  if (s.sash) {
    ctx.fillStyle = s.sash;
    for (let i = 0; i < 32; i++) {
      ctx.fillRect(i, Math.max(0, 22 - Math.floor(i * 0.5)), 4, 3);
    }
  }

  // Crisp 16-bit collar & armhole trim + 1px dark outline
  ctx.fillStyle = s.trim;
  ctx.fillRect(0, 0, 32, 3);
  ctx.fillRect(0, 0, 2, 32);
  ctx.fillRect(30, 0, 2, 32);

  ctx.fillStyle = '#09090b';
  ctx.fillRect(0, 0, 32, 1);
  ctx.fillRect(0, 31, 32, 1);

  // Crisp pixel number with black drop shadow
  ctx.font = 'bold 14px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#09090b';
  ctx.fillText(s.num, 17, 18);
  ctx.fillStyle = s.numCol;
  ctx.fillText(s.num, 16, 17);

  return toPixelTexture(canvas, true);
}

export function createStarSkinJerseyTexture(
  jerseyHex: string,
  trimHex: string,
  numHex: string,
  jerseyNumber: number,
): THREE.CanvasTexture {
  const [canvas, ctx] = createPixelCanvas(32, 32);
  ctx.fillStyle = jerseyHex;
  ctx.fillRect(0, 0, 32, 32);

  // Subtle side shading
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(0, 0, 4, 32);
  ctx.fillRect(28, 0, 4, 32);
  ctx.fillRect(0, 28, 32, 4);

  // Trim collar & side piping
  ctx.fillStyle = trimHex;
  ctx.fillRect(0, 0, 32, 3);
  ctx.fillRect(0, 0, 2, 32);
  ctx.fillRect(30, 0, 2, 32);
  ctx.fillRect(5, 3, 22, 2);

  // Dark 1px arcade border
  ctx.fillStyle = '#09090b';
  ctx.fillRect(0, 0, 32, 1);
  ctx.fillRect(0, 31, 32, 1);

  // Crisp pixel number
  const numStr = String(jerseyNumber);
  ctx.font = 'bold 14px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#09090b';
  ctx.fillText(numStr, 17, 19);
  ctx.fillStyle = numHex;
  ctx.fillText(numStr, 16, 18);

  return toPixelTexture(canvas, true);
}

/**
 * Generates crisp 16-bit pixel-art Basketball textures for all 5 shop skins + modifiers.
 */
export function createBasketballTextures(): {
  classic_90s: THREE.CanvasTexture;
  aba_tricolor: THREE.CanvasTexture;
  blacktop_gold: THREE.CanvasTexture;
  fireball: THREE.CanvasTexture;
  pixel_diamond: THREE.CanvasTexture;
  steel: THREE.CanvasTexture;
  beach: THREE.CanvasTexture;
  gold: THREE.CanvasTexture;
} {
  const makePixelBall = (
    base: string,
    shade: string,
    seam: string,
    panels?: string[],
  ) => {
    const [c, ctx] = createPixelCanvas(64, 32);
    if (panels) {
      const pw = Math.ceil(64 / panels.length);
      panels.forEach((p, idx) => {
        ctx.fillStyle = p;
        ctx.fillRect(idx * pw, 0, pw, 32);
      });
    } else {
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, 64, 32);
      // 16-bit dither texture pixels
      ctx.fillStyle = shade;
      for (let y = 0; y < 32; y += 2) {
        for (let x = (y % 4 === 0 ? 0 : 1); x < 64; x += 4) {
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }

    // Crisp 16-bit black/colored rib seams
    ctx.fillStyle = seam;
    ctx.fillRect(0, 15, 64, 2);
    ctx.fillRect(15, 0, 2, 32);
    ctx.fillRect(47, 0, 2, 32);

    ctx.strokeStyle = seam;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(32, 16, 11, 0, Math.PI * 2);
    ctx.stroke();

    return toPixelTexture(c, true);
  };

  return {
    classic_90s: makePixelBall('#e06119', '#b8460e', '#140c08'),
    aba_tricolor: makePixelBall('#ffffff', '#e2e8f0', '#0f172a', [
      '#dc2626',
      '#f8fafc',
      '#2563eb',
      '#f8fafc',
      '#dc2626',
      '#2563eb',
    ]),
    blacktop_gold: makePixelBall('#1c222e', '#11151d', '#facc15'),
    fireball: makePixelBall('#f97316', '#dc2626', '#fef08a'),
    pixel_diamond: makePixelBall('#22d3ee', '#0284c7', '#e0f2fe'),
    steel: makePixelBall('#737d8c', '#475569', '#1e293b'),
    beach: makePixelBall('#ffffff', '#ffffff', '#1e293b', [
      '#ef4444',
      '#ffffff',
      '#2563eb',
      '#ffffff',
      '#facc15',
      '#ffffff',
    ]),
    gold: makePixelBall('#eab308', '#a16207', '#1f1608'),
  };
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createPixelCanvas(32, 32);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
  ctx.beginPath();
  ctx.ellipse(16, 16, 13, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.beginPath();
  ctx.ellipse(16, 16, 15, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  return toPixelTexture(canvas, true);
}

export function createSkyGradientTexture(topHex: number, bottomHex: number): THREE.CanvasTexture {
  const [canvas, ctx] = createPixelCanvas(8, 64);
  const top = new THREE.Color(topHex);
  const bot = new THREE.Color(bottomHex);
  // Stepped 16-bit Genesis color banding sky!
  const bands = 8;
  const bandH = 64 / bands;
  const tmp = new THREE.Color();
  for (let i = 0; i < bands; i++) {
    tmp.copy(top).lerp(bot, i / (bands - 1));
    ctx.fillStyle = `#${tmp.getHexString()}`;
    ctx.fillRect(0, i * bandH, 8, bandH + 1);
  }
  return toPixelTexture(canvas, true);
}

export function resolveBallTextureKey(
  modifierStyle: 'classic' | 'steel' | 'beach' | 'gold',
  equippedBall: BallCosmeticId,
): keyof ReturnType<typeof createBasketballTextures> {
  if (modifierStyle !== 'classic') return modifierStyle;
  return equippedBall;
}

/**
 * Generates chunky pixel-art shaded face texture (Reference Image 3 style)
 * with strong faceted brow, fierce pixel eyes, cheekbone highlights & optional beard/goatee.
 */
export function createPixelFaceTexture(
  skinHex: number,
  hairHex: number,
  hasBeard: boolean,
  hasGoatee: boolean,
): THREE.CanvasTexture {
  const [canvas, ctx] = createPixelCanvas(16, 16);
  const base = new THREE.Color(skinHex);
  const hi = base.clone().offsetHSL(0, -0.04, 0.1);
  const sh = base.clone().offsetHSL(0, 0.05, -0.14);
  const deep = base.clone().offsetHSL(0, 0.06, -0.26);
  const hair = new THREE.Color(hairHex);

  const css = (c: THREE.Color) => `#${c.getHexString()}`;

  // Base faceted pixel shading
  ctx.fillStyle = css(base);
  ctx.fillRect(0, 0, 16, 16);

  // Cheek & forehead sunlit highlight pixels
  ctx.fillStyle = css(hi);
  ctx.fillRect(2, 1, 12, 3);
  ctx.fillRect(6, 5, 4, 4);
  ctx.fillRect(2, 8, 3, 2);
  ctx.fillRect(11, 8, 3, 2);

  // Faceted cheek / side jaw shading
  ctx.fillStyle = css(sh);
  ctx.fillRect(0, 4, 2, 12);
  ctx.fillRect(14, 4, 2, 12);
  ctx.fillRect(2, 12, 12, 4);

  // Under-brow shadow ridge
  ctx.fillStyle = css(deep);
  ctx.fillRect(2, 5, 12, 1);
  ctx.fillRect(7, 9, 2, 1);

  // Sharp pixel eyebrows
  ctx.fillStyle = css(hair);
  ctx.fillRect(2, 4, 5, 1);
  ctx.fillRect(9, 4, 5, 1);
  ctx.fillRect(5, 5, 2, 1);
  ctx.fillRect(9, 5, 2, 1);

  // Intense white-and-obsidian pixel eyes
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(3, 6, 3, 2);
  ctx.fillRect(10, 6, 3, 2);
  ctx.fillStyle = '#09090b';
  ctx.fillRect(4, 6, 2, 2);
  ctx.fillRect(10, 6, 2, 2);

  // Determined pixel mouth
  ctx.fillStyle = css(deep);
  ctx.fillRect(5, 11, 6, 1);

  // Optional chunky pixel beard or goatee
  if (hasBeard) {
    ctx.fillStyle = css(hair);
    ctx.fillRect(1, 10, 14, 6);
    ctx.fillStyle = css(base);
    ctx.fillRect(5, 11, 6, 1);
  } else if (hasGoatee) {
    ctx.fillStyle = css(hair);
    ctx.fillRect(5, 11, 6, 5);
    ctx.fillStyle = css(base);
    ctx.fillRect(6, 12, 4, 1);
  }

  return toPixelTexture(canvas, true);
}

