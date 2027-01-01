import { Link, NavLink, useLocation } from 'react-router-dom';
import { cx } from './cx';

const focusRing = 'focus-visible:outline-2 focus-visible:outline-gold';

const isInside = (pathname, to) => pathname === to || (to !== '/' && pathname.startsWith(`${to}/`));

/**
 * App navigation: brand and actions in a bar at the top, and the page groups.
 * From 768px (md) the groups are in the bar, which stays on screen. On phones they are a bar at the
 * bottom of the screen, so the page needs about 6rem of space at its end.
 * A group with several pages shows them in a second row under the bar.
 * @param {string} brand
 * @param {string} [brandTo] Route the brand links to.
 * @param {{label: string, icon: string, links: {to: string, label: string}[]}[]} groups
 *   A group opens its first link. icon is an SVG path in a 24 x 24 box, shown on phones and from 1024px (lg).
 * @param {React.ReactNode} [actions] E.g. a "Log out" button.
 */
export function TopBar({ brand, brandTo = '/', groups, actions }) {
  const { pathname } = useLocation();
  const current = groups.find((g) => g.links.some((l) => isInside(pathname, l.to)));

  return (
    // No blur on phones: it would make the fixed bottom bar stick to the header instead of the screen.
    <header className="border-b border-system/16 bg-void/80 md:sticky md:top-0 md:z-30 md:backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center gap-x-6 px-4 py-3 sm:px-8">
        <Link
          to={brandTo}
          className={cx('flex items-center gap-2.5 font-display text-lg font-bold text-frost focus-visible:outline-offset-4', focusRing)}
        >
          <span aria-hidden="true" className="size-2.5 rotate-45 border-2 border-system shadow-glow" />
          {brand}
        </Link>

        <nav
          aria-label="Main"
          className={cx(
            'max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:z-30 max-md:border-t max-md:border-system/16 max-md:bg-glass',
            'md:ml-auto',
          )}
        >
          <ul className="grid auto-cols-fr grid-flow-col md:flex md:gap-1">
            {groups.map((g) => {
              const active = g === current;
              const to = g.links[0].to;
              return (
                <li key={g.label}>
                  <Link
                    to={to}
                    // "page" when this link is the open page, "true" when the page is another one of the group.
                    aria-current={active ? (isInside(pathname, to) ? 'page' : 'true') : undefined}
                    className={cx(
                      'font-display active:bg-system/16',
                      'max-md:grid max-md:min-h-15 max-md:content-center max-md:justify-items-center max-md:gap-1 max-md:border-t-2 max-md:text-xs',
                      'focus-visible:-outline-offset-2 md:flex md:items-center md:gap-2 md:border md:px-3 md:py-1.5 md:text-sm md:focus-visible:outline-offset-2',
                      focusRing,
                      active
                        ? 'border-system bg-system/8 text-system md:border-system/55'
                        : 'border-transparent text-mist hover:text-frost md:hover:border-system/16',
                    )}
                  >
                    <svg
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                      className="size-5 flex-none md:max-lg:hidden lg:size-4.5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.75"
                      strokeLinecap="square"
                    >
                      <path d={g.icon} />
                    </svg>
                    {g.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {actions && <div className="flex items-center gap-2 max-md:ml-auto">{actions}</div>}
      </div>

      {current?.links.length > 1 && (
        <nav aria-label={current.label} className="border-t border-system/16">
          <ul className="mx-auto flex max-w-6xl gap-6 px-4 sm:px-8">
            {current.links.map(({ to, label }) => (
              <li key={to}>
                <NavLink
                  to={to}
                  className={({ isActive }) => cx(
                    'flex min-h-11 items-center border-b-2 font-display text-sm focus-visible:-outline-offset-2 active:bg-system/16',
                    focusRing,
                    isActive ? 'border-system text-system' : 'border-transparent text-mist hover:border-system/16 hover:text-frost',
                  )}
                >
                  {label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </header>
  );
}
