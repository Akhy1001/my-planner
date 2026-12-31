'use client';
import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'motion/react';
import Image from 'next/image';
import dynamic from 'next/dynamic';
import Sidebar from './components/Sidebar';
import TodayView from './components/TodayView';
import AgendaView from './components/AgendaView';
import HabitsView from './components/HabitsView';
import NotesView from './components/NotesView';
import GoalsView from './components/GoalsView';
import SplashScreen from './components/SplashScreen';
import { useAuth } from '@/hooks/useAuth';
import { useTheme } from '@/hooks/useTheme';
import { isBirthdayPreview, markBirthdaySeen, shouldShowBirthdaySurprise } from '@/lib/birthday-surprise';

// Chargé uniquement le jour de l'événement : les autres jours, ce code n'est pas téléchargé
const BirthdaySurprise = dynamic(() => import('./components/birthday-surprise'), {
  ssr: false,
  loading: () => <div style={{ position: 'fixed', inset: 0, zIndex: 9500, background: '#FBE1EC' }} />,
});

// Écran de chargement du profil rose (DEV1-153) : les autres comptes ne téléchargent pas ce code
const RoseSplash = dynamic(() => import('./components/rose-splash'), {
  ssr: false,
  loading: () => <div style={{ position: 'fixed', inset: 0, zIndex: 9999, background: '#FFFFFF' }} />,
});

type Tab = 'today' | 'agenda' | 'habits' | 'notes' | 'goals';

const TAB_ORDER: Tab[] = ['today', 'agenda', 'habits', 'notes', 'goals'];

