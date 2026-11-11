import { useEffect, useId, useRef, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { cx } from './cx';

const linkClasses = ({ isActive }) =>
  cx(
    'border px-3 py-1.5 font-display text-sm active:bg-system/16',
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold',
    isActive
      ? 'border-system/55 bg-system/8 text-system text-shadow-glow'
      : 'border-transparent text-mist hover:border-system/16 hover:text-frost',
  );

/**
 * Sticky top bar: brand on the left, links and actions on the right.
 * Below 1280px (xl) the links and actions move into a panel behind a "Menu" button,
 * because the app's 9 links don't fit on one line on smaller screens.
 * @param {string} brand
 * @param {string} [brandTo] Route the brand links to.
 * @param {{to: string, label: string}[]} links The current one is marked automatically.
 * @param {React.ReactNode} [actions] E.g. a "Log out" button.
 */
export function TopBar({ brand, brandTo = '/', links, actions }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const menuButton = useRef(null);

  // Escape closes the menu and puts focus back on the Menu button.
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
        menuButton.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const close = () => setOpen(false);

  const navLinks = (onNavigate) =>
    links.map(({ to, label }) => (
      <NavLink key={to} to={to} end={to === '/'} className={linkClasses} onClick={onNavigate}>
        {label}
      </NavLink>
    ));

  return (
    <header className="sticky top-0 z-30 border-b border-system/16 bg-void/80 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center gap-x-6 gap-y-3 px-4 py-3 sm:px-8">
        <Link
          to={brandTo}
          className="flex items-center gap-2.5 font-display text-lg font-bold text-frost focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold"
        >
          <span aria-hidden="true" className="size-2.5 rotate-45 border-2 border-system shadow-glow" />
          {brand}
        </Link>

        <nav aria-label="Main" className="ml-auto hidden flex-wrap gap-1 xl:flex">
          {navLinks()}
        </nav>
        {actions && <div className="hidden items-center gap-2 xl:flex">{actions}</div>}

        <button
          ref={menuButton}
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((o) => !o)}
          className={cx(
            'ml-auto cursor-pointer border px-3 py-1.5 font-display text-sm xl:hidden',
            'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold',
            open ? 'border-system/55 text-system' : 'border-system/16 text-mist hover:text-frost',
          )}
        >
          {open ? 'Close' : 'Menu'}
        </button>
      </div>

      {open && (
        <div id={panelId} className="border-t border-system/16 bg-glass/95 xl:hidden">
          <nav aria-label="Main" className="mx-auto grid max-w-6xl gap-1 px-4 py-3 sm:px-8">
            {navLinks(close)}
          </nav>
          {actions && (
            <div className="mx-auto flex max-w-6xl gap-2 px-4 pb-4 sm:px-8" onClick={close}>
              {actions}
            </div>
          )}
        </div>
      )}
    </header>
  );
}
