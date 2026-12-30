import { msg, displayDate } from '../i18n/format';
import { activeGeneration } from '@/platform/keyVault';
import { currentRecords } from '@/platform/identityBackup';
import { identityIntent, lastCopy, lastInspection, lastQuiz, lastWords, savedFolder } from '@/platform/identityIntent';
import { withWalletSession } from '@/platform/wallet';
import { recordDigest } from '@/recovery/identityFile';

export async function readProgress() {
  return withWalletSession(async wallet => {
    const subject = (await wallet.getPublicKey({ identityKey: true })).publicKey;
    const resume = !!await identityIntent(subject);
    try {
      const { records, localId, did, unreviewedRemovals } = await currentRecords(wallet);
      const copy = await lastCopy(subject);
      const opened = await lastInspection(subject);
      const fileCheck = opened?.digest === recordDigest(records) ? opened.checked : undefined;
      const words = await lastWords(subject);
      const quiz = await lastQuiz(subject);
      const folder = await savedFolder(subject);
      const missing = records.missingCards?.length ?? 0;
      const unresolved = records.unfinishedDid || !!records.pending?.length;
      const partial = unresolved || missing > 0;
      const expected = recordDigest(records);
      let backup = msg("Save or check a file");
      if (unreviewedRemovals.length) backup = msg("Review removed cards");
      else if (partial) backup = msg("Incomplete");
      else if (copy) backup = copy.digest === expected
        ? fileCheck ? msg("Matches · Opened {displayDate}", { displayDate: String(displayDate(fileCheck)) }) : msg("Saved · Try opening your file") : msg("Update needed");
      else if (!did && !records.certificates.length && !records.removed?.length) backup = msg("No records on this phone");
      else if (opened) backup = msg("Checked file differs · Review records");
      const canExport = !!(did || records.certificates.length || records.removed?.length);
      const folderFailed = !!folder && (folder.generation !== await activeGeneration() || folder.digest !== expected);
      const issued = records.certificates.filter(c => c.certifier !== subject).map(c => c.serialNumber);
      return { resume, backup, details: {
        words, quiz, issued, auto: !!folder, folderFailed, complete: !partial && !unreviewedRemovals.length,
        matches: copy?.digest === expected, fileCheck,
        missing, expected, unresolved, localId, networkId: !!did, count: records.certificates.length,
        canExport,
      } };
    } catch { return { resume, backup: msg("Records need a check") }; }
  });
}
