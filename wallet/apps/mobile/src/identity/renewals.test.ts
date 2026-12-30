import { expect, it } from 'vitest';
import { reminderDates } from './renewals';
import { isoDate } from './card';

it('groups identical dates at local 9 am across month and daylight saving boundaries', () => {
  const dates = reminderDates([null, '2027-02-29', '2027-05-01', '2027-05-01'], new Date(2027, 0, 1));
  expect(dates.map(ts => isoDate(new Date(ts)))).toEqual(['2027-01-31', '2027-04-01', '2027-04-24', '2027-05-01']);
  expect(dates.every(ts => new Date(ts).getHours() === 9)).toBe(true);
});

it('does not schedule old reminders and limits the queue to the earliest dates', () => {
  expect(reminderDates(['2028-02-29'], new Date(2028, 1, 29, 9))).toEqual([]);
  const dates = reminderDates(Array.from({ length: 60 }, (_, i) => (2030 + i) + '-01-01'), new Date(2028, 2, 1));
  expect(dates).toHaveLength(48);
  expect(isoDate(new Date(dates.at(-1)!))).toBe('2041-01-01');
});
