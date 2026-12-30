import { expect, it } from 'vitest';
import { displayDate, locale, msg, quantity } from './format';
import { localDay } from './index';

it('keeps English as the only active locale and treats user input as data', () => {
  expect(locale).toBe('en');
  expect(msg('Card {code} at {host}', { host: '{code} $&', code: '00000A' })).toBe('Card 00000A at {code} $&');
  expect(quantity(1, '{count} card', '{count} cards')).toBe('1 card');
  expect(quantity(0, '{count} card', '{count} cards')).toBe('0 cards');
});

it('formats calendar days separately from local timestamps', () => {
  expect(localDay('2033-01-02', null)).toBe('Jan 2, 2033');
  expect(displayDate(new Date(2033, 0, 2, 23, 55))).toBe('Jan 2, 2033');
  expect(displayDate(NaN)).toBe('—');
});
