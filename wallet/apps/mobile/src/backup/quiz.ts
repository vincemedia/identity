import { Mnemonic } from '@bsv/sdk';
import { pickConfirmationIndices } from 'identity-core';

// A spot check, never proof that every word was recorded. Retain the requested
// positions on retries, even when the user has to review more than one group.
export const GROUP_SIZE = 6;
export const GROUPS = 4;
export const range = (page: number) => (page * GROUP_SIZE + 1) + '–' + ((page + 1) * GROUP_SIZE);

export type Question = { index: number; choices: [string, string, string]; answer: string };

let english: readonly string[] | null = null;
function wordlist(): readonly string[] {
  english ??= (new Mnemonic().Wordlist as { value: string[] }).value;
  return english;
}

function shuffle<T>(items: T[], rand: () => number): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(rand() * (i + 1)));
    [a[i], a[j]] = [a[j] as T, a[i] as T];
  }
  return a;
}

export function buildQuiz(
  words: readonly string[],
  { rand = Math.random, list = wordlist(), positions = pickConfirmationIndices(rand) }: {
    rand?: () => number; list?: readonly string[]; positions?: number[];
  } = {},
): Question[] {
  if (words.length !== GROUPS * GROUP_SIZE || positions.length !== GROUPS ||
    positions.some((i, group) => !Number.isInteger(i) || Math.floor(i / GROUP_SIZE) !== group)) {
    throw new Error('Invalid recovery check');
  }
  const inPhrase = new Set(words);
  const decoys = list.filter(w => !inPhrase.has(w));
  if (decoys.length < 2) throw new Error('Missing word choices');
  return positions.map(index => {
    const answer = words[index]!;
    const first = Math.min(decoys.length - 1, Math.floor(rand() * decoys.length));
    const second = Math.min(decoys.length - 2, Math.floor(rand() * (decoys.length - 1)));
    const choices = [answer, decoys[first]!, decoys[second >= first ? second + 1 : second]!];
    return { index, answer, choices: shuffle(choices, rand) as Question['choices'] };
  });
}

/**
 * Where a check stands: on a question, failed, or passed. A wrong pick fails the whole attempt
 * rather than leaving the question open: with three choices, letting the user tap until one is
 * right would pass anyone who tries all three, written down or not.
 */
export type CheckState = { step: number; status: 'asking' | 'failed' | 'passed'; wrong: string | null };

export const START: CheckState = { step: 0, status: 'asking', wrong: null };

export function answer(quiz: readonly Question[], state: CheckState, word: string): CheckState {
  if (state.status !== 'asking') return state;
  const q = quiz[state.step];
  if (q === undefined) return state;
  if (word !== q.answer) return { ...state, status: 'failed', wrong: word };
  return state.step < quiz.length - 1 ? { step: state.step + 1, status: 'asking', wrong: null } : { ...state, status: 'passed', wrong: null };
}
