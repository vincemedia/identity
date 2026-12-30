import { msg } from '../../../i18n/format';
import { homeCheck } from '@/platform/automaticBackup';
import { advice } from '@/recovery/readiness';
import { router, useFocusEffect, useNavigation } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Pressable, Text, View, type ScrollView } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { digest } from '@/recovery/identityFile';
import { shortSerial } from '@/certificate/display';
import { PassportSetup } from '@/components/home/PassportSetup';
import { SetupPausedScreen } from '@/components/WalletAccess';
import { RecoveryPending } from '@/platform/recoveryJournal';
import { HomeSkeleton } from '@/components/home/HomeSkeleton';
import { CardStack } from '@/components/home/CardStack';
import { homeStep, waitForCards } from '@/identity/home';
import { setDiscreet, useDiscreet } from '@/identity/discreet';
import { Choice } from '@/recovery/RecoveryUI';
import { Group } from '@/components/Group';
import { InfoButton } from '@/components/InfoButton';
import { costInfo } from '@/flow/setupCopy';
import { Refreshed, TabCard, TabPage, useDelayedLoading } from '@/components/TabPage';
import { BackButton, Button, TextButton } from '@/components/ui';
import { reminders } from '@/platform/renewals';
import { renewalList } from '@/identity/renewals';
import { expiryLabel } from '@/identity/card';
import { Eye, EyeOff, Timer, LifeBuoy, ScanLine, ShieldQuestion, KeyRound, IdCard, RotateCcw } from '@/components/icons';
import { setAfterBackup, takeAfterBackup } from '@/backup/session';
import { identityIntent } from '@/platform/identityIntent';
import { useBackedUp } from '@/platform/backupGate';
import { clearFlow, setFlow } from '@/flow/useFlowStore';
import { settlePendingQuietly, hasPendingSponsorPayment, settleSponsorPayment } from '@/flow/sponsorPayment';
import type { IssuerMode } from '@/issuer/mode';
import { currentIssuer } from '@/platform/issuerStore';
import { currentOf, useHeldCertificates } from '@/identity/useHeldCertificates';
import { ConsentRequired } from '@/platform/keyVault';
import { DEGRADED_COPY, unlockMessage } from '@/onboarding/restore';
import { withWalletSession, MarkerMissing, repairMarker } from '@/platform/wallet';

// Dev only. Required behind __DEV__ so release bundles drop the sheet and the test passports.
const TestPassportSheet: ((p: { open: boolean; onClose: () => void }) => React.JSX.Element) | null = __DEV__
  ? // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('@/dev/TestPassportSheet').TestPassportSheet
  : null;

/**
 * Home, laid out after the prototype's app/(app)/page.tsx: the identity card, the one primary
 * action, then what hangs off it. Its handles, waiting requests and activity are left out: 0.1
 * has none of them. The tab bar is (tabs)/_layout.tsx; the (main) layout has already checked
 * the backup gate.
 *
 * Certificate fields are decrypted here for the card and held in component state only.
 */
