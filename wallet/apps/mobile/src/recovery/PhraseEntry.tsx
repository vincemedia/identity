import { msg, displayDate, quantity } from '../i18n/format';
import { WordTimeout } from '@/backup/WordTimeout';
import { router, useFocusEffect } from 'expo-router';
import { InvalidPhrase } from 'identity-core';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Keyboard, Text, View } from 'react-native';
import { usePrivateScreen } from '@/backup/usePrivateScreen';
import { LifeBuoy, ShieldAlert, ShieldCheck } from '@/components/icons';
import { OnboardingStep } from '@/components/OnboardingStep';
import { SetupPausedScreen } from '@/components/WalletAccess';
import { Illustration } from '@/components/welcome/slides';
import { RecoveryArt } from './RecoveryArt';
import { PhraseWarning } from '@/components/PhraseWarning';
import { Body, Field, Button, TextButton } from '@/components/ui';
import { maskKey } from '@/settings/content';
import { haptic } from '@/platform/haptics';
import { DEGRADED_COPY, compareWallet, normalizePhrase, phraseErrorCopy, unlockMessage } from '@/onboarding/restore';
import {
  backupReference, recoveryIdentity, replacementEnabled, restoreReference,
  restoreWallet, resumeRecovery, type Reference,
} from '@/platform/wallet';
import { checkedWords } from '../platform/identityIntent';
import { chain } from '@/config';
import { ConsentRequired } from '@/platform/keyVault';
import { compareCode } from './comparison';
import { backupInfo } from './topics';
import { PracticeScanner } from './PracticeVisuals';
import { RecoveryPending } from '@/platform/recoveryJournal';

import type { FileSummary } from './identityFile';

type Preview = { key: string; expected: Reference; file?: FileSummary };
function home() {
  if (router.canDismiss()) router.dismissAll();
  router.replace('/');
}

function Identity({ label, identity }: { label: string; identity: string }) {
  return (
    <View className="gap-1 rounded-2xl bg-card p-4">
      <Text className="text-footnote text-muted-foreground">{label}</Text>
      <Text className="text-title font-semibold text-foreground">{maskKey(identity)}</Text>
    </View>
  );
}

