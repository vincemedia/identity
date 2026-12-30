import { expect, it } from 'vitest';
import { movePlan } from './migration';

const complete = { backup: '', resume: false, details: {
  canExport: true, words: Date.now(), complete: true, issued: [], auto: false, folderFailed: false,
  matches: true, fileCheck: undefined, missing: 0, expected: '', unresolved: false, localId: false,
  networkId: false, count: 1, quiz: 0,
} };

it('requires a current full check for guided export, including after a quick check', () => {
  expect(movePlan(complete, 'unchecked')).toBe('save');
  expect(movePlan({ ...complete, details: { ...complete.details, words: 0 } }, 'quiz')).toBe('check');
  expect(movePlan(complete, 'restored')).toBe('send');
  expect(movePlan({ ...complete, details: { ...complete.details, canExport: false } }, 'quiz')).toBe('wordsOnly');
});
it('does not invite a move from a partial wallet', () => {
  expect(movePlan({ backup: '', resume: false }, 'quiz')).toBe('resolve');
  expect(movePlan({ ...complete, resume: true }, 'restored')).toBe('resolve');
  expect(movePlan({ ...complete, details: { ...complete.details, complete: false } }, 'restored')).toBe('resolve');
});