export default function Home() {
  const router = useRouter();
  const { user, loading, signOut } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const [activeTab, setActiveTab] = useState<Tab>('today');
  const [slideDirection, setSlideDirection] = useState<1 | -1>(1);
  const [mounted, setMounted] = useState(false);
  const [showSplash, setShowSplash] = useState(true);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [signOutProgress, setSignOutProgress] = useState(0);
  const [signOutStatus, setSignOutStatus] = useState('Fermeture sécurisée de session…');
  const [signingOutIsPink, setSigningOutIsPink] = useState(false);
  const [birthdayClosed, setBirthdayClosed] = useState(false);

  const email = user?.email?.toLowerCase().trim();
  const displayName = email?.startsWith('anas.fz1001@')
    ? 'Anas'
    : email?.startsWith('rstrpn05@')
    ? 'Rose'
    : (() => {
        const rawName = user?.email?.split('@')[0] ?? 'Utilisateur';
        return rawName.charAt(0).toUpperCase() + rawName.slice(1);
      })();

  const handleTabChange = (newTab: Tab) => {
    const prevIdx = TAB_ORDER.indexOf(activeTab);
    const newIdx = TAB_ORDER.indexOf(newTab);
    setSlideDirection(newIdx >= prevIdx ? 1 : -1);
    setActiveTab(newTab);
  };

  useEffect(() => {
    setMounted(true);
    try {
      if (sessionStorage.getItem('splash-seen') === '1') {
        setShowSplash(false);
      }
    } catch {}
  }, []);

  const handleSplashComplete = useCallback(() => {
    try {
      sessionStorage.setItem('splash-seen', '1');
    } catch {}
    setShowSplash(false);
  }, []);

  useEffect(() => {
    if (mounted && !loading && !user && !isSigningOut) {
      isBirthdayPreview(window.location.search); // mémorise ?surprise=1 avant de perdre l'URL (dev)
      router.replace('/login');
    }
  }, [user, loading, mounted, isSigningOut, router]);

  // Per-user profile themes (Section 3.2: Anas Bleu Tech, Rose Pastel Rose)
  const isPinkUser = user?.email === 'rstrpn05@gmail.com' || Boolean(user?.email?.toLowerCase().includes('rstrpn05'));
  const isSandUser = user?.email === 'anas.fz1001@gmail.com';

  // Écran d'événement du profil rose : après le splash, une fois par connexion (DEV1-118)
  const showBirthday =
    mounted && !showSplash && !birthdayClosed && !isSigningOut && Boolean(user) && shouldShowBirthdaySurprise(isPinkUser);

  const handleBirthdayClose = useCallback(() => {
    markBirthdaySeen();
    setBirthdayClosed(true);
  }, []);

  useEffect(() => {
    if (isPinkUser) {
      document.documentElement.setAttribute('data-profile', 'rose');
      document.documentElement.setAttribute('data-theme', 'pink');
      document.documentElement.classList.remove('dark');
    } else if (isSandUser) {
      document.documentElement.setAttribute('data-profile', 'anas');
      if (isDark) {
        document.documentElement.setAttribute('data-theme', 'dark');
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.setAttribute('data-theme', 'sand');
        document.documentElement.classList.remove('dark');
      }
    } else {
      document.documentElement.removeAttribute('data-profile');
      if (isDark) {
        document.documentElement.setAttribute('data-theme', 'dark');
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.removeAttribute('data-theme');
        document.documentElement.classList.remove('dark');
      }
    }
  }, [user, isPinkUser, isSandUser, isDark]);

  const signOutRef = useRef(signOut);
  signOutRef.current = signOut;

  const handleSignOut = () => {
    setSigningOutIsPink(isPinkUser);
    setIsSigningOut(true);
    setSignOutProgress(0);
    setSignOutStatus('Fermeture sécurisée de session…');
  };

  useEffect(() => {
    if (!isSigningOut) return;

    let startTime: number | null = null;
    const duration = 2800; // 2.8s fluide pour 2 tours complets
    let animationFrameId: number;
    const isRose = signingOutIsPink || isPinkUser;
    const currentName = displayName;

    const finalizeSignOut = () => {
      try {
        if (typeof window !== 'undefined') {
          sessionStorage.clear();
        }
      } catch {}
      try {
        signOutRef.current().catch(() => {});
      } catch {}
      window.location.replace('/login');
    };

    const step = (timestamp: number) => {
      if (!startTime) startTime = timestamp;
      const elapsed = timestamp - startTime;
      const t = Math.min(elapsed / duration, 1);
      const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      const current = Math.min(eased * 100, 100);
      setSignOutProgress(current);

      if (current < 28) {
        setSignOutStatus('Fermeture sécurisée de session…');
      } else if (current < 65) {
        setSignOutStatus('Synchronisation de vos données…');
      } else if (current < 92) {
        setSignOutStatus('Sauvegarde de vos notes & tâches…');
      } else {
        setSignOutStatus(isRose ? 'À bientôt, Rose ! 💖' : `À bientôt, ${currentName} !`);
      }

      if (t < 1) {
        animationFrameId = requestAnimationFrame(step);
      } else {
        setTimeout(finalizeSignOut, 300);
      }
    };

    animationFrameId = requestAnimationFrame(step);

    // Sécurité absolue : forcer la redirection au bout de 3.2s
    const fallbackTimeout = setTimeout(finalizeSignOut, 3200);

    return () => {
      cancelAnimationFrame(animationFrameId);
      clearTimeout(fallbackTimeout);
    };
  }, [isSigningOut]); // UNIQUEMENT isSigningOut pour ne jamais réinitialiser en boucle

  const renderView = () => {
    switch (activeTab) {
      case 'today':  return <TodayView />;
      case 'agenda': return <AgendaView isRose={isPinkUser} />;
      case 'habits': return <HabitsView isRose={isPinkUser} />;
      case 'notes':  return <NotesView isRose={isPinkUser} />;
      case 'goals':  return <GoalsView isRose={isPinkUser} />;
    }
  };

  // Si l'utilisateur n'est pas connecté ou en attente de vérification d'authentification
  if (!user && !isSigningOut) {
    return (
      <div
        style={{
          minHeight: '100vh',
          background: 'var(--cream, #FAFAFA)',
        }}
      />
    );
  }

  return (
    <>
      {/* Splash screen overlay */}
      {showSplash &&
        (isPinkUser ? (
          <RoseSplash onComplete={handleSplashComplete} />
        ) : (
          <SplashScreen onComplete={handleSplashComplete} isPinkUser={isPinkUser} />
        ))}

      {/* Écran d'événement du profil rose */}
      <AnimatePresence>
        {showBirthday && <BirthdaySurprise key="birthday-surprise" onClose={handleBirthdayClose} />}
      </AnimatePresence>

      {/* Main app with cinematic reveal */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: showSplash ? 0 : 1 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        style={{
          display: 'flex',
          height: '100vh',
          width: '100vw',
          overflow: 'hidden',
          position: 'relative',
        }}
      >
        {/* Voile d'apparition théâtral / Cinematic Unveil Curtain */}
        <motion.div
          initial={{ scaleY: 1 }}
          animate={{ scaleY: showSplash ? 1 : 0 }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1], delay: 0.05 }}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'var(--cream, #FAFAFA)',
            transformOrigin: 'top',
            zIndex: 9000,
            pointerEvents: 'none',
          }}
        />

        {/* Balayage de lumière douce d'ouverture / Light Sheen */}
        <motion.div
          initial={{ x: '-100%', opacity: 0.6 }}
          animate={{ x: showSplash ? '-100%' : '250%', opacity: 0 }}
          transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1], delay: 0.12 }}
          style={{
            position: 'fixed',
            top: 0,
            bottom: 0,
            width: '45%',
            background: 'linear-gradient(90deg, transparent 0%, rgba(255, 255, 255, 0.7) 50%, transparent 100%)',
            zIndex: 9001,
            pointerEvents: 'none',
          }}
        />

        {user && (
          <>
            {/* Sidebar avec glissement depuis la gauche et déflouage */}
            <motion.div
              initial={{ x: -40, opacity: 0, filter: 'blur(8px)' }}
              animate={{
                x: showSplash ? -40 : 0,
                opacity: showSplash ? 0 : 1,
                filter: showSplash ? 'blur(8px)' : 'blur(0px)',
              }}
              transition={{ duration: 0.7, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
              style={{ display: 'flex', height: '100%', flexShrink: 0 }}
            >
              <Sidebar
                activeTab={activeTab}
                setActiveTab={handleTabChange}
                user={user}
                onSignOut={handleSignOut}
                isDark={isDark}
                onToggleTheme={toggleTheme}
                isPinkUser={isPinkUser}
              />
            </motion.div>

            {/* Contenu principal avec ascension, léger zoom et déflouage */}
            <motion.main
              initial={{ y: 32, opacity: 0, scale: 0.98, filter: 'blur(12px)' }}
              animate={{
                y: showSplash ? 32 : 0,
                opacity: showSplash ? 0 : 1,
                scale: showSplash ? 0.98 : 1,
                filter: showSplash ? 'blur(12px)' : 'blur(0px)',
              }}
              transition={{ duration: 0.8, delay: 0.16, ease: [0.16, 1, 0.3, 1] }}
              style={{ flex: 1, overflow: 'hidden', position: 'relative' }}
            >
              <AnimatePresence mode="wait" custom={slideDirection} initial={false}>
                <motion.div
                  key={activeTab}
                  custom={slideDirection}
                  variants={{
                    initial: (dir: number) => ({
                      opacity: 0,
                      x: dir > 0 ? 36 : -36,
                      scale: 0.995,
                    }),
                    animate: {
                      opacity: 1,
                      x: 0,
                      scale: 1,
                      transition: {
                        duration: 0.28,
                        ease: [0.16, 1, 0.3, 1],
                      },
                    },
                    exit: (dir: number) => ({
                      opacity: 0,
                      x: dir > 0 ? -28 : 28,
                      scale: 0.995,
                      transition: {
                        duration: 0.2,
                        ease: [0.23, 1, 0.32, 1],
                      },
                    }),
                  }}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                  style={{ height: '100%', overflowY: 'auto' }}
                >
                  {renderView()}
                </motion.div>
              </AnimatePresence>
            </motion.main>
          </>
        )}
      </motion.div>

      {/* ── Écran de déconnexion plein écran immersif (Monochrome clair, sombre ou Rose selon le compte) ── */}
      <AnimatePresence>
        {isSigningOut && (() => {
          const isRose = signingOutIsPink || isPinkUser;
          // Profil rose : la rose ASCII remplace le logo ; la page garde la phrase, la barre et la redirection
          if (isRose) {
            return (
              <RoseSplash
                key="rose-signout"
                status={signOutStatus}
                progress={signOutProgress}
                progressLabel="Déconnexion"
              />
            );
          }
          const signoutPalette = isRose
            ? {
                bg: '#FEF0F5',
                glow: 'radial-gradient(circle, rgba(212, 96, 126, 0.16) 0%, rgba(184, 126, 192, 0.08) 50%, transparent 70%)',
                logoBorder: '1px solid #F0D4E4',
                logoShadow: '0 14px 34px -6px rgba(212, 96, 126, 0.25), 0 2px 8px rgba(212, 96, 126, 0.1)',
                titleColor: '#3B1529',
                subtitleColor: '#8A4B6B',
                trackBg: 'rgba(212, 96, 126, 0.16)',
                trackShadow: 'inset 0 1px 2px rgba(212, 96, 126, 0.1)',
                barBg: 'linear-gradient(90deg, #D4607E 0%, #F0A8BC 35%, #FFFFFF 50%, #F0A8BC 65%, #D4607E 100%)',
                barShadow: '0 0 12px rgba(212, 96, 126, 0.45)',
                labelColor: '#8A4B6B',
                percentColor: '#D4607E',
              }
            : isDark
            ? {
                bg: '#09090B',
                glow: 'radial-gradient(circle, rgba(255, 255, 255, 0.08) 0%, rgba(148, 163, 184, 0.04) 45%, transparent 70%)',
                logoBorder: '1px solid rgba(255, 255, 255, 0.18)',
                logoShadow: '0 16px 36px -6px rgba(0, 0, 0, 0.7), 0 0 24px rgba(255, 255, 255, 0.12)',
                titleColor: '#FFFFFF',
                subtitleColor: 'rgba(255, 255, 255, 0.75)',
                trackBg: 'rgba(255, 255, 255, 0.14)',
                trackShadow: 'inset 0 1px 2px rgba(0, 0, 0, 0.5)',
                barBg: 'linear-gradient(90deg, #FFFFFF 0%, #E2E8F0 35%, #FFFFFF 50%, #CBD5E1 65%, #FFFFFF 100%)',
                barShadow: '0 0 14px rgba(255, 255, 255, 0.6)',
                labelColor: 'rgba(255, 255, 255, 0.65)',
                percentColor: '#FFFFFF',
              }
            : {
                bg: '#FAFAFA',
                glow: 'radial-gradient(circle, rgba(15, 23, 42, 0.05) 0%, transparent 65%)',
                logoBorder: '1px solid var(--border, #E2E8F0)',
                logoShadow: '0 14px 34px -6px rgba(15, 23, 42, 0.14), 0 2px 8px rgba(15, 23, 42, 0.05)',
                titleColor: '#0F172A',
                subtitleColor: 'var(--stone, #64748B)',
                trackBg: 'rgba(15, 23, 42, 0.08)',
                trackShadow: 'inset 0 1px 2px rgba(15, 23, 42, 0.06)',
                barBg: 'linear-gradient(90deg, #0F172A 0%, #334155 35%, #FFFFFF 50%, #334155 65%, #0F172A 100%)',
                barShadow: '0 0 10px rgba(15, 23, 42, 0.35)',
                labelColor: 'var(--stone, #64748B)',
                percentColor: '#0F172A',
              };

          return (
            <motion.div
              key="signout-loading-screen"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{
                opacity: 0,
                scale: 1.05,
                filter: 'blur(12px)',
                transition: { duration: 0.5, ease: [0.16, 1, 0.3, 1] },
              }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              style={{
                position: 'fixed',
                inset: 0,
                zIndex: 9999,
                background: signoutPalette.bg,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                fontFamily: "'Nunito', var(--font-geist-sans), system-ui, sans-serif",
                overflow: 'hidden',
              }}
            >
              {/* Ambient subtle backdrop glows */}
              <div
                style={{
                  position: 'absolute',
                  width: '600px',
                  height: '600px',
                  borderRadius: '50%',
                  background: signoutPalette.glow,
                  pointerEvents: 'none',
                }}
              />

              {/* Central Block */}
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  textAlign: 'center',
                  position: 'relative',
                  zIndex: 1,
                }}
              >
                {/* ── Logo avec rotation synchronisée et rebonds fluides constants ── */}
                <div className="logo-fluid-bounce" style={{ marginBottom: '26px' }}>
                  <div
                    style={{
                      width: '76px',
                      height: '76px',
                      borderRadius: '20px',
                      background: '#FFFFFF',
                      border: signoutPalette.logoBorder,
                      boxShadow: signoutPalette.logoShadow,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      overflow: 'hidden',
                      transform: `rotate(${(signOutProgress / 100) * 720}deg)`,
                      willChange: 'transform',
                    }}
                  >
                    <Image
                      src="/logo.jpg"
                      alt="My Planner logo"
                      width={76}
                      height={76}
                      style={{ objectFit: 'contain', width: '100%', height: '100%', display: 'block' }}
                      priority
                    />
                  </div>
                </div>

                {/* Titre & Sous-titre dynamique */}
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35, delay: 0.15 }}
                  style={{ marginBottom: '24px' }}
                >
                  <div
                    className="font-display"
                    style={{
                      fontSize: '1.75rem',
                      fontWeight: 800,
                      color: signoutPalette.titleColor,
                      letterSpacing: '-0.03em',
                      marginBottom: '4px',
                    }}
                  >
                    My Planner
                  </div>
                  <div
                    style={{
                      fontSize: '0.86rem',
                      color: signoutPalette.subtitleColor,
                      fontWeight: 600,
                      minHeight: '20px',
                      transition: 'color 0.2s ease',
                    }}
                  >
                    {signOutStatus}
                  </div>
                </motion.div>

                {/* ── Barre de chargement avec effet de balayage lumineux (Shimmer) ── */}
                <div style={{ width: '270px' }}>
                  {/* Track */}
                  <div
                    style={{
                      width: '100%',
                      height: '7px',
                      background: signoutPalette.trackBg,
                      borderRadius: '999px',
                      overflow: 'hidden',
                      position: 'relative',
                      boxShadow: signoutPalette.trackShadow,
                    }}
                  >
                    {/* Fill avec effet shimmer */}
                    <div
                      style={{
                        height: '100%',
                        width: `${signOutProgress}%`,
                        background: signoutPalette.barBg,
                        backgroundSize: '240% 100%',
                        animation: 'barShimmer 1.4s infinite linear',
                        borderRadius: '999px',
                        position: 'relative',
                        boxShadow: signoutPalette.barShadow,
                        willChange: 'width',
                      }}
                    />
                  </div>

                  {/* Pourcentage et label */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      marginTop: '10px',
                      fontSize: '0.75rem',
                      color: signoutPalette.labelColor,
                      fontWeight: 600,
                    }}
                  >
                    <span>Déconnexion</span>
                    <span
                      style={{
                        color: signoutPalette.percentColor,
                        fontWeight: 800,
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {Math.round(signOutProgress)}%
                    </span>
                  </div>
                </div>
              </div>
            </motion.div>
          );
        })()}
      </AnimatePresence>
    </>
  );
}
