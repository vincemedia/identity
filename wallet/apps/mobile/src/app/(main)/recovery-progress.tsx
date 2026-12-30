import { msg, displayDate, quantity } from '../../i18n/format';
import { signInHelp } from '@/i18n';
import { pilotEnabled } from '@/config';
import { shortSerial } from '@/certificate/display';
import { readProgress } from '@/recovery/overview';
import { finishWithAvailableCards } from '@/platform/identityBackup';
import { BackupSummary } from '@/recovery/BackupSummary';
import { advice, due, nextStep } from '@/recovery/readiness';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { View } from 'react-native';
import { BadgeCheck, CircleCheck, IdCard, KeyRound, LifeBuoy, ShieldAlert, ShieldQuestion, Smartphone, TriangleAlert, UsersRound } from '@/components/icons';
import { usePrivateScreen } from '@/backup/usePrivateScreen';
import { Body, Button, Spinner, TextButton } from '@/components/ui';
import { Details } from '@/components/Section';
import { Group } from '@/components/Group';
import { useBackupStatus } from '@/platform/backupGate';
import { backupInfo } from '@/recovery/topics';
import { Choice, RecoveryPage, Tip } from '@/recovery/RecoveryUI';

export default function RecoveryProgress() {
  const [status, setStatus] = useState<Awaited<ReturnType<typeof readProgress>> | 'locked'>();
  const [expanded, expand] = useState(false);
  const [checking, setChecking] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const running = useRef(false);
  const session = usePrivateScreen(() => { setConfirm(false); setError(false); });
  const backup = useBackupStatus();
  const [retry, setRetry] = useState(0);
  useFocusEffect(useCallback(() => {
    let active = true;
    setStatus(undefined);
    setConfirm(false);
    setError(false);
    readProgress().then(value => { if (active) setStatus(value); }, () => { if (active) setStatus('locked'); });
    return () => { active = false; };
    // Refresh on demand as well as when returning from another screen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [retry]));
  const progress = typeof status === 'object' ? status : undefined;
  const checked = progress?.details;
  async function finish() {
    if (!checked?.missing || !confirm || running.current) return;
    const active = session();
    running.current = true;
    setBusy(true);
    setError(false);
    try {
      await finishWithAvailableCards(checked.expected, active);
      if (active()) setRetry(n => n + 1);
    } catch {
      if (active()) setError(true);
    } finally {
      running.current = false;
      setBusy(false);
    }
  }
  const openFile = () => router.push('/identity-file');
  const step = checked && backup && nextStep({ ...checked, status: backup, hasRecords: checked.canExport, resume: !!progress?.resume });
  const action = () => {
    if (step === 'saveWords') router.push('/backup');
    else if (step === 'checkWords' || step === 'current') router.push('/check-backup');
    else if (step === 'checkFile') router.push('/test-backup');
    else if (step === 'folder') router.push('/automatic-copies');
    else openFile();
  };
  return (
    <RecoveryPage title={msg("Recovery")}
      info={backupInfo}
      body={msg("Your words open the wallet. Your file brings back your cards.")}
      primary={step && !progress?.resume && !checked?.missing ? { label: step === 'current' ? msg("Practice recovery") : advice[step], onPress: action } : undefined}>
      {checked && backup && (checked.canExport || progress?.resume || !checked.complete) && <BackupSummary
        ready={step === 'current'} words={backup !== 'unchecked' && !due(checked.words)}
        file={!checked.canExport ? undefined : checked.matches && !due(checked.fileCheck) && checked.complete}
        paused={!!progress?.resume || !checked.complete || checked.folderFailed}
      />}
      {progress?.resume && <Group>
        <Choice icon={TriangleAlert} title={checked?.missing ? msg("Finish restoring your certificates") : msg("Finish restoring your ID")} detail={msg("Open the file you chose during setup to check the records.")} onPress={openFile} />
      </Group>}
      {!!checked?.missing && <View className="gap-3 rounded-3xl bg-card p-5" accessibilityLiveRegion="polite">
        <Body>{quantity(checked.missing, "{count} certificate is still missing.", "{count} certificates are still missing.")}{checked.canExport ? msg(" You can save a partial backup now.") : ''}</Body>
        {confirm ? <>
          <Body>{msg("Clear this reminder? You can add missing cards later. Nothing gets deleted. ID and issuer checks still apply.")}</Body>
          {error && <Body tone="error">{msg("Couldn’t confirm this change. Check your records again and unlock to retry.")}</Body>}
          <Button label={checked.count ? msg("Keep these certificates") : msg("Clear certificate reminder")} busy={busy} onPress={() => void finish()} />
          <Button label={msg("Keep looking")} disabled={busy} variant="secondary" onPress={() => { setConfirm(false); setError(false); }} />
        </> : <TextButton label={msg("Finish with available certificates")} onPress={() => setConfirm(true)} />}
      </View>}
      {status === 'locked' ? <Group>
        <Choice icon={LifeBuoy} title={msg("Wallet check paused")} detail={msg("Get help unlocking this wallet")} onPress={() => router.push('/(onboarding)/unlock-help')} />
      </Group> : <Group>
        <Choice icon={KeyRound} title={msg("24 recovery words")}
          detail={checked?.words && backup !== 'unchecked' ? msg("All 24 checked {displayDate}", { displayDate: String(displayDate(checked.words)) }) : checked?.quiz || backup === 'quiz' ? msg("Quick check done · Check all 24") : backup === 'restored' ? msg("Key restored · Check your written copy") : backup === null ? msg("Checking…") : msg("Save and check your words")}
          onPress={() => router.push(backup === 'unchecked' ? '/backup' : '/recovery-phrase')} />
        <Choice icon={IdCard} title={msg("Identity backup")} detail={progress?.backup ?? msg("Checking…")} onPress={openFile} />
        {checked?.canExport && backup && backup !== 'unchecked' && <Choice icon={ShieldQuestion} title={msg("Automatic copies")}
          detail={checked.folderFailed ? msg("Check your folder") : checked.auto ? msg("On · Saves changes on Home") : msg("Off · Choose a private folder")} onPress={() => router.push('/automatic-copies')} />}
        <Choice icon={Smartphone} title={msg("Move to a new phone")} onPress={() => router.push('/move-wallet')} />
      </Group>}
      <Details icon={ShieldAlert} title={msg("Lost phone, words or access?")}>
        <Group>
          <Choice icon={ShieldAlert} title={msg("Someone may have my words")} onPress={() => router.push('/(onboarding)/exposed')} />
          <Choice icon={Smartphone} title={msg("My phone was lost or stolen")} onPress={() => router.push('/(onboarding)/stolen')} />
          <Choice icon={LifeBuoy} title={msg("I can’t unlock my wallet")} onPress={() => router.push('/(onboarding)/unlock-help')} />
          <Choice icon={ShieldQuestion} title={msg("I need a replacement ID")} onPress={() => router.push('/(onboarding)/replacement-help')} />
        </Group>
      </Details>
      {status !== 'locked' && <Group>
        <Choice icon={BadgeCheck} title={msg("More recovery options")}
          onPress={() => setChecking(value => !value)} expanded={checking} />
        {checking && <>
          {backup && backup !== 'unchecked' && <Choice icon={KeyRound} title={msg("Check my 24 words")} onPress={() => router.push('/check-backup')} />}
          {backup && backup !== 'unchecked' && <Choice icon={IdCard} title={msg("Check an identity file")} detail={msg("No cards will be added")} onPress={() => router.push('/test-backup')} />}
          {pilotEnabled() && <Choice icon={UsersRound} title={msg("Test wallet recovery")} detail={msg("Pilot · Test wallets only")} onPress={() => router.push('/(onboarding)/assisted-pilot')} />}
          <Choice icon={UsersRound} title={msg("Recovery contacts")} detail={msg("Practice only · Can’t restore your key")} onPress={() => router.push('/(onboarding)/contacts')} />
        </>}
      </Group>}
      {checking && progress && <Group>
        <Choice icon={IdCard} title={msg("My ID cards")} detail={checked ? quantity(checked.count, "{count} readable card", "{count} readable cards") + (checked.issued?.length ? msg(" · Check, pause or replace") : '') : msg("Records need a check")}
          expanded={expanded} onPress={() => expand(v => !v)} />
        {expanded && checked?.issued?.map(serial => <Choice key={serial} icon={BadgeCheck} title={msg("Card {shortSerial}", { shortSerial: String(shortSerial(serial)) })}
          detail={msg("Check, pause or replace")} onPress={() => router.push({ pathname: '/certificate/[serial]', params: { serial: encodeURIComponent(serial) } })} />)}
      </Group>}
      {!status ? <Spinner /> : progress && ((checking && expanded) || !checked || !!checked.unresolved) && <View className="gap-5 rounded-3xl bg-card p-5" accessibilityLiveRegion="polite">
        <Tip icon={CircleCheck} title={msg("Wallet checked on this phone")} body={msg("Keep your old phone until you’ve checked your ID and cards here.")} />
        {(!checked || checked.unresolved) && <Tip icon={TriangleAlert} title={msg("Some records are incomplete")}
          body={msg("Keep your old phone. Open your saved file or ask the issuer about your request.")} />}
        {checked && <>
          <Tip icon={checked.networkId || checked.localId ? CircleCheck : ShieldQuestion}
            title={checked.networkId ? msg("Digital ID records match") : checked.localId ? msg("Local ID matches") : msg("No ID records found")}
            body={checked.networkId ? msg("Network status hasn’t been checked.")
              : checked.localId ? msg("This is a card you signed yourself.") : msg("If you had an ID, check your old phone or identity file first.")} />
          <Tip icon={checked.count ? CircleCheck : ShieldQuestion}
            title={checked.count ? quantity(checked.count, "{count} readable certificate", "{count} readable certificates") : msg("No certificates found")}
            body={checked.count ? msg("Ask each issuer if the cards still work.") : msg("Use your encrypted file or ask your issuer about replacement.")} />
        </>}
        <Tip icon={ShieldQuestion} title={msg("Check where you use Assert")} body={msg("If you’ve used Assert to sign in to an app or website, try signing in again.")}
          info={signInHelp} />
      </View>}
      {(checking || status === 'locked' || (progress && !checked)) && <TextButton label={msg("Check again")} onPress={() => setRetry(n => n + 1)} />}
      {progress?.resume && <Body tone="muted">{msg("Restoring here won’t lock another phone.")}</Body>}
    </RecoveryPage>
  );
}
