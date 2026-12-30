import { expect, it } from 'vitest';
import { createBookmark } from './review';

it('keeps only the review positions in this flow and forgets them on exit', () => {
  const bookmark = createBookmark();
  const target = { positions: [2, 8, 15, 23], index: 8 };
  bookmark.mark(target);
  expect(bookmark.read()).toEqual(target);
  expect(createBookmark().read()).toBeUndefined();
  bookmark.clear();
  expect(bookmark.read()).toBeUndefined();
});
