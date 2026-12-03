/**
 * Moteur de rendu ASCII de l'écran d'anniversaire du profil rose (DEV1-118).
 * Trois canvas : le bouquet, le texte et le ciel de feux d'artifice « love you ».
 * Tout est dessiné caractère par caractère, environ 30 images par seconde.
 */

type RGB = [number, number, number];

interface Cell {
  ch: string;
  col: RGB;
}

interface BirthdayCanvases {
  bouquet: HTMLCanvasElement;
  words: HTMLCanvasElement;
  sky: HTMLCanvasElement;
}

interface BirthdayFonts {
  /** Famille CSS de la police à chasse fixe (caractères). */
  mono: string;
  /** Famille CSS de la police des lettres (titre, « love you »). */
  display: string;
}

interface StartOptions {
  canvases: BirthdayCanvases;
  fonts: BirthdayFonts;
  name: string;
  reduceMotion: boolean;
}

export interface BirthdayAnimation {
  stop: () => void;
}

// ── Grille et outils ──────────────────────────────────────────────────────────
const COLS = 96;
const ROWS = 100;
const ASP = 1 / 0.6; // une cellule = 0.6em × 1em
const WORLD_H = ROWS * ASP;
const RAMP = ' .,:;-~=+*xcoOX#%@';
const GLITCH = '#%@*+=-:;01';
const GLITCH_COLOR: RGB = [212, 72, 122];
const FRAME_MS = 33;

function mulberry(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash(i: number, j: number): number {
  const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));

function smooth(a: number, b: number, v: number): number {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
}

function easeOutBack(t: number): number {
  const c = 1.6;
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
}

const rgb = (c: RGB, k = 1): string => `rgb(${(c[0] * k) | 0},${(c[1] * k) | 0},${(c[2] * k) | 0})`;
const rgba = (c: RGB, a: number, k = 1): string =>
  `rgba(${(c[0] * k) | 0},${(c[1] * k) | 0},${(c[2] * k) | 0},${a.toFixed(3)})`;

const denseChar = (v: number, c: number, r: number): string =>
  v > 0.75 ? '@#'[(c + r) % 2] : v > 0.5 ? '%X'[(c + r) % 2] : 'x*'[(c + r) % 2];

// ── Fleurs ────────────────────────────────────────────────────────────────────
type FlowerKind = 'rose' | 'peony' | 'ball';

interface Flower {
  cx: number;
  cy: number;
  r: number;
  color: RGB;
  kind: FlowerKind;
  petals: number;
  phase: number;
  spin: number;
  depth: number;
  start: number;
}

const PALETTE: { c: RGB; kind: FlowerKind }[] = [
  { c: [232, 48, 70], kind: 'rose' },
  { c: [240, 98, 150], kind: 'rose' },
  { c: [214, 52, 130], kind: 'peony' },
  { c: [246, 142, 52], kind: 'peony' },
  { c: [232, 168, 30], kind: 'peony' },
  { c: [150, 92, 222], kind: 'ball' },
  { c: [160, 104, 220], kind: 'ball' },
  { c: [168, 34, 92], kind: 'peony' },
  { c: [250, 120, 110], kind: 'rose' },
];
const DOME = { cx: 0, cy: 47, rx: 37, ry: 25 };

function makeFlowers(): Flower[] {
  const rnd = mulberry(20261202);
  const list: Flower[] = [];
  let guard = 0;
  while (list.length < 24 && guard++ < 6000) {
    const a = rnd() * Math.PI * 2;
    const k = Math.sqrt(rnd());
    const cx = DOME.cx + Math.cos(a) * DOME.rx * k * 0.95;
    const cy = DOME.cy + Math.sin(a) * DOME.ry * k * 0.95;
    const r = 10 + rnd() * 6 + (cy - DOME.cy) * 0.08;
    if (list.some(f => Math.hypot(f.cx - cx, f.cy - cy) < (f.r + r) * 0.62)) continue;
    const p = PALETTE[list.length % PALETTE.length];
    list.push({
      cx,
      cy,
      r,
      color: p.c,
      kind: p.kind,
      petals: 5 + Math.floor(rnd() * 4),
      phase: rnd() * 6.28,
      spin: rnd() < 0.5 ? -1 : 1,
      depth: cy * 0.7 + (1 - (cx / DOME.rx) ** 2) * 9,
      start: 0,
    });
  }
  list.sort((a, b) => a.depth - b.depth); // du fond vers l'avant
  list.forEach((f, idx) => {
    f.start = 1.25 + idx * 0.11; // éclosion du fond vers l'avant
  });
  return list.reverse(); // test de visibilité : l'avant d'abord
}

