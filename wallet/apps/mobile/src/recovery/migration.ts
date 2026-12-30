import { due } from './readiness';
import type { readProgress } from './overview';
import type { BackupStatus } from '@/platform/backupGate';

export function movePlan(progress: Awaited<ReturnType<typeof readProgress>>, status: BackupStatus) {
  const current = progress.details;
  if (!current || progress.resume || !current.complete) return 'resolve';
  if (status === 'unchecked') return 'save';
  if (due(current.words)) return 'check';
  return current.canExport ? 'send' : 'wordsOnly';
}
