import type { CSSProperties, JSX } from 'react';

type FlowerKind = 'rose' | 'blossom' | 'sprig';

export type FlowerDecorVariant = 'today' | 'habits' | 'agenda' | 'notes' | 'goals' | 'wreath';

interface FlowerSpec {
  kind: FlowerKind;
  /** Centre de la fleur, en % du décor : [x, y]. */
  desktop: [number, number];
  /** Position sur mobile ; sans elle, la fleur y est masquée (sauf décor `fixed`). */
  mobile?: [number, number];
  /** Taille CSS : en px, ou en % de la largeur du décor. */
  size: string;
  rotate: number;
  color: string;
  opacity: number;
}

interface FlowerLayout {
  /** Même composition sur tous les écrans. */
  fixed?: boolean;
  flowers: FlowerSpec[];
}

const ACCENT = 'var(--accent)';
const PINK = 'var(--sage-light)';
const GOLD = 'var(--gold)';
const LAVENDER = 'var(--lavender)';

const LAYOUTS: Record<FlowerDecorVariant, FlowerLayout> = {
  // Les fleurs passant derrière le texte (x < 40 % sur ordinateur) restent très pâles
  today: {
    flowers: [
      { kind: 'sprig', desktop: [47, 62], size: '92px', rotate: -38, color: 'var(--sage-light)', opacity: 0.55 },
      { kind: 'sprig', desktop: [64, 52], size: '100px', rotate: 42, color: 'var(--sage-light)', opacity: 0.55 },
      { kind: 'rose', desktop: [55, 55], mobile: [92, 17], size: '92px', rotate: -8, color: 'var(--accent)', opacity: 0.6 },
      { kind: 'blossom', desktop: [48.5, 34], mobile: [74, 13], size: '44px', rotate: 12, color: 'var(--lavender)', opacity: 0.5 },
      { kind: 'blossom', desktop: [61.5, 76], mobile: [97, 41], size: '50px', rotate: -20, color: 'var(--gold)', opacity: 0.55 },
      { kind: 'rose', desktop: [68, 36], size: '58px', rotate: 24, color: 'var(--gold)', opacity: 0.5 },
      { kind: 'blossom', desktop: [42, 74], size: '32px', rotate: 30, color: 'var(--accent)', opacity: 0.32 },
      { kind: 'blossom', desktop: [31, 24], mobile: [54, 10], size: '34px', rotate: -14, color: 'var(--gold)', opacity: 0.24 },
      { kind: 'blossom', desktop: [14, 20], size: '28px', rotate: 18, color: 'var(--lavender)', opacity: 0.2 },
      { kind: 'blossom', desktop: [3, 82], mobile: [4, 50], size: '40px', rotate: 8, color: 'var(--sage-light)', opacity: 0.26 },
    ],
  },
  habits: {
    flowers: [
      { kind: 'sprig', desktop: [49, 58], size: '84px', rotate: -44, color: PINK, opacity: 0.55 },
      { kind: 'sprig', desktop: [67, 52], size: '88px', rotate: 48, color: PINK, opacity: 0.55 },
      { kind: 'rose', desktop: [58, 52], mobile: [59, 34], size: '80px', rotate: 14, color: ACCENT, opacity: 0.55 },
      { kind: 'blossom', desktop: [52, 28], mobile: [47, 20], size: '38px', rotate: 10, color: GOLD, opacity: 0.5 },
      { kind: 'blossom', desktop: [64, 80], mobile: [66, 72], size: '42px', rotate: -18, color: LAVENDER, opacity: 0.5 },
      { kind: 'rose', desktop: [73, 34], size: '48px', rotate: 30, color: GOLD, opacity: 0.5 },
      { kind: 'blossom', desktop: [42, 70], size: '30px', rotate: 24, color: ACCENT, opacity: 0.35 },
      { kind: 'blossom', desktop: [31, 32], size: '28px', rotate: -12, color: LAVENDER, opacity: 0.28 },
    ],
  },
  // Carte déjà remplie : fleurs coupées par les bords, les plus discrètes
  agenda: {
    flowers: [
      { kind: 'rose', desktop: [99, 4], mobile: [98, 6], size: '84px', rotate: 10, color: ACCENT, opacity: 0.35 },
      { kind: 'blossom', desktop: [92, 98], mobile: [90, 98], size: '40px', rotate: -16, color: LAVENDER, opacity: 0.32 },
      { kind: 'blossom', desktop: [1, 96], mobile: [2, 98], size: '48px', rotate: 20, color: GOLD, opacity: 0.35 },
      { kind: 'sprig', desktop: [52, 96], size: '70px', rotate: 62, color: PINK, opacity: 0.4 },
      { kind: 'blossom', desktop: [47, 98], size: '44px', rotate: 8, color: ACCENT, opacity: 0.3 },
      { kind: 'blossom', desktop: [55, 4], size: '32px', rotate: -10, color: LAVENDER, opacity: 0.28 },
    ],
  },
  notes: {
    fixed: true,
    flowers: [
      { kind: 'sprig', desktop: [59, 58], size: '52px', rotate: -52, color: PINK, opacity: 0.6 },
      { kind: 'sprig', desktop: [89, 48], size: '50px', rotate: 40, color: PINK, opacity: 0.55 },
      { kind: 'rose', desktop: [75, 52], size: '54px', rotate: -6, color: ACCENT, opacity: 0.55 },
      { kind: 'blossom', desktop: [62, 30], size: '24px', rotate: 14, color: LAVENDER, opacity: 0.5 },
      { kind: 'blossom', desktop: [89, 72], size: '27px', rotate: -20, color: GOLD, opacity: 0.55 },
    ],
  },
  goals: {
    fixed: true,
    flowers: [
      { kind: 'sprig', desktop: [73, 42], size: '46px', rotate: 46, color: PINK, opacity: 0.55 },
      { kind: 'rose', desktop: [65, 46], size: '44px', rotate: 12, color: ACCENT, opacity: 0.5 },
      { kind: 'blossom', desktop: [56, 20], size: '22px', rotate: -10, color: LAVENDER, opacity: 0.45 },
      { kind: 'blossom', desktop: [74, 76], size: '23px', rotate: 18, color: GOLD, opacity: 0.5 },
    ],
  },
  // Couronne autour du message « Sélectionnez… » : tailles en % pour suivre sa largeur
  wreath: {
    fixed: true,
    flowers: [
      { kind: 'sprig', desktop: [16, 38], size: '30%', rotate: 8, color: PINK, opacity: 0.6 },
      { kind: 'sprig', desktop: [36, 15], size: '28%', rotate: 68, color: PINK, opacity: 0.6 },
      { kind: 'sprig', desktop: [84, 62], size: '30%', rotate: 188, color: PINK, opacity: 0.6 },
      { kind: 'sprig', desktop: [64, 85], size: '28%', rotate: 248, color: PINK, opacity: 0.6 },
      { kind: 'rose', desktop: [22, 78], size: '30%', rotate: -10, color: ACCENT, opacity: 0.65 },
      { kind: 'rose', desktop: [77, 25], size: '28%', rotate: 20, color: ACCENT, opacity: 0.6 },
      { kind: 'rose', desktop: [43, 87], size: '20%', rotate: 34, color: GOLD, opacity: 0.6 },
      { kind: 'rose', desktop: [58, 13], size: '18%', rotate: -24, color: GOLD, opacity: 0.55 },
      { kind: 'blossom', desktop: [11, 55], size: '14%', rotate: 12, color: LAVENDER, opacity: 0.6 },
      { kind: 'blossom', desktop: [89, 43], size: '14%', rotate: -18, color: LAVENDER, opacity: 0.6 },
      { kind: 'blossom', desktop: [22, 20], size: '13%', rotate: 26, color: GOLD, opacity: 0.55 },
      { kind: 'blossom', desktop: [78, 81], size: '15%', rotate: -8, color: ACCENT, opacity: 0.5 },
    ],
  },
};

