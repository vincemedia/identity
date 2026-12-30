import { msg, displayDate, quantity } from '../../i18n/format';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { usePrivateScreen } from '@/backup/usePrivateScreen';
import { shortSerial } from '@/certificate/display';
import { Details } from '@/components/Section';
import { IdCard, TriangleAlert } from '@/components/icons';
import { Body } from '@/components/ui';
import { useBackedUp } from '@/platform/backupGate';
import { rehearseIdentity } from '@/platform/identityBackup';
import { chooseIdentityFile, fileMessage } from '@/recovery/filePicker';
import { RecoveryArt } from '@/recovery/RecoveryArt';
import { RecoveryPage, Tip } from '@/recovery/RecoveryUI';

export default function TestBackup() {
  const backedUp = useBackedUp();
  const [file, select] = useState<string>();
  const [result, show] = useState<Awaited<ReturnType<typeof rehearseIdentity>>>();
  const [error, report] = useState<string>();
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const focused = useRef(false);
  const session = usePrivateScreen(() => { show(undefined); report(undefined); });
  useFocusEffect(useCallback(() => {
    focused.current = true;
    return () => { focused.current = false; select(undefined); };
  }, []));
  async function check() {
    if (running.current) return;
    const active = session();
    running.current = true;
    setBusy(true);
    report(undefined);
    try {
      if (!file) {
        // The system picker may background Assert. Only retain encrypted bytes.
        const raw = await chooseIdentityFile();
        if (focused.current && raw) select(raw);
      } else {
        const summary = await rehearseIdentity(file, active);
        if (active()) { show(summary); select(undefined); }
      }
    } catch (e) {
      if (focused.current && (!file || active())) { report(fileMessage(e)); select(undefined); }
    } finally { running.current = false; setBusy(false); }
  }
  const done = () => router.canGoBack() ? router.back() : router.replace('/recovery-progress');
  if (backedUp === false) return <RecoveryPage title={msg("Save your words first")} body={msg("You’ll need all 24 to open a saved file on a new phone.")}
    primary={{ label: msg("Save my 24 words"), onPress: () => router.push('/backup') }} />;
  if (result) {
    const { review, count } = result;
    const partial = !!(result.pending || review.paused || result.unfinishedDid || review.unfinishedDid || result.missingCards?.length);
    const matches = !partial && review.matchesCurrent && !review.skipped && !review.heldRemovals.length;
    return <RecoveryPage guide title={matches ? msg("Your file matches") : partial ? msg("Some records are missing") : msg("Your file is different")}
      body={matches ? msg("This wallet can open the file. Its records match this phone.") : msg("Keep your old phone and all your files. Review the differences before restoring.")}
      art={matches ? <RecoveryArt scene="ready" /> : undefined}
      primary={{ label: msg("Done"), onPress: done }} secondary={{ label: msg("Try another file"), onPress: () => show(undefined) }}>
      <Tip icon={IdCard} title={quantity(count, "{count} card in this file", "{count} cards in this file")}
        body={msg("Saved {displayDate}", { displayDate: String(displayDate(result.created)) }) + (result.networkId ? msg(" · Digital ID") : result.localId ? msg(" · Local ID") : '')} />
      {!!count && <Details title={msg("Cards in this copy")} icon={IdCard}>
        {result.fileSerials.map(serial => <Body key={serial}>{msg("Passport · {shortSerial}", { shortSerial: String(shortSerial(serial)) })}</Body>)}
      </Details>}
      {!!(review.skipped || review.heldRemovals.length) && <Tip icon={TriangleAlert} title={msg("Check removed cards")} body={msg("Some cards were removed here or in the file. They may not come back.")} />}
      <Body tone="muted">{msg("No records were restored. This test doesn’t check whether an issuer still accepts a card.")}</Body>
    </RecoveryPage>;
  }
  return <RecoveryPage guide art={<RecoveryArt scene="file" />} title={file ? msg("Ready to check") : msg("Try your saved file")}
    body={file ? msg("Unlock to see what’s inside. This won’t change your cards.") : msg("Choose the identity file you’d use on a new phone. A successful check saves the date.")}
    primary={{ label: file ? msg("Unlock and check") : msg("Choose file"), onPress: check, busy, disabled: !backedUp }}
    secondary={{ label: file ? msg("Pick a different file") : msg("Finish without a file"), onPress: file ? () => select(undefined) : done, disabled: busy }}>
    {error && <Body tone="error">{error}</Body>}
  </RecoveryPage>;
}
