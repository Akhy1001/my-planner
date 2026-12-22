'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { JetBrains_Mono } from 'next/font/google';
import { AnimatePresence, motion } from 'motion/react';
import { startRoseAnimation, type RoseBox } from '@/lib/rose-ascii';

const mono = JetBrains_Mono({ subsets: ['latin'], weight: '700', display: 'block' });

/** Fond de l'écran : blanc, à l'essai (DEV1-153). */
const ROSE_SPLASH_BACKGROUND = '#FFFFFF';

/** La rose éclot en ~2,4 s puis reste ouverte un instant avant de s'effacer. */
const VISIBLE_MS = 3200;
/** Avec « réduire les animations », la rose ouverte est affichée directement, moins longtemps. */
const VISIBLE_REDUCED_MS = 1500;
const FADE_MS = 500;
/** Sécurité : l'écran se ferme quoi qu'il arrive. */
const FALLBACK_MS = 6000;

/** Phrases de l'ancien écran de connexion, réparties sur la durée de l'éclosion. */
const STATUS_STEPS: readonly { atMs: number; text: string }[] = [
  { atMs: 0, text: 'Authentification validée…' },
  { atMs: 700, text: 'Synchronisation de votre profil…' },
  { atMs: 1500, text: 'Chargement de vos notes & tâches…' },
  { atMs: 2300, text: 'Bienvenue Rose ! 💖' },
];
const STATUS_COLOR = '#8A4B6B';

/** Barre de chargement des anciens écrans du profil rose (connexion et déconnexion). */
const BAR = {
  trackBg: 'rgba(212, 96, 126, 0.16)',
  trackShadow: 'inset 0 1px 2px rgba(212, 96, 126, 0.1)',
  fillBg: 'linear-gradient(90deg, #D4607E 0%, #F0A8BC 35%, #FFFFFF 50%, #F0A8BC 65%, #D4607E 100%)',
  fillShadow: '0 0 12px rgba(212, 96, 126, 0.45)',
  labelColor: '#8A4B6B',
  percentColor: '#D4607E',
} as const;

/** Même courbe que les anciens écrans : accélération puis décélération (cubique). */
const easeInOutCubic = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

interface ProgressBarProps {
  progress: number;
  label: string;
}

function ProgressBar({ progress, label }: ProgressBarProps) {
  return (
    <div style={{ width: 270, fontFamily: "'Nunito', system-ui, sans-serif" }}>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(progress)}
        style={{
          width: '100%',
          height: 7,
          background: BAR.trackBg,
          borderRadius: 999,
          overflow: 'hidden',
          position: 'relative',
          boxShadow: BAR.trackShadow,
        }}
      >
        <div
          style={{
            height: '100%',
            width: `${progress}%`,
            background: BAR.fillBg,
            backgroundSize: '240% 100%',
            animation: 'barShimmer 1.4s infinite linear',
            borderRadius: 999,
            boxShadow: BAR.fillShadow,
            willChange: 'width',
          }}
        />
      </div>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginTop: 10,
          fontSize: '0.75rem',
          fontWeight: 600,
          color: BAR.labelColor,
        }}
      >
        <span>{label}</span>
        <span style={{ color: BAR.percentColor, fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>
          {Math.round(progress)}%
        </span>
      </div>
    </div>
  );
}

/** Barre qui avance seule sur la durée de l'écran (connexion, rechargement). */
function TimedProgressBar({ durationMs, label }: { durationMs: number; label: string }) {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const id = requestAnimationFrame(() => setProgress(100));
      return () => cancelAnimationFrame(id);
    }
    let start: number | null = null;
    let id = 0;
    const step = (now: number) => {
      start ??= now;
      const t = Math.min((now - start) / durationMs, 1);
      setProgress(easeInOutCubic(t) * 100);
      if (t < 1) id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [durationMs]);

  return <ProgressBar progress={progress} label={label} />;
}

/** Cadre de la rose : 520 px de large au plus, et jamais plus de 84 % de l'écran. */
function measureRoseBox(): RoseBox {
  const width = Math.min(520, window.innerWidth * 0.84);
  return { width, height: width * 0.62 };
}

