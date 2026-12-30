import { msg } from '../i18n/format';
import { activeDidStorage, withWalletSession } from '@/platform/wallet';

const key = 'assert.sharing.v1';
export const labels = {
  age: msg("Practice · Age only"),
  extra: msg("Practice · Age and nationality"),
  declined: msg("Practice · Declined"),
  approved: msg("Card check approved"),
  uncertain: msg("Card check · Delivery unknown"),
  refused: msg("Card check declined"),
  received: msg("Card status confirmed by issuer"),
};
export type Decision = keyof typeof labels;
type Receipt = { at: number; decision: Decision; code?: string };

// Never store QR codes, card numbers, passport fields or the two wallet keys here.
export function history(change?: 'clear' | { decision: Decision; id?: string }) {
  return withWalletSession(async () => {
    const db = await activeDidStorage();
    return db.transaction(async trx => {
      const entries: Receipt[] = change === 'clear' ? [] : JSON.parse(await db.getKeyValue(key, trx) || '[]');
      if (change && change !== 'clear') {
        entries.unshift({ at: Date.now(), decision: change.decision, code: change.id?.slice(0, 8) });
        entries.splice(20);
      }
      if (change) await db.setKeyValue(key, JSON.stringify(entries), trx);
      return entries;
    });
  });
}
