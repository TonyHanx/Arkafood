import { Link, useLocation } from 'react-router';

import { currentOf, NAV_ITEMS } from './navigation';

const LINK_BASE =
  'relative flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs ' +
  'lg:min-h-11 lg:flex-row lg:justify-start lg:gap-3 lg:rounded-lg lg:px-3 lg:text-base';

// Bold text marks the active item, so color is never the only cue. The gold bar only
// reinforces it: gold on light backgrounds is below the 3:1 WCAG asks of graphics.
const LINK_ACTIVE =
  'font-bold text-primary lg:bg-bg ' +
  'before:absolute before:top-0 before:left-1/2 before:h-1 before:w-8 before:-translate-x-1/2 ' +
  'before:rounded-b-full before:bg-accent ' +
  'lg:before:top-2 lg:before:bottom-2 lg:before:left-0 lg:before:h-auto lg:before:w-1 ' +
  'lg:before:translate-x-0 lg:before:rounded-b-none lg:before:rounded-r-full';

const LINK_IDLE = 'font-medium text-ink-soft hover:text-ink';

export function NavegacionPrincipal() {
  const { pathname } = useLocation();

  return (
    <nav
      aria-label="Principal"
      className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:sticky lg:top-0 lg:bottom-auto lg:h-dvh lg:w-60 lg:shrink-0 lg:border-t-0 lg:border-r lg:px-4 lg:py-8"
    >
      <p className="headline hidden px-3 pb-8 text-xl text-primary lg:block">ArkaFood</p>
      <ul className="grid grid-cols-4 lg:flex lg:flex-col lg:gap-1">
        {NAV_ITEMS.map((item) => {
          const current = currentOf(item, pathname);
          const { to, label, Icon } = item;
          return (
            <li key={to}>
              <Link
                to={to}
                aria-current={current}
                className={`${LINK_BASE} ${current ? LINK_ACTIVE : LINK_IDLE}`}
              >
                <Icon className="size-6 shrink-0" />
                <span>{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
