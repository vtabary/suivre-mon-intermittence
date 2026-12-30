import type { Location } from 'react-router';

/** Lets a page return to the place where another one was left. */
export interface ScrollState {
  /** Given to the page that is opened: scroll key of the one to come back to. */
  openerKey?: string | undefined;
  /** Given back to the first page, which scrolls to where it was. */
  scrollKey?: string | undefined;
}

export const scrollStateOf = ({ state }: Location) => state as ScrollState | null;

/** Name under which the scroll position of a page is kept. */
export const scrollKeyOf = (location: Location) =>
  scrollStateOf(location)?.scrollKey ?? location.key;
