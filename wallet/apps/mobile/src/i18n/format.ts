/** English source messages double as stable lookup keys. No locale is
 * selected from the device until that translation has been reviewed. */
export const locale = 'en';
type Values = Readonly<Record<string, string | number>>;
// Locale selection is fixed for the lifetime of this app process, including
// module-level labels. English is the built-in source, with no second bundle.
const catalogs = { en: new Map<string, string>() } as const;
const translations: ReadonlyMap<string, string> = catalogs[locale];

export function msg(source: string, values?: Values) {
  const pattern = translations.get(source) ?? source;
  if (!values) return pattern;
  return pattern.replace(/\{(\w+)\}/g, (original, name: string) => {
    const value = values[name];
    if (typeof value === 'number') return new Intl.NumberFormat(locale).format(value);
    return typeof value === 'string' ? value : original;
  });
}

export function quantity(count: number, one: string, other: string) {
  const category = typeof Intl.PluralRules === 'function' ? new Intl.PluralRules(locale).select(count) : count === 1 ? 'one' : 'other';
  return msg(category === 'one' ? one : other, { count });
}

export function displayDate(value: number | Date, kind: 'date' | 'time' | 'both' = 'date') {
  if (!Number.isFinite(Number(value))) return '—';
  return new Intl.DateTimeFormat(locale, {
    ...(kind === 'time' ? {} : { year: 'numeric', month: 'short', day: 'numeric' }),
    ...(kind === 'date' ? {} : { hour: 'numeric', minute: '2-digit' }),
  }).format(value);
}
