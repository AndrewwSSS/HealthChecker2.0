import { useEffect, useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

const RESTORE_TIMEOUT_MS = 3000;
const USER_INPUT = ['wheel', 'touchstart', 'pointerdown', 'keydown'];

/**
 * Opens a page from a link at its top; Back and Forward return to the earlier scroll position.
 * React Router's <ScrollRestoration> needs a data router, and it doesn't wait for the page's data.
 */
export default function ScrollManager() {
  const { key, pathname } = useLocation();
  const navigationType = useNavigationType();
  const positions = useRef(new Map()); // history entry -> scroll position
  const current = useRef({ key, pathname });
  const restoring = useRef(false);

  useEffect(() => {
    const save = () => {
      if (!restoring.current) positions.current.set(current.current.key, window.scrollY);
    };
    const setManual = () => { window.history.scrollRestoration = 'manual'; };
    // After a reload there are no saved positions, so the browser restores the scroll itself.
    const setAuto = () => { window.history.scrollRestoration = 'auto'; };

    setManual();
    window.addEventListener('scroll', save, { passive: true });
    window.addEventListener('pageshow', setManual);
    window.addEventListener('pagehide', setAuto);
    return () => {
      setAuto();
      window.removeEventListener('scroll', save);
      window.removeEventListener('pageshow', setManual);
      window.removeEventListener('pagehide', setAuto);
    };
  }, []);

  useLayoutEffect(() => {
    const previous = current.current;
    current.current = { key, pathname };
    if (previous.key === key) return undefined;
    // The same page only changed its history entry, e.g. to clear its state.
    if (navigationType === 'REPLACE' && previous.pathname === pathname) return undefined;

    const target = navigationType === 'POP' ? positions.current.get(key) ?? 0 : 0;
    window.scrollTo(0, target);
    if (window.scrollY >= target - 1) return undefined;

    // The page is still too short: try again each time its data makes it taller.
    restoring.current = true;
    const observer = new ResizeObserver(() => {
      window.scrollTo(0, target);
      if (window.scrollY >= target - 1) stop();
    });
    const timer = setTimeout(stop, RESTORE_TIMEOUT_MS);
    function stop() {
      restoring.current = false;
      observer.disconnect();
      clearTimeout(timer);
      USER_INPUT.forEach((type) => window.removeEventListener(type, stop));
    }
    USER_INPUT.forEach((type) => window.addEventListener(type, stop, { passive: true }));
    observer.observe(document.body);
    return stop;
  }, [key, pathname, navigationType]);

  return null;
}