const FLOWERS = makeFlowers();

function shadeFlower(f: Flower, x: number, y: number, t: number, reduceMotion: boolean): { b: number; col: RGB } | null {
  const s = reduceMotion ? 1 : easeOutBack(clamp((t - f.start) / 0.75));
  if (s <= 0.01) return null;
  const dx = x - f.cx;
  const dy = y - f.cy;
  const th = Math.atan2(dy, dx);
  const rr = f.r * s * (1 + 0.08 * Math.sin(f.petals * th + f.phase));
  const d = Math.hypot(dx, dy) / rr;
  if (d > 1) return null;
  const nz = Math.sqrt(1 - d * d);
  const lam = clamp(-0.42 * (dx / rr) - 0.5 * (dy / rr) + 0.76 * nz);
  const rot = (1 - s) * 2.4 * f.spin + t * 0.06 * f.spin;
  let pat: number;
  if (f.kind === 'rose') pat = 0.5 + 0.5 * Math.cos(2 * th + d * 15 + rot * 3 + f.phase);
  else if (f.kind === 'peony') pat = (0.55 + 0.45 * Math.cos(f.petals * th + rot)) * (0.75 + 0.25 * Math.cos(d * 11));
  else pat = 0.5 + 0.5 * Math.sin(dx * 1.6 + f.phase) * Math.sin(dy * 1.05);
  let b = lam * (0.5 + 0.5 * pat);
  b *= 0.5 + 0.5 * smooth(1, 0.7, d);
  if (f.kind === 'rose' && d < 0.2) b *= 0.75;
  b = clamp(b * 1.3 + 0.14);
  const k = 0.4 + 0.65 * b;
  return { b, col: [f.color[0] * k, f.color[1] * k, f.color[2] * k] };
}

// ── Papier, ruban, tige ───────────────────────────────────────────────────────
const CONE_TOP = 71;
const CONE_TIP = 151;
const CONE_HW = 41;
const coneHW = (y: number): number => (CONE_HW * (CONE_TIP - y)) / (CONE_TIP - CONE_TOP);
const PAPER: RGB = [176, 128, 86];
const SAIL: [number, number][] = [[-40, 71], [-37, 44], [-20, 25], [14, 14], [46, 20], [45, 71]];

