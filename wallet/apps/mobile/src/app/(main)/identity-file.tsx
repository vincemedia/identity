import { msg, displayDate, quantity } from '../../i18n/format';
import { View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { usePrivateScreen } from '@/backup/usePrivateScreen';
import { shortSerial } from '@/certificate/display';
import { Details } from '@/components/Section';
import { Group } from '@/components/Group';
import { IdCard, KeyRound, ShieldCheck, Smartphone } from '@/components/icons';
import { Body, Button } from '@/components/ui';
import { unlockMessage } from '@/onboarding/restore';
import { useBackedUp } from '@/platform/backupGate';
import { exportIdentity, inspectIdentity, previewAfterRestore, restoreIdentity } from '@/platform/identityBackup';
import { chooseIdentityFile, fileMessage, saveIdentityFile, takeFile } from '@/recovery/filePicker';
import { IdentityFileError, type FileSummary } from '@/recovery/identityFile';
import { rememberCopy } from '@/platform/identityIntent';
import type { Review } from '@/recovery/identityRecords';
import { maskKey } from '@/settings/content';
import { RecoveryArt } from '@/recovery/RecoveryArt';
import { fileInfo } from '@/recovery/topics';
import { Choice, RecoveryPage, Tip } from '@/recovery/RecoveryUI';

type Selection = { raw: string; summary?: FileSummary & { review?: Review }; exporting?: boolean };

export default function IdentityFile() {
  const backedUp = useBackedUp();
  const [file, select] = useState<Selection>();
  const [message, setMessage] = useState<string>();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const focused = useRef(false);
  const session = usePrivateScreen(() => {
    select(current => current && !current.exporting ? { raw: current.raw } : undefined);
    setError(undefined);
    setMessage(undefined);
  });
  useFocusEffect(useCallback(() => {
    focused.current = true;
    const raw = takeFile();
    if (raw) {
      const active = session();
      select({ raw });
      setBusy(true);
      running.current = true;
      void previewAfterRestore(raw).then(summary => {
        if (active()) select({ raw, summary });
      }, e => {
        if (active()) setError(e instanceof IdentityFileError ? fileMessage(e) : msg("We couldn’t reopen the file. Unlock to check it again."));
      }).finally(() => { running.current = false; setBusy(false); });
    }
    return () => { focused.current = false; select(undefined); };
  }, [session]));

  async function run(action: 'export' | 'pick' | 'save' | 'inspect' | 'import') {
    if (running.current || !backedUp) return;
    running.current = true;
    const active = session();
    setBusy(true);
    setError(undefined);
    setMessage(undefined);
    try {
      if (action === 'pick') {
        const raw = await chooseIdentityFile();
        if (focused.current && raw) select({ raw });
      } else if (action === 'export') {
        const next = await exportIdentity(active);
        if (active()) select({ ...next, exporting: true });
      } else if (file && action === 'save' && file.exporting) {
        const name = await saveIdentityFile(file.raw);
        if (file.summary) await rememberCopy(file.summary);
        if (focused.current) {
          select(undefined);
          setMessage((file.summary?.pending ? msg("Partial backup saved and checked. ") : msg("Saved and checked ")) + name + msg(". Keep the file separate from your words."));
        }
      } else if (file && !file.exporting && action === 'inspect') {
        const summary = await inspectIdentity(file.raw, active);
        if (active()) select({ ...file, summary });
      } else if (file?.summary?.review && !file.exporting && action === 'import') {
        await restoreIdentity(file.raw, file.summary.review, active);
        if (active()) {
          select(undefined);
          router.replace('/recovery-progress');
        }
      }
    } catch (e) {
      if (!focused.current) return;
      if (e instanceof IdentityFileError && e.reason === 'review' && file) select({ raw: file.raw });
      if (action === 'save') setError(msg("Save wasn’t confirmed. Check the folder or choose another location."));
      else if (action === 'pick' || e instanceof IdentityFileError) setError(fileMessage(e));
      else if (active()) setError(e instanceof Error && e.name === 'DidHistoryPending'
        ? fileMessage(new IdentityFileError('history')) : unlockMessage(e));
    } finally { running.current = false; setBusy(false); }
  }

  const summary = file?.summary;
  const review = summary?.review;
  const changes = review && (review.added || review.addsId || review.repairs || review.removals);
  const missing = summary?.missingCards?.length ?? 0;
  const openRequest = (summary?.pending ?? 0) > missing + Number(!!summary?.unfinishedDid);
  const keeping = review?.heldRemovals?.length;
  const confirmLabel = keeping ? review.reconciled ? msg("Keep cards and resolve request") : changes ? msg("Keep cards and restore") : msg("Keep cards on this phone")
    : review?.reconciled ? msg("Resolve request and restore")
    : review?.skipped && changes ? msg("Restore remaining records")
    : review?.addsId ? msg("Restore identity records") : review?.repairs ? msg("Restore and repair records")
      : review?.added ? msg("Add missing records") : review?.removals ? msg("Keep removal history") : msg("Confirm records");
  return (
    <RecoveryPage title={file?.exporting ? msg("Save this copy") : summary ? msg("Review your records") : msg("Encrypted identity file")}
      info={fileInfo}
      art={!file && !busy && !message && !error && <RecoveryArt scene="file" />}
      body={review ? msg("Cards · {added} to add · {kept} already here · {skipped} to skip", { added: String(review.added), kept: String(review.kept), skipped: String(review.skipped) })
        : file ? summary ? msg("This file matches your wallet. Check the date and contents.")
        : busy ? msg("Checking your file…") : msg("Unlock to check this file. Assert remembers ID and request numbers to avoid duplicates, even if you leave.")
        : msg("Save your ID and certificates. You’ll need your 24 words to open this file on a new phone.")}>
      {summary && <View className="rounded-3xl bg-card p-5">
        <Tip icon={ShieldCheck} title={msg("Created {displayDate}", { displayDate: String(displayDate(summary.created, 'both')) })}
          body={quantity(summary.count, "{count} signed certificate", "{count} signed certificates") +
            (summary.networkId ? msg(" · Digital ID record") : '') + (summary.localId ? msg(" · Local ID") : '')} />
        <Body tone="muted">{msg("Wallet {maskKey}", { maskKey: String(maskKey(summary.subject)) })}</Body>
        {!!summary.removed && <Body>{quantity(summary.removed, "Removal history for {count} certificate", "Removal history for {count} certificates")}</Body>}
      </View>}
      {!!(summary?.pending || review?.paused) && <Tip icon={IdCard} title={msg("Partial backup")}
        body={summary?.unfinishedDid || review?.unfinishedDid ? msg("Your signed ID is missing. Keep your old phone. Open the file with your finished ID before making another one.")
          : openRequest || review?.paused ? msg("Keep your original phone. Check the original request with your issuer before trying again.")
            : msg("You can keep the available records and add the missing certificates later.")} />}
      {!!missing && <Body>{quantity(missing, "{count} certificate is missing from this copy.", "{count} certificates are missing from this copy.")}</Body>}
      {!!keeping && <View className="gap-2 rounded-2xl bg-warning/15 p-4">
        <Body>{msg("These cards are on this phone, but a backup marks them as removed.")}</Body>
        {review.heldRemovals.map(card => <Body key={card.serial}>
          {shortSerial(card.serial)} · {card.issuer ? msg("Issuer {maskKey}", { maskKey: String(maskKey(card.issuer)) }) : msg("Self-signed")}
        </Body>)}
        <Body>{msg("Keep these cards here to continue. Leave without adding if you’re unsure.")}</Body>
      </View>}
      {!!review?.reconciled && <Tip icon={ShieldCheck} title={msg("Original certificate found")}
        body={msg("The issuer used the same passport and ID for another request. Restoring stops the retry. Its details stay encrypted on this phone.")} />}
      {review && <View className="gap-2">
        {!!review.additions?.length && <Details icon={IdCard} title={msg("Cards to add")}>
          {review.additions.map(card => <Body key={card.serial}>
            {card.issuer ? msg("Passport · Issuer {maskKey}", { maskKey: String(maskKey(card.issuer)) }) : msg("Self-signed passport")} · {shortSerial(card.serial)}
          </Body>)}
        </Details>}
        {!!review.added && <Body tone="muted">{msg("Check for cards you removed after saving this file.")}</Body>}
        {!!review.skipped && <Body>{quantity(review.skipped, "{count} previously removed certificate will stay removed.", "{count} previously removed certificates will stay removed.")}</Body>}
        {!!review.removals && <Body>{quantity(review.removals, "{count} removal will carry over.", "{count} removals will carry over.")} {msg("No cards will be deleted.")}</Body>}
        {review.addsId ? <Body>{msg("Your digital ID is in this file.")}</Body>
          : !!review.repairs && !review.reconciled && <Body>{msg("Restore missing ID details or request records from this file.")}</Body>}
        {!review.matchesCurrent && !review.skipped && !changes && !review.paused && !summary?.pending &&
          <Body>{msg("This file leaves out some records on this phone. Keep your latest complete backup.")}</Body>}
        {!!summary?.requestKeys?.length && <Body>{msg("Assert keeps request numbers even if you leave.")}</Body>}
        {!keeping && <Body tone="muted">{msg("Your existing cards stay on this phone.")}</Body>}
      </View>}
      {file?.exporting && <Body>{msg("Choose a private folder just for this copy. Your phone may grant Assert access to the whole folder.")}</Body>}
      {message && <Body>{message}</Body>}
      {error && <Body tone="error">{error}</Body>}
      {!file && backedUp && !busy && <Group>
        <Choice icon={IdCard} title={msg("Create encrypted file")} detail={msg("Check the copy before saving")} onPress={() => void run('export')} />
        <Choice icon={ShieldCheck} title={msg("Automatic copies")} detail={msg("Save changes to a folder you choose")} onPress={() => router.push('/automatic-copies')} />
        <Choice icon={Smartphone} title={msg("Open a file")} detail={msg("Check a backup or restore records")} onPress={() => void run('pick')} />
      </Group>}
      {!review && <Tip icon={KeyRound} title={msg("Keep the file private")}
        info={{ title: msg("Where should I save it?"), body: msg("Pick a private place you can reach even if you lose this phone. Keep your words on paper somewhere else. Never send them with the file.") }}
        body={msg("Anyone with the file and your words can read it. Keep them separate.")} />}
      {backedUp === false ? <Button label={msg("Save my 24 words")} onPress={() => router.push('/backup')} /> :
        (file || busy) && <Button busy={busy} disabled={!backedUp}
          label={file?.exporting ? msg("Choose a folder") : review ? confirmLabel : msg("Unlock to check file")}
          onPress={() => void run(file?.exporting ? 'save' : summary ? 'import' : 'inspect')} />}
      {file && <Button variant="secondary" disabled={busy} label={summary && !file.exporting ? msg("Leave without adding") : msg("Cancel")}
        onPress={() => { select(undefined); setError(undefined); }} />}
    </RecoveryPage>
  );
}