export default function Home() {
  // Keep only presentation choices across focus changes. Reload all card data on focus.
  const [presented, remember] = useState<string>();
  const [example, setExample] = useState(false);
  // Only keep the public example between sibling tabs. A trip outside the tabs
  // can add a passport or replace this wallet entirely.
  const navigation = useNavigation();
  useEffect(() => navigation.getParent()?.addListener('blur', () => setExample(false)), [navigation]);
  const [selection, select] = useState<string>();
  const [details, expand] = useState<string>();
  const scroll = useRef<ScrollView>(null);
  const reduced = useReducedMotion();
  const [prompt, setPrompt] = useState<keyof typeof advice>();
  const [resume, setResume] = useState(false);
  const [identityKey, setIdentityKey] = useState<string | null>(null);
  const [paused, setPaused] = useState(false);
  const [missing, setMissing] = useState(false);
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);
  const [notice, setNotice] = useState<boolean | string>(false);
  function paymentNotice() {
    return msg("We couldn’t confirm the setup cost. Keep Assert installed and try again on this phone.");
  }
  const [picking, setPicking] = useState(false);
  const [issuer, setIssuer] = useState<IssuerMode>('self');
  const backedUp = useBackedUp();
  // Scanning puts an identity in this wallet: its recovery phrase is saved first.
  const hidden = useDiscreet();
  const generation = useRef(0);
  const [dismissed, dismiss] = useState<string>();

  // Bumped by "Try again": a cancelled or failed unlock is not cached, so loading again asks again.
  const [attempt, setAttempt] = useState(0);
  const listing = useHeldCertificates(attempt);
  const held = listing && listing !== 'failed' ? listing.cards : null;
  const unreadable = listing && listing !== 'failed' ? listing.unreadable : [];

  const open = useCallback((allowDegraded = false) => {
    setConsent(false);
    setMissing(false);
    const id = ++generation.current;
    void waitForCards(withWalletSession(async wallet => {
      // A late settlement must finish under the wallet that started it.
      await settlePendingQuietly(wallet);
      const pending = await hasPendingSponsorPayment().catch(paymentNotice);
      const { publicKey } = await wallet.getPublicKey({ identityKey: true });
      const restoring = await identityIntent(publicKey).then(Boolean, () => true);
      return { publicKey, pending, restoring };
    }, allowDegraded))
      .then(({ publicKey, pending, restoring }) => {
        if (generation.current !== id) return;
        setNotice(pending);
        setPaused(false);
        setResume(restoring);
        setIdentityKey(publicKey);
        setError(null);
      })
      .catch((e: unknown) => {
        if (generation.current !== id) return;
        setIdentityKey(null);
        setPaused(e instanceof RecoveryPending && !(e instanceof MarkerMissing));
        setMissing(e instanceof MarkerMissing);
        setConsent(e instanceof ConsentRequired);
        setError(e instanceof MarkerMissing ? msg("Your saved wallet needs a check. Unlock it to repair setup on this phone.") :
          e instanceof ConsentRequired ? DEGRADED_COPY : unlockMessage(e));
      });
  }, []);

  useFocusEffect(useCallback(() => {
    let live = true;
    setPrompt(undefined);
    if (identityKey && held && backedUp && !error) {
      void homeCheck(identityKey, () => live).then(
        step => { if (live) setPrompt(step); },
        () => { if (live) setPrompt('incomplete'); }
      );
    }
    return () => { live = false; };
  }, [identityKey, held, backedUp, error]));

  // Back on home means the passport flow finished or was abandoned: drop its in-memory data.
  useFocusEffect(
    useCallback(() => {
      clearFlow();
      dismiss(undefined);
      setNotice(false);
      // The Settings > Testing choices may have changed while away.
      currentIssuer().then(setIssuer, () => setIssuer('self'));
      // On focus too, not only at mount: a restore can replace the wallet.
      open();
      return () => { generation.current++; setIdentityKey(null); };
    }, [open])
  );

  // Android cancels the prompt whenever the activity pauses (notification shade, a call).
  const retry = () => {
    setError(null);
    setAttempt((n) => n + 1);
    open();
  };

  const upcoming = renewalList(held ?? [], new Date()).find(row => row.status.kind !== 'valid');
  useEffect(() => {
    if (identityKey && held && !unreadable.length) {
      void reminders(held.map(item => item.card.expires)).catch(() => undefined);
    }
  }, [identityKey, held, unreadable.length]);

  const ready = identityKey !== null && held !== null && backedUp !== null;
  const current = currentOf(held);
  const startScan = useCallback(() => {
    setFlow({ fromSample: held?.length === 0 && !unreadable.length });
    select(undefined);
    if (TestPassportSheet !== null) setPicking(true);
    else router.push('/flow/scan');
  }, [held, unreadable.length]);
  const beginBackup = (after: 'scan' | null) => {
    setAfterBackup(after);
    router.push('/backup');
  };
  const scan = () => backedUp === true ? startScan() : beginBackup('scan');
  const step = homeStep({ resume: resume || prompt === 'finish', pending: !!notice, backedUp: !!backedUp,
    cards: held?.length ?? 0, unreadable: unreadable.length });
  const interrupted = step === 'restore' || step === 'pending';
  const owner = identityKey ? digest(identityKey) : undefined;
  const active = (selection && owner === presented && held?.find(c => digest(c.serial) === selection)) || current;
  const refreshing = !ready && !error && listing !== 'failed';
  const loading = useDelayedLoading(refreshing);
  const sample = ready && !interrupted && !current && !unreadable.length;
  const keepExample = refreshing && example && !held?.length && !unreadable.length;
  const rememberWallet = () => {
    if (!ready) return;
    setExample(sample);
    if (owner !== presented) {
      select(undefined);
      expand(undefined);
      remember(owner);
    }
  };
  const expanded = !!(active && owner === presented && !hidden && details === digest(active.serial));
  const closeDetails = useCallback(() => {
    expand(undefined);
    scroll.current?.scrollTo({ y: 0, animated: !reduced });
  }, [reduced]);
  useFocusEffect(useCallback(() => {
    if (!expanded) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => { closeDetails(); return true; });
    return () => back.remove();
  }, [expanded, closeDetails]));
  const reminder = identityKey + '/' + prompt;
  const needsBackup = (current || prompt !== 'checkWords') && prompt && prompt !== 'current' && prompt !== 'finish' && prompt !== 'saveWords';
  // Back from a backup that "Scan a document" asked for: carry on with the scan.
  useFocusEffect(
    useCallback(() => {
      if (backedUp === true && held && takeAfterBackup() === 'scan') startScan();
    }, [backedUp, held, startScan])
  );

  if (paused) return (
    <SetupPausedScreen inTab retryOnly busy={error === null} onCheck={retry}
      secondary={{ label: msg("Recovery options"), onPress: () => router.push('/(onboarding)/unlock-help') }} />
  );

  return (
    <TabPage tab="index" scrollRef={scroll} refreshing={refreshing}
      title={expanded ? msg("Card details") : held && held.length > 1 ? msg("My cards") : msg("My ID")}
      leading={expanded && <BackButton onPress={closeDetails} />}
      actions={<>
        {!!held?.length && <Pressable accessibilityRole="button" accessibilityLabel={hidden ? msg("Show card details") : msg("Hide card details")}
          className="size-11 items-center justify-center rounded-full bg-card active:opacity-70" onPress={() => {
            if (expanded) closeDetails();
            void setDiscreet(!hidden);
          }}>
          {hidden ? <EyeOff size={20} className="text-bolt" /> : <Eye size={20} className="text-bolt" />}
        </Pressable>}
        {!expanded && <Pressable accessibilityRole="button" accessibilityLabel={msg("Help")} className="size-11 items-center justify-center rounded-full bg-card active:opacity-70"
          onPress={() => router.push('/help')}><LifeBuoy size={20} className="text-bolt" /></Pressable>}
      </>}>
        {error !== null && (
          <View className="items-start">
            <Text textBreakStrategy="balanced" className="text-footnote text-destructive">{error}</Text>
            {missing && <TextButton label={msg("Check and repair saved key")} onPress={() => {
              void repairMarker().then(retry, e => setError(unlockMessage(e)));
            }} />}
            <TextButton label={consent ? msg("Continue with screen lock") : msg("Try again")} onPress={consent ? () => { setAttempt(n => n + 1); open(true); } : retry} />
            <TextButton label={msg("I can’t unlock my wallet")} onPress={() => router.push('/(onboarding)/unlock-help')} />
          </View>
        )}
        {ready && !expanded && step === 'restore' && <Button size="lg" label={msg("Finish restoring your ID")} onPress={() => router.push('/identity-file')} />}
        {ready && !expanded && step === 'pending' && <View className="gap-1 rounded-3xl bg-card px-4 pb-3 pt-2">
          <View className="flex-row items-center">
            <Text className="flex-1 text-body font-semibold text-foreground">{msg("Check your ID setup")}</Text>
            <InfoButton {...costInfo} />
          </View>
          <Text className="text-callout text-muted-foreground">{typeof notice === 'string' ? notice : msg("We’re still checking if the service covered setup. You can check again without scanning your passport.")}</Text>
          <Button size="lg" busy={retrying} disabled={retrying} label={retrying ? msg("Checking…") : msg("Check again")} onPress={async () => {
            if (retrying) return;
            setRetrying(true);
            try {
              await withWalletSession(async wallet => {
                await settleSponsorPayment(wallet);
                setNotice(await hasPendingSponsorPayment());
              });
            } catch { setNotice(paymentNotice()); } finally { setRetrying(false); }
          }} />
        </View>}

        {!ready && !error && listing === 'failed' && <View className="gap-3 rounded-3xl bg-card p-5">
          <Text accessibilityRole="alert" className="text-body font-semibold text-foreground">{msg("We couldn’t load your cards")}</Text>
          <Text className="text-callout text-muted-foreground">{msg("Try again on this phone. If it keeps happening, check your backup.")}</Text>
          <Button label={msg("Try again")} onPress={retry} />
          <TextButton label={msg("Recovery options")} onPress={() => router.push('/recovery-progress')} />
        </View>}
        {loading && !keepExample && <Refreshed><HomeSkeleton /></Refreshed>}

        {/* Only the fictional example can stay on screen as the wallet reloads. */}
        {(sample || keepExample) && <PassportSetup
          arrival={owner === presented || refreshing ? 'still' : 'enter'}
          onLayout={rememberWallet} backedUp={backedUp === true} issuer={issuer} loading={loading}
          onContinue={sample ? (backedUp ? startScan : () => beginBackup(null)) : undefined}
        />}

        {ready && held && active && <Refreshed className="gap-7">
          <TabCard onLayout={rememberWallet}>
            <CardStack cards={held} active={active} hidden={hidden} expanded={expanded} enter={owner !== presented}
              select={serial => select(digest(serial))}
              toggle={() => {
                if (expanded) return closeDetails();
                expand(digest(active.serial));
                scroll.current?.scrollTo({ y: 0, animated: !reduced });
              }} />
          </TabCard>
          {hidden && <TextButton label={msg("Show card details")} onPress={() => void setDiscreet(false)} />}
          {!expanded && !interrupted && !hidden && <Text className="-mt-3 text-center text-footnote text-muted-foreground">{msg("Tap a card for details or its badge to see what was checked.")}</Text>}
        </Refreshed>}
        {!expanded && ready && !hidden && !interrupted && upcoming && <Group>
          <Choice icon={Timer} title={expiryLabel(upcoming.status, upcoming.item.card.goodUntil)}
            detail={msg("Review dates and renewal reminders")} onPress={() => router.push('/renewals')} />
        </Group>}
        {!expanded && ready && unreadable.map(serial => <View key={serial} className="gap-2 rounded-3xl bg-card p-4">
          <Text accessibilityRole="alert" className="text-body font-semibold text-foreground">{msg("Couldn’t open this card")}{hidden ? '' : ' · ' + shortSerial(serial)}</Text>
          <Text className="text-callout text-muted-foreground">{msg("The card is still here. Try again or check your saved ID file.")}</Text>
          <Button variant="secondary" label={msg("Try again")} onPress={retry} />
          <TextButton label={msg("Check ID file")} onPress={() => router.push('/identity-file')} />
        </View>)}
        {!expanded && ready && !interrupted && needsBackup && prompt && dismissed !== reminder && <View className="gap-1 rounded-3xl bg-card">
          <Choice icon={KeyRound} title={advice[prompt]} onPress={() => router.push(prompt === 'folder' ? '/automatic-copies' : '/recovery-progress')} />
          {prompt !== 'incomplete' && <TextButton tone="quiet" label={msg("Remind me later")} onPress={() => dismiss(reminder)} />}
        </View>}
        {!expanded && (ready || keepExample) && <Refreshed><Group>
          {current && !interrupted && <Choice icon={ScanLine} title={msg("Add another passport")} onPress={scan} />}
          <Choice icon={RotateCcw} title={msg("Recovery")} onPress={() => router.push('/recovery-progress')} />
          <Choice icon={IdCard} title={msg("Use a card")} detail={msg("Live checks and examples")} onPress={() => router.push('/share')} />
          <Choice icon={ShieldQuestion} title={msg("Privacy")} onPress={() => router.push('/privacy')} />
        </Group></Refreshed>}

        {/* Dev builds show the identity key on screen (never logged) for the relaunch check in docs/release-0.1-checklist.md. */}
        {__DEV__ && !expanded && !hidden && identityKey !== null && (
          <Text selectable className="px-1 text-caption text-muted-foreground">{msg("Identity key: ")}{identityKey}
          </Text>
        )}
      {TestPassportSheet !== null && <TestPassportSheet open={picking} onClose={() => setPicking(false)} />}
    </TabPage>
  );
}