function inPoly(x: number, y: number, poly: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function paperCell(x: number, y: number, shade: number): Cell {
  const p = x + y * 0.62;
  const q = x - y * 0.62;
  const la = ((p % 3.2) + 3.2) % 3.2 < 1;
  const lb = ((q % 3.2) + 3.2) % 3.2 < 1;
  const ch = la && lb ? 'x' : la ? '/' : lb ? '\\' : hash(Math.round(x), Math.round(y)) > 0.55 ? ':' : '.';
  const k = Math.min(1.1, (0.55 + shade * 0.6) * (la || lb ? 1 : 0.78));
  return { ch, col: [PAPER[0] * k, PAPER[1] * k, PAPER[2] * k] };
}

function sceneCell(x: number, y: number, t: number, i: number, j: number, reduceMotion: boolean): Cell | null {
  // ruban
  if (y >= 135 && y <= 142 && Math.abs(x) < coneHW(y) + 1.6) {
    const u = x / (coneHW(y) + 1.6);
    const k = 0.55 + (0.45 * (1 - u)) / 2 + 0.15 * Math.cos((y - 135) * 0.9);
    return { ch: j % 2 ? '=' : '#', col: [236 * k, 52 * k, 98 * k] };
  }
  // bouts de ruban qui pendent
  for (const side of [-1, 1]) {
    const tx = side * (1.5 + (y - 142) * 0.38);
    if (y > 142 && y < 156 && Math.abs(x - tx) < 1.1) {
      return { ch: side < 0 ? '/' : '\\', col: [210, 54, 100] };
    }
  }
  // tige
  if (y > CONE_TIP - 3 && y < WORLD_H - 1) {
    const hw = 3.4 + (y - CONE_TIP) * 0.015;
    if (Math.abs(x) < hw) {
      const u = x / hw;
      const k = 0.45 + (0.55 * (1 - u)) / 2 + 0.12 * hash(i, 7);
      return { ch: ['|', '!', 'l', '|'][i % 4], col: [62 * k * 1.4, 168 * k * 1.25, 74 * k * 1.2] };
    }
  }
  // papier avant, par-dessus le bas des fleurs
  if (y >= CONE_TOP + 3 && y <= CONE_TIP && Math.abs(x) < coneHW(y)) {
    const u = x / coneHW(y);
    const shade = (0.4 + (0.6 * (1 - u)) / 2) * (0.6 + 0.4 * smooth(CONE_TOP, CONE_TOP + 18, y));
    if (y < CONE_TOP + 4.5) return { ch: '~', col: [PAPER[0] * 0.95, PAPER[1] * 0.95, PAPER[2] * 0.95] };
    return paperCell(x, y, shade);
  }
  // fleurs
  for (const f of FLOWERS) {
    const hit = shadeFlower(f, x, y, t, reduceMotion);
    if (hit) {
      const sparkle = reduceMotion ? 1 : 0.9 + 0.1 * Math.sin(t * 2.6 + hash(i, j) * 40);
      const b = clamp(hit.b * sparkle);
      const ch = RAMP[Math.max(3, Math.round(b * (RAMP.length - 1)))];
      return { ch, col: [hit.col[0] * sparkle, hit.col[1] * sparkle, hit.col[2] * sparkle] };
    }
  }
  // feuillage entre les fleurs
  const de = ((x - DOME.cx) / (DOME.rx + 3)) ** 2 + ((y - DOME.cy) / (DOME.ry + 3)) ** 2;
  if (de < 1 && t > 1.0 && hash(i, j) < clamp((t - 1.0) / 0.8)) {
    const n = 0.5 + 0.25 * Math.sin(x * 0.9 + y * 0.35) + 0.25 * Math.sin(x * 0.31 - y * 1.1);
    const k = (0.35 + 0.55 * n) * 1.3;
    return { ch: ",;:'v"[Math.floor(hash(j, i) * 5)], col: [46 * k, 120 * k, 58 * k] };
  }
  // haut du cornet et voile de papier à l'arrière
  if (y >= CONE_TOP && y <= CONE_TIP && Math.abs(x) < coneHW(y)) return paperCell(x, y, 0.5);
  if (inPoly(x, y, SAIL)) {
    return paperCell(x, y, 0.3 + 0.35 * smooth(-40, 46, x) + 0.15 * smooth(20, 70, y));
  }
  return null;
}

// ── Texte en ASCII ────────────────────────────────────────────────────────────
interface TextLine {
  text: string;
  rows: number;
  from: RGB;
  to: RGB;
  start: number;
  cov: Float32Array;
  rowOffset: number;
}

const W_COLS = 168;

/** Part de lettre dans chaque case d'une grille cols × rows. */
function coverage(text: string, cols: number, rows: number, font: string, family: string): Float32Array {
  const S = 4;
  const w = cols * S;
  const h = Math.round(rows * ASP * S);
  const off = document.createElement('canvas');
  off.width = w;
  off.height = h;
  const o = off.getContext('2d', { willReadFrequently: true });
  const cov = new Float32Array(cols * rows);
  if (!o) return cov;
  let size = h * 0.95;
  o.font = `${font} ${size}px ${family}`;
  const mw = o.measureText(text).width;
  if (mw > w * 0.96) size *= (w * 0.96) / mw;
  o.font = `${font} ${size}px ${family}`;
  o.textAlign = 'center';
  o.textBaseline = 'middle';
  o.fillStyle = '#fff';
  o.fillText(text, w / 2, h * 0.53);
  const data = o.getImageData(0, 0, w, h).data;
  const cellH = h / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      let sum = 0;
      let n = 0;
      for (let yy = Math.floor(r * cellH); yy < Math.floor((r + 1) * cellH); yy++) {
        for (let xx = c * S; xx < (c + 1) * S; xx++) {
          sum += data[(yy * w + xx) * 4 + 3];
          n++;
        }
      }
      cov[r * cols + c] = sum / (n * 255);
    }
  }
  return cov;
}

