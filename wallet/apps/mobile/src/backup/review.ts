import { createContext } from 'react';

// Only positions survive a pause or the trip back from the check. The layout
// owns this bookmark so closing the flow discards it, even on a different wallet.
export type Review = { positions: number[]; index: number };
export function createBookmark() {
  let current: Review | undefined;
  return {
    read: () => current,
    clear: () => { current = undefined; },
    mark: (target: Review) => { current = target; },
  };
}

export const ReviewContext = createContext<ReturnType<typeof createBookmark> | null>(null);
