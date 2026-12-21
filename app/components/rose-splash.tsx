'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { JetBrains_Mono } from 'next/font/google';
import { startRoseAnimation } from '@/lib/rose-ascii';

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

interface RoseSplashProps {
  onComplete: () => void;
  /**
   * Fondu de sortie avant `onComplete`. À désactiver quand une navigation suit (page de connexion) :
   * l'écran reste alors affiché jusqu'à ce que la page suivante le remplace.
   */
  fadeOut?: boolean;
}

export default function RoseSplash({ onComplete, fadeOut = true }: RoseSplashProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [leaving, setLeaving] = useState(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;
  const completedRef = useRef(false);
  const leavingRef = useRef(false);

  const finish = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    onCompleteRef.current();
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
    const animation = startRoseAnimation({ canvas, fontFamily: mono.style.fontFamily, reduceMotion });
    const leaveTimer = setTimeout(leave, reduceMotion ? VISIBLE_REDUCED_MS : VISIBLE_MS);
    const fallbackTimer = setTimeout(finish, FALLBACK_MS);
    return () => {
      animation.stop();
      clearTimeout(leaveTimer);
      clearTimeout(fallbackTimer);
    };
  }, [leave, finish]);

  return (
    <div
      onClick={leave}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        display: 'grid',
        placeItems: 'center',
        overflow: 'hidden',
        background: ROSE_SPLASH_BACKGROUND,
        cursor: 'pointer',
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
    </div>
  );
}
