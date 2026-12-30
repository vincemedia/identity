import { msg } from '../i18n/format';
// Preview screens for features that do not exist yet. Plain text only: nothing here is wired to anything.
// Adapted from prototype/components/requests and providers/provider-picker.tsx.

export type PreviewKey = 'providers';

export type Preview = {
  key: PreviewKey;
  title: string;
  summary: string;
  /** Example lines, shown greyed out as a sketch of the future screen. */
  sketch: { heading: string; lines: string[] }[];
};

export const PREVIEWS: readonly Preview[] = [
  {
    key: 'providers',
    title: msg("National eID providers"),
    summary:
      msg("Not available yet. You verify with your country's digital ID or your bank instead of a passport chip. For now, only passports work."),
    sketch: [
      { heading: msg("Find your scheme"), lines: [msg("Search by name or country"), msg("Older names of a scheme find the current one")] },
      { heading: msg("Grouped by kind"), lines: [msg("National eID"), msg("Bank"), msg("Accredited provider")] },
    ],
  },
];

export function previewByKey(key: string): Preview | undefined {
  return PREVIEWS.find(p => p.key === key);
}
