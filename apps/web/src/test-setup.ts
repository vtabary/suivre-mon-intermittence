import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// jsdom has no media queries: the system theme is light in tests.
window.matchMedia = (media) =>
  Object.assign(new EventTarget(), {
    media,
    matches: false,
    onchange: null,
    addListener: () => undefined,
    removeListener: () => undefined,
  });
window.scrollTo = () => undefined;

afterEach(cleanup);