// Mode comes exclusively from the screen component. URL parameters cannot
// turn a backup check into a request to provision a wallet.
export function PhraseEntry({ checkOnly, identityFile, onChangeFile }: { checkOnly: boolean; identityFile?: string; onChangeFile?: () => void }) {
  const [reference, setReference] = useState<string>();
  const [phrase, setPhrase] = useState('');
  const [cursor, setCursor] = useState(0);
  const [preview, setPreview] = useState<Preview>();
  const [comparison, setComparison] = useState<ReturnType<typeof compareCode>>();
  const [scanning, setScanning] = useState(false);
  const [manual, setManual] = useState(false);
  const [review, setReview] = useState(false);
  const [consent, setConsent] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [finished, setFinished] = useState(false);
  const [pending, setPending] = useState(false);
  const [busy, setBusy] = useState(false);
  const [slow, setSlow] = useState(false);
  const [help, setHelp] = useState(false);
  useEffect(() => {
    if (!busy) return;
    const timer = setTimeout(() => setSlow(true), 15_000);
    return () => clearTimeout(timer);
  }, [busy]);
  const [error, setError] = useState<string>();
  const normalized = normalizePhrase(phrase);
  const count = normalized ? normalized.split(' ').length : 0;
  const result = preview && compareWallet(preview.key, preview.expected.identity);
  const revision = useRef(0);
  const publishing = useRef(false);
  const deadline = useRef(0);
  const [expires, setExpires] = useState(0);
  const extend = () => { deadline.current = Date.now() + 120_000; setExpires(deadline.current); };
  const clear = () => {
    revision.current++;
    deadline.current = 0;
    setBusy(publishing.current);
    if (publishing.current) setPending(true);
    setPhrase('');
    setCursor(0);
    setPreview(undefined);
    setConfirm(false);
    setComparison(undefined);
    setScanning(false);
    setManual(false);
    setReview(false);
    setConsent(false);
    setError(undefined);
  };
  const session = usePrivateScreen(() => {
    clear();
    setReference(undefined);
  });

  useFocusEffect(useCallback(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (busy || pending) return true;
      if (finished) home();
      else if (preview) clear();
      else return false;
      return true;
    });
    return () => sub.remove();
  }, [busy, pending, finished, preview]));

  async function attempt(action: (active: () => boolean) => Promise<void>) {
    if (busy) return;
    Keyboard.dismiss();
    setSlow(false);
    setHelp(false);
    setBusy(true);
    setError(undefined);
    const current = session();
    const request = revision.current;
    const active = () => current() && revision.current === request && (!deadline.current || Date.now() < deadline.current);
    try {
      if (active()) await action(active);
    } catch (e) {
      if (e instanceof ConsentRequired && active()) {
        setConsent(true);
      } else if (!checkOnly && e instanceof RecoveryPending && revision.current === request) {
        clear();
        setPending(true);
      } else if (active()) {
        void haptic.error();
        if (!preview) setPhrase('');
        if (e instanceof Error && e.name === 'IdentityFileError') {
          setError(msg("These words couldn’t open this file. Check the wallet, original file and network. Nothing changed."));
        } else if (e instanceof Error && e.name === 'FileMismatch' && 'lastOwner' in e && typeof e.lastOwner === 'string') {
          setError(msg("These words don’t match the last wallet used here ({value1}). Check its backup. Your files haven’t changed.", { value1: String(maskKey(e.lastOwner)) }));
        } else setError(e instanceof InvalidPhrase ? phraseErrorCopy(normalized) : unlockMessage(e));
      }
    } finally {
      if (revision.current === request) setBusy(false);
    }
  }

  function check() {
    void attempt(async active => {
      const key = recoveryIdentity(normalized);
      const file = identityFile && !checkOnly
        ? await (await import('../platform/identityBackup')).checkFileWords(identityFile, normalized) : undefined;
      if (!active()) return;
      const expected = checkOnly ? { identity: reference!, generation: null } : await restoreReference(normalized);
      if (!active()) return;
      if (checkOnly && expected.identity === key) await checkedWords(key).catch(() => undefined);
      if (!active()) return;
      if (checkOnly || expected.identity === 'unknown') setPhrase('');
      setPreview({ key, expected, file });
    });
  }

  function restore(allowDegraded = false) {
    if (!preview || checkOnly || (result === 'different' && !confirm)) return;
    if (result === 'unverified' && (comparison === 'different' || comparison === 'network' ||
        (!review && (!preview.file || !!comparison) && comparison !== 'match'))) return;
    void attempt(async active => {
      publishing.current = true;
      try {
        await restoreWallet(normalized, { replace: confirm, file: preview.file, expected: preview.expected, active, allowDegraded });
      } finally {
        publishing.current = false;
        if (!active()) {
          clear();
          setPending(true);
        }
      }
      if (!active()) return;
      clear();
      setFinished(true);
      void haptic.success();
    });
  }

  const expire = () => {
    clear();
    setReference(undefined);
    setError(msg("Your entry expired. Enter your words again when you’re ready."));
  };
  const timeout = phrase.length > 0 && <WordTimeout hide={expire} deadline={expires} onExtend={extend} />;
  const failure = <>
    {error && <Body tone="error">{error}</Body>}
    {busy && (slow || pending) && <>
      <TextButton label={help ? msg("Hide help") : msg("Taking too long?")} onPress={() => setHelp(v => !v)} />
      {help && <Body tone="muted">{msg("Finish unlocking your phone. Still stuck? Close and reopen Assert. Keep it installed and keep your backup safe. Don’t start a second restore.")}</Body>}
    </>}
  </>;
  if (consent && preview) return (
    <OnboardingStep icon={ShieldAlert} back={false} inlineActions title={msg("Screen lock protection only")}
      body={DEGRADED_COPY}
      primary={{ label: msg("Use screen lock"), busy, onPress: () => restore(true) }}
      secondary={{ label: msg("Cancel"), disabled: busy, onPress: clear }}>
      <Body tone="muted">{msg("For more protection, set up fingerprint unlock if available, or use another trusted phone.")}</Body>
      {timeout}
      {failure}
    </OnboardingStep>
  );

  if (pending) return (
    <SetupPausedScreen busy={busy}
      onCheck={() => void attempt(async () => {
        await resumeRecovery();
        home();
      })}
      secondary={{ label: msg("Repair with matching words"), onPress: () => setPending(false) }}>
      {busy && <Body tone="muted">{msg("Your entry has been cleared.")}</Body>}
      {!busy && <TextButton label={msg("Review setup options")} onPress={home} />}
      {failure}
    </SetupPausedScreen>
  );

  if (finished) return (
    <OnboardingStep icon={ShieldCheck} back={false} art={<RecoveryArt scene="ready" />} title={msg("Your wallet opens here")}
      info={backupInfo}
      body={msg("Keep your old phone until you finish these checks. Other copies of your key still work. Lock a lost phone remotely.")}
      primary={{ label: identityFile ? msg("Review identity file") : msg("Check recovery progress"), onPress: async () => {
        if (identityFile) {
          (await import('./filePicker')).offerFile(identityFile);
          if (router.canDismiss()) router.dismissAll();
          router.replace('/identity-file');
        } else {
          if (router.canDismiss()) router.dismissAll();
          router.replace('/recovery-progress');
        }
      } }}
      secondary={{ label: msg("Open my wallet"), onPress: home }}>
      {identityFile && <Body>{msg("Your file is checked. Review and add its records next.")}</Body>}
      <Body>{msg("1. Check your ID and certificates. Ask the issuer if anything is missing.")}</Body>
      <Body>{msg("2. If you used Assert to sign in to an app or website, try signing in again.")}</Body>
      <Body>{msg("3. Check your 24 words in Settings. Practice contacts can’t restore your key.")}</Body>
    </OnboardingStep>
  );

  if (checkOnly && !reference) return (
    <OnboardingStep icon={ShieldCheck} back={!busy} art={<Illustration scene="key" compact />} title={msg("Check my backup")}
      body={msg("Find your written words. First check all 24 here, then try your saved file. Only the check date is saved.")}
      primary={{ label: msg("Unlock to check"), busy, onPress: () => void attempt(async active => {
        const key = await backupReference();
        if (active()) setReference(key);
      }) }}
      secondary={{ label: msg("I can’t unlock my wallet"), disabled: busy, onPress: () => router.push('/(onboarding)/unlock-help') }}>
      {timeout}
      {failure}
    </OnboardingStep>
  );

  if (preview && checkOnly) {
    const match = result === 'match';
    return (
      <OnboardingStep icon={match ? ShieldCheck : ShieldAlert} back={false} art={match ? <RecoveryArt scene="ready" /> : <Illustration scene="key" compact />}
        title={match ? msg("All 24 words match") : msg("These words open a different wallet")}
        body={match ? msg("Next, try opening your saved file. No cards will change. If you have no file yet, you can finish here.")
          : msg("These are valid words, but they don’t recover this wallet. Keep both backups and check which one belongs to this phone.")}
        primary={{ label: match ? msg("Check my identity file") : msg("Check another backup"), onPress: match ? () => router.replace('/test-backup') : clear }}
        secondary={{ label: msg("Done"), onPress: () => router.back() }}>
        <Body tone="muted">{msg("This check doesn’t change your wallet or save your words.")}</Body>
      </OnboardingStep>
    );
  }

  if (preview && (result === 'different' || result === 'unknown')) {
    const current = preview.expected.identity;
    const canSwitch = result === 'different' && !preview.expected.repair && replacementEnabled();
    return (
      <OnboardingStep icon={ShieldAlert} back={false} inlineActions={confirm}
        title={confirm ? msg("Replace this wallet?") : result === 'unknown' ? msg("Can’t verify this phone’s wallet") : msg("These words open a different wallet")}
        body={confirm ? msg("You’ll lose access here to the current wallet. Its photo, digital ID record and unfinished ID setup details will be removed. Its encrypted database stays here. You’ll need its own words to open it again.")
          : msg("Keep this wallet here. Check your backup or try these words on another trusted phone.")}
        primary={{ label: confirm ? msg("Keep current wallet") : msg("Try other words"), onPress: clear, disabled: busy }}
        secondary={canSwitch ? { label: confirm ? msg("I saved the old words. Replace wallet") : msg("Review replacement"),
          tone: 'destructive', disabled: busy, onPress: confirm ? () => restore() : () => setConfirm(true) } : undefined}>
        {current && current !== 'unknown' && <Identity label={msg("On this phone")} identity={current} />}
        <Identity label={msg("From these words")} identity={preview.key} />
        {timeout}
        {failure}
      </OnboardingStep>
    );
  }

  if (preview && scanning) return (
    <OnboardingStep icon={ShieldCheck} back={false} title={msg("Scan your old phone")}
      body={msg("On your trusted phone, open Settings → Recovery → Move to a new phone → Show comparison code. Only scan your own screen. Never use a code someone sends you.")}
      secondary={{ label: msg("Cancel"), onPress: () => setScanning(false) }}>
      {timeout}
      <PracticeScanner onScan={raw => {
        const scanned = compareCode(raw, preview.key, chain());
        setReview(false);
        if (scanned === 'match' || (comparison !== 'different' && comparison !== 'network')) setComparison(scanned);
        setScanning(false);
      }} />
    </OnboardingStep>
  );

  if (preview && result === 'unverified' && (comparison === 'different' || comparison === 'network')) return (
    <OnboardingStep icon={ShieldAlert} back={false}
      title={comparison === 'network' ? msg("Different networks") : msg("These wallets don’t match")}
      body={msg("Nothing has changed. Check that you used the right backup and phone.")}
      primary={{ label: msg("Try other words"), onPress: clear }}
      secondary={{ label: msg("Scan again"), onPress: () => setScanning(true) }}>
      {timeout}
    </OnboardingStep>
  );

  if (preview && result === 'unverified' && (!preview.file || !!comparison) && !review && comparison !== 'match') return (
    <OnboardingStep icon={ShieldAlert} back={false} art={!manual && <RecoveryArt scene="phones" />} title={msg("Check your wallet")}
      body={msg("These words work, but they might open a different wallet. Compare with your old phone if you can.")}
      primary={{ label: msg("Scan old phone"), onPress: () => setScanning(true) }}
      secondary={{ label: msg("Continue without scanning"), onPress: () => setReview(true) }}>
      {timeout}
      <Identity label={msg("From these words")} identity={preview.key} />
      {comparison && <Body tone="error">{comparison === 'expired' ? msg("Check both clocks and show a fresh code.") : msg("Use the comparison code in Move to a new phone.")}</Body>}
      {manual && <Body>{preview.key.match(/.{1,6}/g)?.join(' ')}</Body>}
      <Button variant="secondary" label={manual ? msg("Hide full key") : msg("Compare by hand")} onPress={() => setManual(!manual)} />
      {manual && <Body tone="muted">{msg("Compare every group with Settings → Recovery → Move to a new phone → Show comparison code on your old phone.")}</Body>}
      <TextButton label={msg("Try other words")} onPress={clear} />
    </OnboardingStep>
  );

  if (preview?.expected.repair === 'empty' || preview?.expected.repair === 'committed-empty') return (
    <OnboardingStep icon={ShieldAlert} back={false} title={msg("Your local records are missing")}
      body={msg("Your words match, but the records are missing. Check your old phone or a backup first. An empty wallet won’t bring back your ID, certificates or payment history.")}
      primary={{ label: msg("Keep looking for my records"), disabled: busy, onPress: clear }}
      secondary={{ label: msg("Use my key with empty records"), disabled: busy, onPress: () => restore() }}>
      {timeout}
      {failure}
    </OnboardingStep>
  );

  if (preview) {
    const incomplete = !!preview.file?.pending;
    const repair = preview.expected.repair;
    const unverified = result === 'unverified' && !preview.file && comparison !== 'match';
    return (
      <OnboardingStep icon={unverified || incomplete ? ShieldAlert : ShieldCheck} back={false} inlineActions
        title={incomplete ? msg("Some records are missing") : preview.file ? msg("Your file and words match") : unverified ? msg("Use this unverified wallet?") : comparison === 'match' ? msg("Both phones match")
          : repair === 'files' || repair === 'marker' ? msg("Saved records match") : repair ? msg("Finish setup") : msg("These words match")}
        body={preview.file ? (incomplete ? msg("Your words match this file. ") : '') + displayDate(preview.file.created) + ' · ' + quantity(preview.file.count, "{count} certificate", "{count} certificates") + msg(". You’ll review these next.")
          : unverified ? msg("The wrong backup can open a different wallet. To switch later, you’ll have to remove this wallet. Check your written words first.")
          : repair === 'files' || repair === 'marker' ? msg("Your words opened the saved wallet on this phone. Unlock to use it again. Ask each issuer which cards still work.")
          : repair ? msg("Your words match the wallet selected during setup. Unlock your device to finish the repair.")
          : comparison === 'match' ? msg("Your old phone and these words point to the same wallet.")
          : msg("We’ll check your saved key. If it can’t be read, we’ll use your words to restore the same key.")}
        primary={{ label: repair ? msg("Repair wallet") : result === 'match' ? msg("Open this wallet") : msg("Restore wallet key"), onPress: () => restore(), busy }}
        secondary={{ label: msg("Try other words"), disabled: busy, onPress: clear }}>
        <Identity label={msg("Identity key")} identity={preview.key} />
        {!!preview.file?.removed && <Body>{msg("You’ll also review cards marked as removed.")}</Body>}
        {preview.file && result === 'unverified' && (comparison === 'match'
          ? <Body>{msg("Both phones match.")}</Body>
          : <>
            <Body>{msg("These could still be the wrong words and file. Check your old phone if you can.")}</Body>
            <TextButton label={msg("Compare with old phone")} disabled={busy} onPress={() => setScanning(true)} />
          </>)}
        {preview.file && <Body tone="muted">{msg("Check this is your wallet. To switch later, you’ll need to remove it from this phone.")}</Body>}
        {unverified && <TextButton label={msg("Compare with old phone")} disabled={busy} onPress={() => setReview(false)} />}
        {!preview.file && <Body tone="muted">{msg("Your words bring back the key. Use an identity file for your ID and certificates.")}</Body>}
        {timeout}
        {failure}
        {incomplete && <View className="gap-2 rounded-2xl bg-warning/15 p-4">
          <Body>{msg("This file can’t restore the missing records. Keep your old phone and any newer backups.")}</Body>
          {onChangeFile && <Button variant="secondary" label={msg("Choose another file")} disabled={busy}
            onPress={() => { clear(); onChangeFile(); }} />}
        </View>}
      </OnboardingStep>
    );
  }

  const beforeCursor = phrase.slice(0, cursor);
  const entered = normalizePhrase(beforeCursor);
  const position = entered ? entered.split(' ').length + (/\s$/.test(beforeCursor) ? 1 : 0) : 1;
  return (
    <OnboardingStep icon={LifeBuoy} back={!busy} title={checkOnly ? msg("Check my backup") : msg("Restore your wallet")}
      body={msg("In private, type your 24 words in order with spaces. Use a phone and keyboard you trust.")}
      info={{ title: msg("What happens to my words?"), body: msg("Assert holds your words and key in memory during the check. The timer clears your entry. You can ask for more time before it runs out.") }}
      primary={{ label: msg("Check my words"), onPress: check, busy, disabled: count !== 24 }}>
      <View className="gap-2">
        <View className="flex-row gap-1" aria-hidden>
          {[0, 6, 12, 18].map(start => (
            <View key={start} className="h-1 flex-1 overflow-hidden rounded-full bg-border">
              <View className="h-1 rounded-full bg-bolt" style={{ width: `${Math.min(6, Math.max(0, count - start)) / 6 * 100}%` }} />
            </View>
          ))}
        </View>
        <Field label={count && position <= 24 ? msg("Word {position} · {count} of 24 entered", { position: String(position), count: String(count) }) : msg("Recovery phrase · {count} of 24 words", { count: String(count) })} accessibilityLabel={msg("Recovery phrase, {count} of 24 words", { count: String(count) })}
          onSelectionChange={e => setCursor(e.nativeEvent.selection.start)}
          value={busy ? '' : phrase} editable={!busy} onChangeText={v => { if (busy) return; extend(); setPhrase(v); setError(undefined); }}
          multiline numberOfLines={5} textAlignVertical="top" autoCapitalize="none" autoComplete="off"
          autoCorrect={false} spellCheck={false} importantForAutofill="no" contextMenuHidden style={{ minHeight: 120 }} />
      </View>
      {count > 24 && <Body tone="error">{phraseErrorCopy(normalized)}</Body>}
      {timeout}
      {failure}
      <PhraseWarning restoring />
    </OnboardingStep>
  );
}
