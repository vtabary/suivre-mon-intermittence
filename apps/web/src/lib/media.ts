import { useSyncExternalStore } from 'react';

const wideScreen = matchMedia('(min-width: 48rem)');

const subscribe = (onChange: () => void) => {
  wideScreen.addEventListener('change', onChange);
  return () => {
    wideScreen.removeEventListener('change', onChange);
  };
};

/** Tells whether the screen reaches the `md` breakpoint, from which the menu is on the side. */
export const useWideScreen = () => useSyncExternalStore(subscribe, () => wideScreen.matches);