interface RoseSplashProps {
  /**
   * Appelé quand l'écran se termine (au bout de ~3,2 s ou au clic).
   * Sans lui, l'écran reste affiché jusqu'à ce que la page le retire (déconnexion).
   */
  onComplete?: () => void;
  /** Phrase affichée sous la rose, pilotée par la page. Par défaut : les phrases de connexion. */
  status?: string;
  /** Avancement de la barre (0 à 100), piloté par la page. Par défaut, la barre avance seule sur ~3,2 s. */
  progress?: number;
  /** Libellé sous la barre. */
  progressLabel?: string;
  /**
   * Fondu de sortie avant `onComplete`. À désactiver quand une navigation suit (page de connexion) :
   * l'écran reste alors affiché jusqu'à ce que la page suivante le remplace.
   */
  fadeOut?: boolean;
}

export default function RoseSplash({
  onComplete,
  status,
  progress,
  progressLabel = 'Initialisation',
  fadeOut = true,
}: RoseSplashProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [leaving, setLeaving] = useState(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;
  const completedRef = useRef(false);
  const leavingRef = useRef(false);
  const [statusIndex, setStatusIndex] = useState(0);
  const selfClosing = onComplete !== undefined;
  const statusControlled = status !== undefined;

  const finish = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    onCompleteRef.current?.();
  }, []);

  const leave = useCallback(() => {
    if (leavingRef.current) return;
    leavingRef.current = true;
    if (!fadeOut) {
      finish();
      return;
    }
    setLeaving(true);
    setTimeout(finish, FADE_MS);
  }, [finish, fadeOut]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const animation = startRoseAnimation({
      canvas,
      measure: measureRoseBox,
      fontFamily: mono.style.fontFamily,
      reduceMotion,
    });
    const timers: ReturnType<typeof setTimeout>[] = [];
    if (selfClosing) {
      timers.push(setTimeout(leave, reduceMotion ? VISIBLE_REDUCED_MS : VISIBLE_MS));
      timers.push(setTimeout(finish, FALLBACK_MS));
    }
    if (!statusControlled) {
      // sans animation, on affiche directement la dernière phrase
      if (reduceMotion) timers.push(setTimeout(() => setStatusIndex(STATUS_STEPS.length - 1), 0));
      else STATUS_STEPS.slice(1).forEach((step, i) => timers.push(setTimeout(() => setStatusIndex(i + 1), step.atMs)));
    }
    return () => {
      animation.stop();
      timers.forEach(clearTimeout);
    };
  }, [leave, finish, selfClosing, statusControlled]);

  const statusText = status ?? STATUS_STEPS[statusIndex].text;

  return (
    <div
      onClick={selfClosing ? leave : undefined}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 14,
        overflow: 'hidden',
        background: ROSE_SPLASH_BACKGROUND,
        cursor: selfClosing ? 'pointer' : 'default',
        opacity: leaving ? 0 : 1,
        transition: `opacity ${FADE_MS}ms cubic-bezier(0.4, 0, 0.2, 1)`,
        pointerEvents: leaving ? 'none' : 'auto',
      }}
    >
      <canvas
        ref={canvasRef}
        role="img"
        aria-label="Une rose dessinée en caractères, qui éclot"
        style={{ display: 'block' }}
      />
      <div
        role="status"
        aria-live="polite"
        style={{
          minHeight: 20,
          fontFamily: "'Nunito', system-ui, sans-serif",
          fontSize: '0.86rem',
          fontWeight: 600,
          color: STATUS_COLOR,
        }}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={statusText}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            style={{ display: 'inline-block' }}
          >
            {statusText}
          </motion.span>
        </AnimatePresence>
      </div>
      <div style={{ marginTop: 10 }}>
        {progress === undefined ? (
          <TimedProgressBar durationMs={VISIBLE_MS} label={progressLabel} />
        ) : (
          <ProgressBar progress={progress} label={progressLabel} />
        )}
      </div>
    </div>
  );
}