// ── Feux d'artifice ───────────────────────────────────────────────────────────
const FW_COLORS: RGB[] = [
  [222, 64, 124],
  [176, 40, 104],
  [232, 108, 70],
  [214, 150, 20],
  [146, 92, 210],
  [120, 30, 80],
  [240, 92, 140],
];
const LOVE_COLS = 52;
const LOVE_ROWS = 9;

interface Rocket {
  x: number;
  y: number;
  ty: number;
  vy: number;
  color: RGB;
  kind: 'heart' | 'words';
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  text: string;
  size: number;
  color: RGB;
  drag: number;
  g: number;
}

// ── Démarrage ─────────────────────────────────────────────────────────────────
export function startBirthdayAnimation({ canvases, fonts, name, reduceMotion }: StartOptions): BirthdayAnimation {
  const { bouquet, words, sky } = canvases;
  const bctx = bouquet.getContext('2d');
  const wctx = words.getContext('2d');
  const sctx = sky.getContext('2d');
  if (!bctx || !wctx || !sctx) return { stop: () => undefined };

  let stopped = false;
  let raf = 0;
  let dpr = 1;
  let cell = 6;
  let wordCell = 4;
  let skyW = 0;
  let skyH = 0;
  let t0 = performance.now();
  let lastFrame = 0;
  let lastT = 0;

  const lines: TextLine[] = [
    { text: 'Joyeux', rows: 22, from: [82, 20, 52], to: [140, 36, 84], start: 3.3, cov: new Float32Array(0), rowOffset: 0 },
    { text: 'anniversaire', rows: 22, from: [212, 64, 118], to: [226, 96, 74], start: 3.85, cov: new Float32Array(0), rowOffset: 22 },
    { text: name, rows: 18, from: [192, 68, 114], to: [160, 52, 130], start: 4.55, cov: new Float32Array(0), rowOffset: 44 },
  ];
  const wordRows = lines.reduce((n, l) => n + l.rows, 0);
  let loveCells: { c: number; r: number; v: number; ch: string }[] = [];

  let rockets: Rocket[] = [];
  let sparks: Spark[] = [];
  let nextLaunch = 2.4;
  let burstCount = 0;

  function rasterize(): void {
    for (const line of lines) line.cov = coverage(line.text, W_COLS, line.rows, '900', fonts.display);
    const cov = coverage('love you', LOVE_COLS, LOVE_ROWS, 'italic 900', fonts.display);
    loveCells = [];
    for (let r = 0; r < LOVE_ROWS; r++) {
      for (let c = 0; c < LOVE_COLS; c++) {
        const v = cov[r * LOVE_COLS + c];
        if (v > 0.3) loveCells.push({ c, r, v, ch: denseChar(v, c, r) });
      }
    }
  }

  function sizeCanvas(cv: HTMLCanvasElement, w: number, h: number): void {
    cv.style.width = `${w}px`;
    cv.style.height = `${h}px`;
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
  }

  function resize(): void {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const availW = Math.min(window.innerWidth - 32, 620);
    const availH = Math.max(240, window.innerHeight * 0.46);
    cell = Math.max(3, Math.min(availH / ROWS, availW / (COLS * 0.6)));
    sizeCanvas(bouquet, COLS * 0.6 * cell, ROWS * cell);
    wordCell = Math.max(2, Math.min(cell * 0.72, availW / (W_COLS * 0.6)));
    sizeCanvas(words, W_COLS * 0.6 * wordCell, wordRows * wordCell);
    const rect = sky.getBoundingClientRect();
    skyW = rect.width;
    skyH = rect.height;
    sky.width = Math.round(skyW * dpr);
    sky.height = Math.round(skyH * dpr);
  }

  function drawBouquet(t: number): void {
    if (!bctx) return;
    bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    bctx.clearRect(0, 0, bouquet.width, bouquet.height);
    bctx.font = `700 ${cell}px ${fonts.mono}`;
    bctx.textBaseline = 'top';
    const cw = cell * 0.6;
    // le bouquet se « calcule » depuis la tige : une ligne de caractères monte
    const front = WORLD_H + 4 - clamp(t / 1.5) * (WORLD_H + 10);
    const sway = t > 3 && !reduceMotion ? 0.022 * Math.sin((t - 3) * 0.85) : 0;
    const cs = Math.cos(sway);
    const sn = Math.sin(sway);
    for (let j = 0; j < ROWS; j++) {
      for (let i = 0; i < COLS; i++) {
        const wx = i + 0.5 - COLS / 2;
        const wy = (j + 0.5) * ASP;
        const x = cs * wx + sn * (wy - WORLD_H);
        const y = -sn * wx + cs * (wy - WORLD_H) + WORLD_H;
        if (y < front) continue;
        const hit = sceneCell(x, y, t, i, j, reduceMotion);
        if (!hit) continue;
        let { ch, col } = hit;
        if (y < front + 5) {
          ch = GLITCH[Math.floor(hash(i + Math.floor(t * 20), j) * GLITCH.length)];
          col = GLITCH_COLOR;
        }
        bctx.fillStyle = rgb(col);
        bctx.fillText(ch, i * cw, j * cell);
      }
    }
  }

  function drawWords(t: number): void {
    if (!wctx) return;
    wctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    wctx.clearRect(0, 0, words.width, words.height);
    wctx.font = `700 ${(wordCell * 1.18).toFixed(2)}px ${fonts.mono}`;
    wctx.textBaseline = 'top';
    const cw = wordCell * 0.6;
    for (const line of lines) {
      const progress = (t - line.start) / 1.0; // la ligne se calcule de gauche à droite
      if (progress <= 0) continue;
      const frontier = progress * (W_COLS + 6);
      for (let r = 0; r < line.rows; r++) {
        for (let c = 0; c < W_COLS; c++) {
          if (c > frontier) break;
          const v = line.cov[r * W_COLS + c];
          if (v < 0.3) continue;
          if (c > frontier - 4) {
            wctx.fillStyle = rgb(GLITCH_COLOR);
            wctx.fillText(GLITCH[Math.floor(hash(c + Math.floor(t * 20), r + line.rowOffset) * GLITCH.length)], c * cw, (r + line.rowOffset) * wordCell);
            continue;
          }
          const u = c / W_COLS;
          const shine = reduceMotion ? 1 : 0.82 + 0.18 * Math.max(0, Math.sin(c * 0.09 - (t - line.start) * 2.2));
          const k = Math.min(1.05, (0.7 + 0.3 * v) * (2 - shine) * (0.95 + 0.08 * (r / line.rows)));
          const col: RGB = [0, 1, 2].map(n => line.from[n] + (line.to[n] - line.from[n]) * u) as RGB;
          wctx.fillStyle = rgb(col, k);
          wctx.fillText(denseChar(v, c, r), c * cw, (r + line.rowOffset) * wordCell);
        }
      }
    }
  }

  function launch(): void {
    const side = burstCount % 2 ? 1 : -1;
    const narrow = skyW < 700;
    const x = narrow ? skyW * (0.12 + Math.random() * 0.76) : skyW / 2 + side * skyW * (0.24 + Math.random() * 0.2);
    const ty = skyH * (0.1 + Math.random() * (narrow ? 0.25 : 0.45));
    rockets.push({
      x,
      y: skyH + 10,
      ty,
      vy: -(skyH - ty) / 0.9,
      color: FW_COLORS[Math.floor(Math.random() * FW_COLORS.length)],
      kind: burstCount % 3 === 2 ? 'heart' : 'words',
    });
    burstCount++;
  }

  function explode(r: Rocket): void {
    const scale = Math.min(1, skyW / 900) * 0.6 + 0.4;
    if (r.kind === 'heart') {
      for (let n = 0; n < 46; n++) {
        const a = (n / 46) * Math.PI * 2;
        const hx = 16 * Math.sin(a) ** 3;
        const hy = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a));
        sparks.push({ x: r.x, y: r.y, vx: hx * 7.5 * scale, vy: hy * 7.5 * scale, age: 0, life: 2.2, text: '*+.'[n % 3], size: 14, color: r.color, drag: 1.6, g: 18 });
      }
      sparks.push({ x: r.x, y: r.y - 6, vx: 0, vy: -4, age: 0, life: 2.4, text: 'love you', size: 18 * scale + 4, color: [150, 30, 88], drag: 1, g: 6 });
      return;
    }
    const count = 9 + Math.floor(Math.random() * 4);
    const rot = Math.random() * Math.PI;
    for (let n = 0; n < count; n++) {
      const a = rot + (n / count) * Math.PI * 2;
      const sp = (110 + Math.random() * 60) * scale;
      sparks.push({
        x: r.x, y: r.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, age: 0, life: 2.3 + Math.random() * 0.6,
        text: 'love you', size: (12 + Math.random() * 5) * scale + 3, color: FW_COLORS[(n + burstCount) % FW_COLORS.length], drag: 1.4, g: 30,
      });
    }
    for (let n = 0; n < 26; n++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (40 + Math.random() * 150) * scale;
      sparks.push({ x: r.x, y: r.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, age: 0, life: 1 + Math.random() * 0.8, text: '.*+:'[n % 4], size: 12, color: r.color, drag: 2, g: 40 });
    }
  }

  function stepSky(t: number, dt: number): void {
    if (t >= nextLaunch) {
      launch();
      nextLaunch = t + 0.35 + Math.random() * 0.45;
    }
    rockets = rockets.filter(r => {
      r.y += r.vy * dt;
      if (r.y <= r.ty) {
        explode(r);
        return false;
      }
      return true;
    });
    for (const p of sparks) {
      p.age += dt;
      const f = Math.exp(-p.drag * dt);
      p.vx *= f;
      p.vy = p.vy * f + p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    sparks = sparks.filter(p => p.age < p.life);
  }

  function drawLove(x: number, y: number, cellPx: number, color: RGB, alpha: number, t: number): void {
    if (!sctx) return;
    const cw = cellPx * 0.6;
    const x0 = x - (LOVE_COLS * cw) / 2;
    const y0 = y - (LOVE_ROWS * cellPx) / 2;
    sctx.font = `700 ${(cellPx * 1.18).toFixed(2)}px ${fonts.mono}`;
    for (const lc of loveCells) {
      const k = (0.6 + 0.4 * lc.v) * (0.8 + 0.2 * Math.sin(t * 14 + lc.c * 0.7 + x * 0.05));
      sctx.fillStyle = rgba(color, alpha, k);
      sctx.fillText(lc.ch, x0 + lc.c * cw, y0 + lc.r * cellPx);
    }
  }

  function drawSky(t: number): void {
    if (!sctx) return;
    sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    sctx.clearRect(0, 0, sky.width, sky.height);
    sctx.textAlign = 'center';
    sctx.textBaseline = 'middle';
    sctx.font = `700 12px ${fonts.mono}`;
    for (const r of rockets) {
      for (let k = 0; k < 6; k++) {
        sctx.fillStyle = rgba(r.color, 1 - k / 6);
        sctx.fillText(k === 0 ? '*' : k % 2 ? '|' : '.', r.x, r.y + k * 9);
      }
    }
    for (const p of sparks) {
      const life = p.age / p.life;
      const a = life < 0.1 ? life / 0.1 : Math.pow(1 - life, 1.4);
      if (p.text.length > 1) {
        sctx.textAlign = 'left';
        sctx.textBaseline = 'top';
        drawLove(p.x, p.y, p.size / 5.2, p.color, a, t);
        sctx.textAlign = 'center';
        sctx.textBaseline = 'middle';
        continue;
      }
      sctx.font = `700 ${p.size.toFixed(1)}px ${fonts.mono}`;
      sctx.fillStyle = rgba(p.color, a * (0.75 + 0.25 * Math.sin(t * 18 + p.x)));
      sctx.fillText(p.text, p.x, p.y);
    }
  }

  function frame(now: number): void {
    if (stopped) return;
    raf = requestAnimationFrame(frame);
    if (now - lastFrame < FRAME_MS) return;
    lastFrame = now;
    const t = (now - t0) / 1000;
    const dt = Math.min(0.1, t - lastT);
    lastT = t;
    drawBouquet(t);
    drawWords(t);
    stepSky(t, dt);
    drawSky(t);
  }

  function onResize(): void {
    resize();
    drawBouquet(lastT);
    drawWords(lastT);
    drawSky(lastT);
  }

  function begin(): void {
    if (stopped) return;
    rasterize();
    resize();
    t0 = performance.now();
    if (reduceMotion) {
      lastT = 99;
      drawBouquet(99);
      drawWords(99);
      return; // pas de feux d'artifice ni de mouvement
    }
    raf = requestAnimationFrame(frame);
  }

  window.addEventListener('resize', onResize);
  Promise.all([
    document.fonts.load(`700 12px ${fonts.mono}`),
    document.fonts.load(`900 64px ${fonts.display}`),
    document.fonts.load(`italic 900 64px ${fonts.display}`),
  ]).then(begin, begin);

  return {
    stop: () => {
      stopped = true;
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
    },
  };
}
