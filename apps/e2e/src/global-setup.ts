import { destroy, start } from './stack.ts';

/** Starts the real image on an empty volume, and returns the function that removes everything. */
export default function globalSetup(): () => void {
  // An interrupted run can leave data behind.
  destroy();
  try {
    start();
  } catch (error) {
    destroy();
    throw error;
  }
  return destroy;
}
