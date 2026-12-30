export const safetyKey = 'assert.safety.v1';
export type SafetyProgress = { phone: boolean[]; signIns: number[][]; cards: number[][] };
export const emptySafety = (): SafetyProgress => ({
  phone: [false, false, false, false], signIns: [[0, 0, 0]], cards: [[0, 0]],
});
export const maxRows = 20;

// Only anonymous check marks. No names, identifiers, times or free text.
export function readSafety(raw: string | null): SafetyProgress {
  const clean = emptySafety();
  if (!raw) return clean;
  const data = JSON.parse(raw);
  for (const kind of ['signIns', 'cards'] as const) {
    const rows = data?.[kind];
    if (!Array.isArray(rows) || !rows.length || rows.length > maxRows ||
      !rows.every(row => Array.isArray(row) && row.length === clean[kind][0]!.length &&
        row.every(value => [0, 1, 2].includes(value)))) throw new Error('Invalid checklist');
    clean[kind] = rows;
  }
  if (!Array.isArray(data.phone) || data.phone.length !== clean.phone.length ||
    !data.phone.every((value: unknown) => typeof value === 'boolean')) throw new Error('Invalid checklist');
  clean.phone = data.phone;
  return clean;
}
export function encodeSafety(value: SafetyProgress) {
  const raw = JSON.stringify(readSafety(JSON.stringify(value)));
  return raw === JSON.stringify(emptySafety()) ? null : raw;
}
