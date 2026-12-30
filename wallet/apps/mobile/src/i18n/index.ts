import { locale } from './format';
import { en } from './en';
export { signInHelp } from './en';

export const messages: typeof en = en;
export function searchHelp(query: string) {
  const words = query.trim().toLocaleLowerCase(locale).split(/\s+/);
  return messages.topics.filter(topic => {
    const text = topic.join(' ').toLocaleLowerCase(locale);
    return words.every(word => text.includes(word));
  });
}

/** Passport dates are calendar days, never instants in the user's time zone. */
export function localDay(iso: string, fallback: string | null, language: string = locale) {
  try {
    return new Intl.DateTimeFormat(language, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
      .format(new Date(iso + 'T00:00:00Z'));
  } catch { return fallback; }
}
