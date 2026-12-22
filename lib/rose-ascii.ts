/**
 * Rose 3D rendue en ASCII : écran de chargement du profil rose (DEV1-153).
 * Porté du prototype `prototypes/bouquet-ascii/rose.js` (mode « rose seule ») et adapté au fond clair :
 * sur fond blanc, une zone sombre est dessinée par un caractère dense, une zone claire par un caractère léger.
 *
 * La rose est une surface paramétrique (la « rose MATLAB ») : à chaque image on la recalcule
 * (ouverture, rotation), on la projette dans une grille de caractères avec un z-buffer, puis
 * les rebords des pétales deviennent / \ | _ - et l'intérieur est rempli selon la lumière.
 */

type RGB = readonly [number, number, number];
type Vec3 = readonly [number, number, number];

export interface RoseAnimation {
  stop: () => void;
}

/** Taille du cadre de la rose, en pixels CSS. */
export interface RoseBox {
  width: number;
  height: number;
}

interface StartOptions {
  canvas: HTMLCanvasElement;
  /** Taille du cadre, relue à chaque redimensionnement de la fenêtre. */
  measure: () => RoseBox;
  /** Famille CSS de la police à chasse fixe. */
  fontFamily: string;
  reduceMotion: boolean;
}

interface BloomState {
  /** Ouverture de la surface, de 0.12 (bouton) à 1.1 (épanouie). */
  b: number;
  scale: number;
  /** 0 = bouton pâle, 1 = rose colorée. */
  open: number;
  alive: boolean;
}

interface Frame {
  ch: string[];
  col: (RGB | null)[];
}

// ── Outils ──────────────────────────────────────────────────────────────────────
const TAU = Math.PI * 2;
const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
const mix = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
function smooth(a: number, b: number, v: number): number {
  const x = clamp((v - a) / (b - a));
  return x * x * (3 - 2 * x);
}
function normalize(v: Vec3): Vec3 {
  const n = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / n, v[1] / n, v[2] / n];
}

// ── Couleurs (fond clair) ────────────────────────────────────────────────────────
const DEEP: RGB = [80, 8, 40];
const CRIMSON: RGB = [164, 24, 76];
const PINK: RGB = [208, 66, 120];
const PALE: RGB = [226, 112, 154];
const SHINE: RGB = [238, 150, 182];
const BUD: RGB = [196, 156, 174]; // bouton encore fermé, peu coloré
const EDGE: RGB = [132, 20, 64]; // rebords des pétales, plus foncés que le remplissage
const STAMEN: RGB = [206, 150, 16];
const STAMEN_LIGHT: RGB = [232, 186, 56];
const LEAF_DEEP: RGB = [22, 92, 48];
const LEAF: RGB = [70, 156, 84];
const LEAF_EDGE: RGB = [18, 82, 42]; // contour des sépales, plus foncé pour bien ressortir sur le blanc

/** Rampe du plus dense (ombre) au plus léger (lumière) : sur fond blanc, la densité fait l'ombre. */
const RAMP = '@%#O&xo*+=~-;:,.';
/** Part de la rampe utilisée : les caractères les plus légers disparaîtraient sur le blanc. */
const RAMP_SPAN = 0.72;

// ── Surface ───────────────────────────────────────────────────────────────────────
const NX_MIN = 34; // le long d'un pétale (du cœur vers le bord)
const NT_MIN = 2600; // le long de la spirale des pétales
const T0 = 4 * Math.PI;
const T1 = 24 * Math.PI;

/** Positions de la rose (non tournée) pour une ouverture b ∈ [0, 1.1]. */
function sampleRose(b: number, out: Float32Array, nx: number, nt: number): void {
  const closed = clamp(1 - b); // bouton : les pointes des pétales se rejoignent
  for (let j = 0; j < nt; j++) {
    const t = T0 + ((T1 - T0) * j) / (nt - 1);
    const p = b * (Math.PI / 2) * Math.exp(-t / (8 * Math.PI));
    const m = (3.6 * t) % TAU;
    const u = 1 - Math.pow(1 - m / Math.PI, 4) / 2 + Math.sin(15 * t) / 150;
    const sp = Math.sin(p);
    const cp = Math.cos(p);
    const ct = Math.cos(t);
    const st = Math.sin(t);
    const outer = smooth(0.35, 1, (T1 - t) / (T1 - T0)); // 1 pour les pétales extérieurs
    const wave = Math.sin(m * 5 + t * 0.4);
    for (let i = 0; i < nx; i++) {
      const x = i / (nx - 1);
      const y = 2 * (x * x - x) * (x * x - x) * sp;
      let r = u * (x * sp + y * cp) * (1 - closed * 0.85 * x * x * x);
      let h = u * (x * cp - y * sp);
      const tip = x * x * x * x;
      const curl = b * outer * tip; // la pointe se recourbe vers l'extérieur
      r += curl * 0.17;
      h -= curl * 0.11;
      h += x * x * x * 0.022 * wave * b; // bord de pétale ondulé
      const k = (j * nx + i) * 3;
      out[k] = r * ct;
      out[k + 1] = r * st;
      out[k + 2] = h;
    }
  }
}

