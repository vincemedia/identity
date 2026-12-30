import { msg } from '../i18n/format';
import { File, Paths } from 'expo-file-system';
import { isAvailableAsync, shareAsync } from 'expo-sharing';
import { exportIdentity } from '../platform/identityBackup';
import { backupName } from './filePicker';

// Share only an authenticated, current encrypted export. A system share sheet
// can be cancelled and never counts as a verified copy or a completed move.
export async function sendCopy(expected: string, active: () => boolean) {
  if (!active() || !await isAvailableAsync() || !active()) throw new Error('Sharing unavailable');
  const { raw, summary } = await exportIdentity(active);
  if (!active() || summary.digest !== expected || summary.pending || summary.unfinishedDid || summary.missingCards?.length) {
    throw new Error('Review current records');
  }
  const file = new File(Paths.cache, backupName(raw));
  file.create();
  try {
    file.write(raw);
    if (!active()) return;
    await shareAsync(file.uri, { dialogTitle: msg("Send encrypted identity file"), mimeType: 'application/octet-stream', UTI: 'public.data' });
  } finally {
    if (file.exists) file.delete();
  }
}
