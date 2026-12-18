import { format } from 'date-fns';

/** Jour de l'écran d'événement du profil rose (heure locale de l'appareil). */
export const BIRTHDAY_DATE = '2026-12-05';

/** Clé de session : l'écran ne revient pas tant que la session reste ouverte. */
export const BIRTHDAY_SEEN_KEY = 'birthday-surprise-seen';

/** Paramètre d'URL qui force l'écran en développement : `/?surprise=1` (`/?surprise=0` pour arrêter). */
const PREVIEW_PARAM = 'surprise';
/** L'aperçu est mémorisé pour la session : il survit au passage par /login, qui perd le paramètre d'URL. */
const PREVIEW_KEY = 'birthday-surprise-preview';

export function isBirthdayToday(now: Date = new Date()): boolean {
  return format(now, 'yyyy-MM-dd') === BIRTHDAY_DATE;
}

export function isBirthdayPreview(search: string): boolean {
  if (process.env.NODE_ENV !== 'development') return false;
  const param = new URLSearchParams(search).get(PREVIEW_PARAM);
  try {
    if (param === '1') sessionStorage.setItem(PREVIEW_KEY, '1');
    if (param === '0') sessionStorage.removeItem(PREVIEW_KEY);
    return sessionStorage.getItem(PREVIEW_KEY) === '1';
  } catch {
    return param === '1';
  }
}

function alreadySeenThisSession(): boolean {
  try {
    return sessionStorage.getItem(BIRTHDAY_SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

export function markBirthdaySeen(): void {
  try {
    sessionStorage.setItem(BIRTHDAY_SEEN_KEY, '1');
  } catch {
    // stockage indisponible (navigation privée) : l'écran pourra revenir, sans gravité
  }
}

/**
 * L'écran s'affiche pour le profil rose, le jour J, une fois par connexion.
 * La session est vidée à la déconnexion, donc chaque nouvelle connexion le rejoue.
 */
export function shouldShowBirthdaySurprise(isPinkUser: boolean, now: Date = new Date()): boolean {
  if (typeof window === 'undefined') return false;
  if (isBirthdayPreview(window.location.search)) return true;
  return isPinkUser && isBirthdayToday(now) && !alreadySeenThisSession();
}