/** Ouverture finale : à petite taille, une rose à demi ouverte se reconnaît mieux qu'une fleur à plat. */
const OPEN_MAX = 0.75;

/**
 * Chronologie courte d'un écran de chargement : la rose pousse, éclot en ~2,4 s
 * puis reste ouverte (le composant gère la sortie).
 */
function bloomAt(t: number): BloomState {
  const open = smooth(0.15, 2.4, t);
  const grow = smooth(0, 0.8, t);
  return { b: 0.12 + (OPEN_MAX - 0.12) * open, scale: (0.35 + 0.65 * smooth(0, 2.2, t)) * grow, open, alive: grow > 0.01 };
}
const FULL: BloomState = { b: OPEN_MAX, scale: 1, open: 1, alive: true };

// ── Scène ─────────────────────────────────────────────────────────────────────────
function createScene(cols: number, rows: number): (t: number, reduce: boolean) => Frame {
  const N = cols * rows;
  const depth = new Float32Array(N);
  const lum = new Float32Array(N);
  const kind = new Uint8Array(N); // 0 vide, 1 pétale, 2 cœur, 3 sépale
  const tint = new Float32Array(N);
  const owner = new Int8Array(N);
  const spec = new Float32Array(N);
  const ch: string[] = new Array<string>(N).fill(' ');
  const col: (RGB | null)[] = new Array<RGB | null>(N).fill(null);
  const ASPECT = 0.6 * 1.12; // case 0.6em × 1em, légèrement étirée en hauteur
  const RY = 1 / 0.6; // une ligne vaut 1,67 colonne : les distances restent isotropes à l'écran

  // Vue légèrement plongeante
  const ELEV = 0.62;
  const dY = Math.cos(ELEV);
  const dZ = -Math.sin(ELEV);
  const uY = Math.sin(ELEV);
  const uZ = Math.cos(ELEV);
  const L = normalize([-0.35, -0.8, 0.55]);
  const V: Vec3 = [0, -dY, -dZ]; // vers l'observateur
  const H = normalize([L[0] + V[0], L[1] + V[1], L[2] + V[2]]);

  // la fleur ouverte occupe ~2,1 unités en largeur et ~0,8 en hauteur : elle remplit le cadre
  const unit = Math.min(cols / 2.2, rows / 0.92);
  const nx = Math.round(clamp(unit * 0.7, NX_MIN, 64));
  const nt = Math.round(clamp(unit * 70, NT_MIN, 6400));
  const pts = new Float32Array(nx * nt * 3);
  const EDGE_GAP = 0.11; // écart de profondeur qui dessine le rebord d'un pétale
  const R = { x: cols / 2, y: rows * 0.5 + unit * 0.1, s: unit };

  function drawRose(t: number, st: BloomState): void {
    sampleRose(st.b, pts, nx, nt);
    const a = 0.35 * t;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const S = R.s * st.scale;
    const zc = 0.45; // le milieu vertical de la rose
    const foot = S > 34 ? 2 : 1; // grande rose : chaque point couvre 2 cases
    for (let k = 0; k < pts.length; k += 3) {
      const x = pts[k];
      const y = pts[k + 1];
      pts[k] = x * ca - y * sa;
      pts[k + 1] = x * sa + y * ca;
      pts[k + 2] -= zc;
    }
    for (let j = 1; j < nt - 1; j++) {
      const tj = T0 + ((T1 - T0) * j) / (nt - 1);
      // nervures : fines lignes sombres réparties sur la largeur de chaque pétale
      const mf = (((3.6 * tj) % TAU) / TAU) * 7;
      const vein = Math.abs((mf % 1) - 0.5) > 0.43;
      const inner = j / nt;
      for (let i = 0; i < nx; i++) {
        const k = (j * nx + i) * 3;
        const px = pts[k];
        const py = pts[k + 1];
        const pz = pts[k + 2];
        const fx = R.x + px * S;
        const up = py * uY + pz * uZ;
        const cy = Math.round(R.y - up * S * ASPECT);
        const d = py * dY + pz * dZ;
        const cx = foot === 2 ? Math.floor(fx) : Math.round(fx);
        if (cy < 0 || cy >= rows || cx < 0 || cx + foot > cols) continue;
        const c = cy * cols + cx;
        if (kind[c] && depth[c] <= d && (foot === 1 || (kind[c + 1] && depth[c + 1] <= d))) continue;
        // normale : produit vectoriel des dérivées le long des deux paramètres
        const ka = (j * nx + (i > 0 ? i - 1 : i)) * 3;
        const kb = (j * nx + (i < nx - 1 ? i + 1 : i)) * 3;
        const kc = ((j - 1) * nx + i) * 3;
        const kd = ((j + 1) * nx + i) * 3;
        const ax = pts[kb] - pts[ka];
        const ay = pts[kb + 1] - pts[ka + 1];
        const az = pts[kb + 2] - pts[ka + 2];
        const bx = pts[kd] - pts[kc];
        const by = pts[kd + 1] - pts[kc + 1];
        const bz = pts[kd + 2] - pts[kc + 2];
        let nX = ay * bz - az * by;
        let nY = az * bx - ax * bz;
        let nZ = ax * by - ay * bx;
        const nl = Math.hypot(nX, nY, nZ) || 1;
        nX /= nl;
        nY /= nl;
        nZ /= nl;
        if (nY * dY + nZ * dZ > 0) {
          nX = -nX;
          nY = -nY;
          nZ = -nZ;
        }
        const xi = i / (nx - 1);
        const diff = Math.max(0, nX * L[0] + nY * L[1] + nZ * L[2]);
        let occl = 0.55 + 0.45 * smooth(0, 0.7, xi); // creux des pétales plus sombres
        occl *= 1 - 0.4 * smooth(0.72, 1, inner) * (1 - xi); // cœur enfoncé
        if (vein && xi > 0.18 && xi < 0.92) occl *= 0.84;
        const facing = Math.abs(nX * V[0] + nY * V[1] + nZ * V[2]);
        const rim = Math.pow(1 - facing, 3) * xi; // liseré lumineux sur les bords
        const lv = clamp((0.08 + 0.92 * diff) * occl + 0.28 * rim);
        const nh = Math.max(0, nX * H[0] + nY * H[1] + nZ * H[2]);
        const sv = Math.pow(nh, 44) * smooth(0.25, 0.9, xi) * st.open;
        const kv = inner > 0.988 && xi > 0.5 && st.open > 0.55 ? 2 : 1;
        for (let f = 0; f < foot; f++) {
          const cf = c + f;
          if (kind[cf] && depth[cf] <= d) continue;
          depth[cf] = d;
          lum[cf] = lv;
          spec[cf] = sv;
          kind[cf] = kv;
          tint[cf] = st.open;
          owner[cf] = 0;
        }
      }
    }
  }

  function plotSepal(x: number, y: number, l: number, who: number): void {
    const xi = Math.round(x);
    const yi = Math.round(y);
    if (xi < 0 || yi < 0 || xi >= cols || yi >= rows) return;
    const c = yi * cols + xi;
    const d = 3.5; // derrière les pétales : les sépales dépassent sous la fleur
    if (kind[c] && depth[c] <= d) return;
    kind[c] = 3;
    lum[c] = l;
    depth[c] = d;
    tint[c] = 1;
    owner[c] = who;
    spec[c] = 0;
  }

  /**
   * Sépale : pointe verte attachée en (ax, ay), orientée selon l'angle a (π/2 = vers le bas),
   * dont la pointe se recourbe d'un côté (bend).
   */
  function drawSepal(ax: number, ay: number, a: number, len: number, wid: number, bend: number, who: number): void {
    if (len < 2) return;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const reach = len + wid + 2;
    const ry = Math.ceil(reach / RY);
    const rx = Math.ceil(reach);
    for (let dy = -ry; dy <= ry; dy++) {
      for (let dx = -rx; dx <= rx; dx++) {
        const Y = dy * RY;
        const al = (dx * ca + Y * sa) / len;
        if (al < 0 || al > 1) continue;
        const ac = -dx * sa + Y * ca - bend * len * al * al;
        const w = wid * Math.pow(Math.sin(Math.PI * Math.pow(al, 0.6)), 0.7);
        // la pointe trop fine laisserait des caractères isolés au bout de la feuille
        if (w < 0.7 || Math.abs(ac) > w) continue;
        const side = ac / w;
        // une moitié dans la lumière, l'autre dans l'ombre, nervure centrale plus claire
        const l = (side < 0 ? 0.6 : 0.34) * (1 - 0.3 * side * side) + (Math.abs(side) < 0.15 ? 0.18 : 0);
        plotSepal(ax + dx, ay + dy, clamp(l), who);
      }
    }
  }

  /**
   * Base verte de la fleur : un bout de tige et quatre sépales en diagonale
   * (deux grands à l'extérieur, deux petits au centre), qui grandissent avec la fleur.
   */
  function drawSepals(st: BloomState): void {
    const S = R.s * st.scale;
    const base = R.y + 0.28 * S * ASPECT; // base de la fleur
    // bout de tige, éclairé à gauche
    const stemW = Math.max(1, S * 0.03);
    const stemLen = (S * 0.42) / RY;
    for (let y = base; y <= base + stemLen; y += 0.5) {
      for (let o = -stemW; o <= stemW; o += 0.5) {
        plotSepal(R.x + o, y, 0.62 - 0.3 * ((o + stemW) / (2 * stemW)), 29);
      }
    }
    // écart par rapport à la verticale (rad), longueur relative et courbure de la pointe (vers le haut)
    const sepals: readonly (readonly [number, number, number])[] = [
      [-1.3, 0.34, 0.45],
      [-0.5, 0.18, 0.2],
      [0.5, 0.18, -0.2],
      [1.3, 0.34, -0.45],
    ];
    sepals.forEach(([da, len, bend], n) => {
      drawSepal(R.x + da * S * 0.04, base, Math.PI / 2 - da, S * len, S * 0.06, bend, 30 + n);
    });
  }

  /** Bouche les trous d'une case laissés entre deux points de la surface. */
  function fillHoles(): void {
    for (let y = 1; y < rows - 1; y++) {
      for (let x = 1; x < cols - 1; x++) {
        const c = y * cols + x;
        if (kind[c]) continue;
        let a = c - 1;
        let b = c + 1;
        if (!(kind[a] === 1 && kind[b] === 1 && Math.abs(depth[a] - depth[b]) < 0.06)) {
          a = c - cols;
          b = c + cols;
          if (!(kind[a] === 1 && kind[b] === 1 && Math.abs(depth[a] - depth[b]) < 0.06)) continue;
        }
        kind[c] = 1;
        depth[c] = (depth[a] + depth[b]) / 2;
        lum[c] = (lum[a] + lum[b]) / 2;
        spec[c] = (spec[a] + spec[b]) / 2;
        tint[c] = tint[a];
        owner[c] = owner[a];
      }
    }
  }

  /** Caractère de remplissage selon la lumière. */
  function fillChar(l: number): string {
    return RAMP[Math.min(RAMP.length - 1, Math.floor(l * RAMP_SPAN * RAMP.length))];
  }

  function edgeChar(dx: number, dy: number): string | null {
    if (dx === 0 && dy === 0) return null;
    if (dy === 0) return '|';
    if (dx === 0) return dy < 0 ? '-' : '_';
    if (dy < 0) return dx < 0 ? '/' : '\\';
    return dx < 0 ? '\\' : '/';
  }

  const DIRS: readonly (readonly [number, number])[] = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  return function render(t: number, reduce: boolean): Frame {
    kind.fill(0);
    depth.fill(1e9);
    const st = reduce ? FULL : bloomAt(t);
    if (st.alive) {
      drawSepals(st);
      drawRose(t, st);
      fillHoles();
    }

    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const c = y * cols + x;
        const k = kind[c];
        if (!k) {
          ch[c] = ' ';
          col[c] = null;
          continue;
        }
        // bord : voisin vide, ou nettement plus loin (rebord d'un pétale)
        let ex = 0;
        let ey = 0;
        for (const [dx, dy] of DIRS) {
          const nx2 = x + dx;
          const ny2 = y + dy;
          const o = nx2 >= 0 && ny2 >= 0 && nx2 < cols && ny2 < rows ? ny2 * cols + nx2 : -1;
          const empty = o < 0 || !kind[o];
          const behind = !empty && (depth[o] - depth[c] > EDGE_GAP || owner[o] !== owner[c]) && depth[o] > depth[c];
          if (empty || behind) {
            ex += dx;
            ey += dy;
          }
        }
        const e = edgeChar(ex, ey);
        const l = lum[c];
        if (k === 3) {
          ch[c] = e ?? fillChar(l * 0.85);
          col[c] = e ? LEAF_EDGE : mix(LEAF_DEEP, LEAF, smooth(0.1, 0.8, l));
          continue;
        }
        if (k === 2) {
          ch[c] = e ?? ((x * 7 + y * 3) % 5 < 2 ? '*' : 'o');
          col[c] = mix(STAMEN, STAMEN_LIGHT, ((x + y) % 3) / 3);
          continue;
        }
        const tnt = tint[c];
        const sv = spec[c];
        let cc = l < 0.33 ? mix(DEEP, CRIMSON, l / 0.33) : l < 0.7 ? mix(CRIMSON, PINK, (l - 0.33) / 0.37) : mix(PINK, PALE, (l - 0.7) / 0.3);
        cc = mix(cc, SHINE, clamp(sv * 1.3));
        col[c] = e ? mix(BUD, EDGE, tnt) : mix(mix(DEEP, BUD, 0.2 + 0.8 * l), cc, tnt);
        ch[c] = e ?? (sv > 0.8 ? '-' : fillChar(clamp(l + sv * 0.3)));
      }
    }
    return { ch, col };
  };
}

