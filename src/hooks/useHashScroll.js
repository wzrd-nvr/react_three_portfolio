import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

const RETRY_MS = 100;
const MAX_RETRIES = 30;

// React Router leaves hash links to the app. Targets on lazily loaded or data-driven pages can
// appear after the route renders, so this retries briefly. scrollIntoView also scrolls nested
// containers, which /about needs: that page scrolls inside its own section, not the window.
const useHashScroll = (reducedMotion) => {
  const { hash, key } = useLocation();

  useEffect(() => {
    const id = decodeURIComponent(hash.slice(1));
    if (!id) return undefined;
    let tries = 0;
    let timer;
    const attempt = () => {
      const target = document.getElementById(id);
      if (target) {
        target.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
        return;
      }
      tries += 1;
      if (tries < MAX_RETRIES) timer = setTimeout(attempt, RETRY_MS);
    };
    attempt();
    return () => clearTimeout(timer);
    // Keyed per navigation, so selecting the same section twice scrolls again.
  }, [hash, key, reducedMotion]);
};

export default useHashScroll;
