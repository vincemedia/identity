import { msg } from '../../i18n/format';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { Smartphone, ShieldCheck } from '@/components/icons';
import { RecoveryArt } from '@/recovery/RecoveryArt';
import { backupInfo } from '@/recovery/topics';
import { RecoveryPage, Tip } from '@/recovery/RecoveryUI';
import { useBackupStatus } from '@/platform/backupGate';
import { usePrivateScreen } from '@/backup/usePrivateScreen';
import { Body, Button, Spinner } from '@/components/ui';
import { chain } from '@/config';
import { unlockMessage } from '@/onboarding/restore';
import { backupReference } from '@/platform/wallet';
import { comparisonCode, COMPARISON_MS } from '@/recovery/comparison';
import { QR } from '@/recovery/PracticeVisuals';
import { readProgress } from '@/recovery/overview';
import { movePlan } from '@/recovery/migration';
import { sendCopy } from '@/recovery/transfer';

export default function MoveWallet() {
  const status = useBackupStatus();
  const [progress, setProgress] = useState<Awaited<ReturnType<typeof readProgress>> | 'failed'>();
  const [attempt, retry] = useState(0);
  const [stage, setStage] = useState<'prepare' | 'compare' | 'finish'>('prepare');
  const [code, setCode] = useState<{ value: string; identity: string }>();
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const [error, setError] = useState<string>();
  const session = usePrivateScreen(() => { setCode(undefined); setError(undefined); });
  useFocusEffect(useCallback(() => {
    let live = true;
    setProgress(undefined);
    setStage('prepare');
    void readProgress().then(p => { if (live) setProgress(p); }, () => { if (live) setProgress('failed'); });
    return () => { live = false; };
    // Refresh when returning from verification, or on explicit retry.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]));
  useEffect(() => {
    if (!code) return;
    const timeout = setTimeout(() => setCode(undefined), COMPARISON_MS);
    return () => clearTimeout(timeout);
  }, [code]);

  async function run(expected?: string) {
    if (running.current) return;
    const active = session();
    running.current = true;
    setBusy(true);
    setError(undefined);
    try {
      if (expected) await sendCopy(expected, active);
      else {
        const identity = await backupReference();
        if (active()) setCode({ identity, value: comparisonCode(identity, chain()) });
      }
    } catch (e) {
      if (active()) setError(expected ? msg("Couldn’t send a copy. Try saving a file instead.") : unlockMessage(e));
    } finally { running.current = false; setBusy(false); }
  }
  if (!progress || !status) return <RecoveryPage title={msg("Move to a new phone")} body={msg("Checking your backup…")}><Spinner /></RecoveryPage>;
  if (progress === 'failed') return <RecoveryPage title={msg("Wallet check paused")} body={msg("Keep this phone. Unlock to try again.")}
    primary={{ label: msg("Try again"), onPress: () => retry(n => n + 1) }} />;
  const plan = movePlan(progress, status);
  const art = <RecoveryArt scene="phones" />;
  if (plan === 'resolve') return <RecoveryPage title={msg("Check your records first")} art={art}
    body={msg("Some records still need attention. Keep this phone until your cards work on the new one.")}
    primary={{ label: msg("Open recovery"), onPress: () => router.dismissTo('/recovery-progress') }} />;
  if (plan === 'check' || plan === 'save') return <RecoveryPage title={msg("Get your paper ready")} art={<RecoveryArt scene="protect" />} info={backupInfo}
    body={msg("First, check your 24 words. You’ll type them on the new phone yourself.")}
    primary={{ label: plan === 'save' ? msg("Save my 24 words") : msg("Check all 24 words"), onPress: () => router.push(plan === 'save' ? '/backup' : '/check-backup') }}
    secondary={plan === 'check' ? { label: msg("Show my words"), onPress: () => router.push('/recovery-phrase') } : undefined} />;

  function go(next: typeof stage) { setCode(undefined); setError(undefined); setStage(next); }
  if (stage === 'finish') return <RecoveryPage title={msg("Before you switch")} art={<RecoveryArt scene="ready" />}
    body={msg("Keep this phone until everything works. Both phones can still open this wallet.")}
    back={() => go('compare')} primary={{ label: msg("Done"), onPress: () => router.back() }}>
    <Tip icon={ShieldCheck} title={msg("Open your cards")} body={msg("Check the ID and cards you expected on your new phone.")} />
    <Tip icon={Smartphone} title={msg("Try your sign-ins")} body={msg("Open each app or website where you use Assert.")} />
  </RecoveryPage>;
  if (stage === 'compare') return <RecoveryPage title={msg("Compare both phones")} back={() => go('prepare')}
    body={msg("Enter your words on the new phone. Choose Scan old phone when prompted.")}
    info={{ title: msg("What does the code do?"), body: msg("It checks whether the wallets match. It can’t move or unlock your wallet. It expires in two minutes. Stop if the wallets differ.") }}
    primary={{ label: msg("I checked the new phone"), disabled: busy, onPress: () => go('finish') }}
    secondary={{ label: msg("Back to transfer"), disabled: busy, onPress: () => go('prepare') }}>
    {code ? <View className="gap-3 rounded-3xl bg-card p-4">
      <QR value={code.value} label={msg("Temporary wallet comparison code")} />
      <Text className="text-center text-callout text-muted-foreground">{msg("No camera? Compare every group.")}</Text>
      <Text className="text-center text-callout text-foreground">{code.identity.match(/.{1,6}/g)?.join(' ')}</Text>
    </View> : art}
    <Button busy={busy} variant="secondary" label={code ? msg("Hide code") : msg("Show comparison code")}
      onPress={() => code ? setCode(undefined) : void run()} />
    {error && <Body tone="error">{error}</Body>}
  </RecoveryPage>;
  const file = plan === 'send' && progress.details;
  return <RecoveryPage title={file ? msg("Send your cards") : msg("Open your new phone")} art={art}
    body={file ? msg("Send the encrypted file to your own device. Keep your 24 words on paper.")
      : msg("There are no cards here to send. Choose Restore or help, then My 24 words on the new phone.")}
    info={file ? { title: msg("How do I send the file?"), body: msg("Choose your own phone in AirDrop or Quick Share. The receiving app gets an encrypted file and can keep it. Never send your words. You can also save a file in a private folder both phones can open.") } : backupInfo}
    primary={file ? { label: msg("Send encrypted file"), busy, onPress: () => void run(file.expected) }
      : { label: msg("Compare phones"), onPress: () => go('compare') }}
    secondary={file ? { label: msg("The file is on my new phone"), disabled: busy, onPress: () => go('compare') } : undefined}>
    {file && <>
      <Tip icon={Smartphone} title={msg("On your new phone")} body={msg("Open Assert → Restore or help → My old phone. Choose the file you received.")} />
      <Button variant="secondary" label={msg("Save a file instead")} disabled={busy} onPress={() => router.push('/identity-file')} />
    </>}
    {error && <Body tone="error">{error}</Body>}
  </RecoveryPage>;
}
