'use client';

import { useEffect, useRef } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { JetBrains_Mono } from 'next/font/google';
import { startBirthdayAnimation } from '@/lib/birthday-ascii';

const mono = JetBrains_Mono({ subsets: ['latin'], weight: '700', display: 'block' });
/**
 * Nunito est déjà chargée pour toute l'app (layout + globals.css). On ne passe pas par
 * next/font : Turbopack (dev) plante sur certaines URL Google Fonts de Nunito.
 */
const DISPLAY_FONT = "'Nunito', sans-serif";

const NAME = 'Ninou';
/** Le bouton arrive une fois le bouquet, le texte et le prénom dessinés. */
const BUTTON_DELAY_S = 5.7;

interface BirthdaySurpriseProps {
  onClose: () => void;
}

export default function BirthdaySurprise({ onClose }: BirthdaySurpriseProps) {
  const bouquetRef = useRef<HTMLCanvasElement | null>(null);
  const wordsRef = useRef<HTMLCanvasElement | null>(null);
  const skyRef = useRef<HTMLCanvasElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const reduceMotion = useReducedMotion() ?? false;
  const buttonDelay = reduceMotion ? 0 : BUTTON_DELAY_S;

  useEffect(() => {
    const bouquet = bouquetRef.current;
    const words = wordsRef.current;
    const sky = skyRef.current;
    if (!bouquet || !words || !sky) return;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const animation = startBirthdayAnimation({
      canvases: { bouquet, words, sky },
      fonts: { mono: mono.style.fontFamily, display: DISPLAY_FONT },
      name: NAME,
      reduceMotion,
    });
    return () => animation.stop();
  }, []);

  useEffect(() => {
    const focusTimer = setTimeout(() => buttonRef.current?.focus({ preventScroll: true }), buttonDelay * 1000 + 400);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      clearTimeout(focusTimer);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [buttonDelay, onClose]);

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-labelledby="birthday-title"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.03, filter: 'blur(10px)', transition: { duration: 0.6, ease: [0.16, 1, 0.3, 1] } }}
      transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9500,
        fontFamily: DISPLAY_FONT,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 'clamp(10px, 2.2vh, 22px)',
        paddingBlock: 'max(24px, env(safe-area-inset-top, 0px)) max(24px, env(safe-area-inset-bottom, 0px))',
        paddingInline: 'max(16px, env(safe-area-inset-left, 0px))',
        background: 'radial-gradient(ellipse 60% 50% at 50% 38%, #FFF6FA 0%, #FBE1EC 72%)',
        overflow: 'hidden',
        isolation: 'isolate',
      }}
    >
      <canvas
        ref={skyRef}
        aria-hidden="true"
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', zIndex: -1, pointerEvents: 'none' }}
      />
      <canvas
        ref={bouquetRef}
        role="img"
        aria-label="Un bouquet de fleurs dessiné en caractères, qui pousse et éclot"
        style={{ display: 'block', maxWidth: '100%' }}
      />
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <h1
          id="birthday-title"
          style={{
            position: 'absolute',
            width: 1,
            height: 1,
            margin: -1,
            padding: 0,
            overflow: 'hidden',
            clip: 'rect(0 0 0 0)',
            whiteSpace: 'nowrap',
            border: 0,
          }}
        >
          {`Joyeux anniversaire ${NAME}`}
        </h1>
        <canvas ref={wordsRef} aria-hidden="true" style={{ display: 'block', maxWidth: '100%' }} />
      </div>
      <motion.button
        ref={buttonRef}
        type="button"
        onClick={onClose}
        initial={{ opacity: 0, y: 12, filter: 'blur(6px)' }}
        animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
        transition={{ duration: 0.7, delay: buttonDelay, ease: [0.16, 1, 0.3, 1] }}
        whileHover={{ scale: 1.03 }}
        whileTap={{ scale: 0.97 }}
        style={{
          fontFamily: 'inherit',
          fontWeight: 800,
          fontSize: '0.95rem',
          color: '#FFFFFF',
          background: '#C04472',
          border: 'none',
          borderRadius: 999,
          padding: '12px 26px',
          cursor: 'pointer',
          boxShadow: '0 10px 26px -10px #C04472',
          outlineOffset: 3,
        }}
      >
        Ouvrir mon planner
      </motion.button>
    </motion.div>
  );
}