// ── Boucle de rendu ───────────────────────────────────────────────────────────────
const FRAME_MS = 33; // ~30 images par seconde

export function startRoseAnimation({ canvas, measure, fontFamily, reduceMotion }: StartOptions): RoseAnimation {
  const ctx = canvas.getContext('2d');
  if (!ctx) return { stop: () => {} };
  const context: CanvasRenderingContext2D = ctx;

  let render: (t: number, reduce: boolean) => Frame = () => ({ ch: [], col: [] });
  let cols = 0;
  let rows = 0;
  let cell = 6;
  let cw = 3.6;
  let dpr = 1;
  let raf = 0;
  let start = 0;
  let last = 0;
  let stopped = false;
  let lastT = 0; // instant de la dernière image, pour la redessiner après un recalcul de la grille

  const font = (): string => `700 ${cell}px ${fontFamily}`;

  function setup(): void {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    const box = measure();
    // 6 px par ligne : assez de caractères pour le détail des pétales, chacun restant distinct
    cell = 6;
    context.font = font();
    cw = context.measureText('M').width || cell * 0.6;
    cols = Math.max(20, Math.floor(box.width / cw));
    rows = Math.max(10, Math.floor(box.height / cell));
    render = createScene(cols, rows);
    canvas.width = Math.round(cols * cw * dpr);
    canvas.height = Math.round(rows * cell * dpr);
    canvas.style.width = `${cols * cw}px`;
    canvas.style.height = `${rows * cell}px`;
  }

  function draw(t: number): void {
    lastT = t;
    const { ch, col } = render(t, reduceMotion);
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    context.clearRect(0, 0, cols * cw, rows * cell);
    context.font = font();
    context.textBaseline = 'top';
    let style = '';
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const i = y * cols + x;
        const c = col[i];
        if (!c || ch[i] === ' ') continue;
        const next = `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
        if (next !== style) {
          context.fillStyle = next;
          style = next;
        }
        context.fillText(ch[i], x * cw, y * cell);
      }
    }
  }

  function loop(now: number): void {
    if (stopped) return;
    if (!start) start = now;
    if (now - last >= FRAME_MS) {
      last = now;
      draw((now - start) / 1000);
    }
    raf = requestAnimationFrame(loop);
  }

  /** Recalcule la grille (taille, police) puis redessine aussitôt : un canvas redimensionné est vidé. */
  function onResize(): void {
    setup();
    draw(lastT);
  }

  setup();
  if (reduceMotion) {
    draw(0);
    // la police peut arriver après la première image : on redessine une fois chargée
    document.fonts?.ready.then(() => {
      if (!stopped) onResize();
    });
  } else {
    raf = requestAnimationFrame(loop);
    document.fonts?.ready.then(() => {
      if (!stopped) onResize();
    });
  }
  window.addEventListener('resize', onResize);

  return {
    stop: () => {
      stopped = true;
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
    },
  };
}
