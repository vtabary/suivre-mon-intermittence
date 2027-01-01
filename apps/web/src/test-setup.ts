import { cleanup, configure } from '@testing-library/react';
import { afterEach } from 'vitest';

// The default, one second, is too short for a page that saves then opens another on a busy machine.
configure({ asyncUtilTimeout: 5000 });

// jsdom has no media queries: in tests, the system theme is light and the screen is wide.
window.matchMedia = (media) =>
  Object.assign(new EventTarget(), {
    media,
    matches: media.startsWith('(min-width'),
    onchange: null,
    addListener: () => undefined,
    removeListener: () => undefined,
  });
// Neither can it measure elements, which the lists and the drawers need of a form.
window.ResizeObserver = class {
  observe = () => undefined;
  unobserve = () => undefined;
  disconnect = () => undefined;
};
window.scrollTo = () => undefined;
// The browser also has these to open a list.
Element.prototype.scrollIntoView = () => undefined;
Element.prototype.hasPointerCapture = () => false;

afterEach(cleanup);