const FIVE_PETALS = [0, 72, 144, 216, 288];

function Rose() {
  return (
    <>
      {FIVE_PETALS.map(angle => (
        <circle key={angle} cx="50" cy="29" r="21" fillOpacity="0.4" transform={`rotate(${angle} 50 50)`} />
      ))}
      {FIVE_PETALS.map(angle => (
        <circle key={angle} cx="50" cy="37" r="15" fillOpacity="0.4" transform={`rotate(${angle + 36} 50 50)`} />
      ))}
      <circle cx="50" cy="50" r="13" fillOpacity="0.6" />
      <path
        d="M50 50c2-3 6-1 5 3s-8 5-11 0 1-13 8-13 13 7 11 14-10 12-18 9"
        fill="none"
        stroke="var(--cream)"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </>
  );
}

function Blossom() {
  return (
    <>
      {FIVE_PETALS.map(angle => (
        <path
          key={angle}
          d="M50 50C32 38 32 10 45 9q5 0 5 5 0-5 5-5C68 10 68 38 50 50Z"
          fillOpacity="0.75"
          transform={`rotate(${angle} 50 50)`}
        />
      ))}
      <circle cx="50" cy="50" r="8" fill="var(--cream)" />
      <circle cx="50" cy="50" r="4" />
    </>
  );
}

function Sprig() {
  return (
    <>
      <path d="M50 98Q46 55 50 8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M50 26Q40 14 50 0 60 14 50 26Z" />
      <path d="M48 48Q28 46 22 28 44 28 48 48Z" />
      <path d="M48 48Q68 44 76 26 54 28 48 48Z" />
      <path d="M48 74Q26 74 18 56 42 54 48 74Z" />
      <path d="M48 74Q70 72 80 54 56 54 48 74Z" />
    </>
  );
}

const SHAPES: Record<FlowerKind, () => JSX.Element> = { rose: Rose, blossom: Blossom, sprig: Sprig };

type FlowerStyle = CSSProperties & Record<`--flower-${string}`, string>;

/**
 * Décor floral du profil rose, purement décoratif.
 * Le parent doit porter la classe `flower-host` pour que les fleurs restent derrière son contenu.
 */
export default function FlowerDecor({ variant }: { variant: FlowerDecorVariant }) {
  const { fixed = false, flowers } = LAYOUTS[variant];

  return (
    <div className={`flower-decor flower-decor-${variant}`} aria-hidden="true">
      {flowers.map(({ kind, desktop, mobile, size, rotate, color, opacity }, index) => {
        const Shape = SHAPES[kind];
        const [mobileX, mobileY] = mobile ?? desktop;
        const style: FlowerStyle = {
          '--flower-x': `${desktop[0]}%`,
          '--flower-y': `${desktop[1]}%`,
          '--flower-mobile-x': `${mobileX}%`,
          '--flower-mobile-y': `${mobileY}%`,
          '--flower-size': size,
          '--flower-mobile-scale': fixed ? '1' : '0.72',
          '--flower-rotate': `${rotate}deg`,
          '--flower-bloom-delay': `${150 + index * 70}ms`,
          '--flower-sway-duration': `${7 + (index % 4)}s`,
          color,
          opacity,
        };

        return (
          <span key={index} className={`flower${fixed || mobile ? '' : ' flower-desktop-only'}`} style={style}>
            <svg viewBox="0 0 100 100" fill="currentColor" focusable="false">
              <Shape />
            </svg>
          </span>
        );
      })}
    </div>
  );
}
