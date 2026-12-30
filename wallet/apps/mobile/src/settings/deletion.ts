import { msg } from '../i18n/format';
import type { BackupStatus } from '../platform/backupGate';

export type DeleteStep = 'prepare' | 'review' | 'incomplete';

export function deletionPlan(step: DeleteStep, backup: BackupStatus | null, acknowledged: boolean) {
  const needsWarning = backup === 'unchecked' || backup === 'restored';
  const ready = backup !== null;
  return {
    message: backup === null ? msg("Checking your backup…")
      : backup === 'unchecked' ? msg("Save your 24 words first. Without them, you could lose access to your wallet for good.")
      : backup === 'restored' ? msg("Restoring your wallet didn’t check your paper copy. Check your 24 words before you delete.")
      : msg("Keep your 24 words and a recent ID file in separate safe places."),
    words: backup === 'unchecked' ? { label: msg("Save 24 words"), route: '/backup' as const }
      : { label: msg("Check 24 words"), route: '/check-backup' as const },
    showRisk: step === 'review' && needsWarning,
    canDelete: step === 'incomplete' || (step === 'review' && ready && (!needsWarning || acknowledged)),
  };
}
