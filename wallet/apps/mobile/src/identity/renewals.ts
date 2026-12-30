import type { Held } from './home';
import { expiryState, EXPIRY_WARNING_DAYS } from './card';

export function renewalList(cards: Held[], now: Date) {
  return cards.flatMap(item => {
    const status = expiryState(item.card.expires, now);
    return status ? [{ item, status }] : [];
  }).sort((a, b) => a.status.days - b.status.days);
}

// Local calendar dates, including across daylight saving changes. Collapse
// identical dates across credentials and leave room for other OS reminders.
export function reminderDates(expiries: (string | null)[], now: Date) {
  const dates = new Set<number>();
  for (const iso of expiries) {
    if (!iso || !expiryState(iso, now)) continue;
    const date = new Date(iso + 'T09:00:00');
    for (const offset of [EXPIRY_WARNING_DAYS, 30, 7, 0]) {
      const when = new Date(date);
      when.setDate(when.getDate() - offset);
      if (when > now) dates.add(when.getTime());
    }
  }
  return [...dates].sort((a, b) => a - b).slice(0, 48);
}
