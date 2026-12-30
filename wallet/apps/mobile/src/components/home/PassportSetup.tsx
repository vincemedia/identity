import { msg } from '../../i18n/format';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { usePrivateScreen } from '@/backup/usePrivateScreen';
import { SCAN_NOTE, SCAN_NOTE_SELF } from '@/identity/card';
import type { Arrival } from '@/identity/cardMotion';
import type { IssuerMode } from '@/issuer/mode';
import { haptic } from '@/platform/haptics';
import { backupInfo } from '@/recovery/topics';
import { Info } from '../icons';
import { Sheet } from '../Sheet';
import { TabCard } from '../TabPage';
import { Button, TextButton } from '../ui';
import { Illustration } from '../welcome/slides';
import { SampleIdentityCard } from './IdentityCard';

/** The example can remain visible during a refresh, but only Home can enable setup. */
export function PassportSetup({ arrival, onLayout, backedUp, issuer, loading, onContinue }: {
  arrival: Arrival;
  onLayout: () => void;
  backedUp: boolean;
  issuer: IssuerMode;
  loading: boolean;
  onContinue?: () => void;
}) {
  const [page, show] = useState<'example' | 'why' | null>(null);
  const { height, fontScale } = useWindowDimensions();
  const open = page !== null && !!onContinue;
  const why = page === 'why';
  const step = backedUp ? 'passport' : 'words';
  const label = backedUp ? msg("Scan my passport") : msg("Save my 24 words");
  const scanNote = issuer === 'certifier' ? SCAN_NOTE : SCAN_NOTE_SELF;
  const progress = msg("Step {step} of 2", { step: backedUp ? 2 : 1 });

  // The backup intro and the development passport picker are themselves modals.
  // Wait for this sheet to leave, and never run a different step than the one tapped.
  const pending = useRef<{ step: typeof step; live: () => boolean } | null>(null);
  const session = usePrivateScreen(() => { pending.current = null; show(null); });
  const close = () => { pending.current = null; show(null); };
  const dismissed = useCallback(() => {
    const requested = pending.current;
    pending.current = null;
    if (requested?.step === step && requested.live()) onContinue?.();
  }, [step, onContinue]);
  useEffect(() => {
    // Android removes the modal on commit and has no native onDismiss event.
    if (!open && Platform.OS !== 'ios') dismissed();
  }, [open, dismissed]);

  return (
    <>
      <TabCard onLayout={onLayout}>
        <SampleIdentityCard arrival={arrival} onPress={onContinue && (() => {
          void haptic.select();
          show('example');
        })} />
      </TabCard>
      <View className="gap-3" pointerEvents={onContinue ? 'auto' : 'none'} aria-hidden={!onContinue}>
        <View className="flex-row items-center gap-2">
          {[true, backedUp].map((active, i) => <View key={i} className={active ? 'h-1 flex-1 rounded-full bg-bolt' : 'h-1 flex-1 rounded-full bg-border'} />)}
        </View>
        <Text className="text-caption font-semibold uppercase tracking-widest text-bolt">{progress}</Text>
        <Text className="font-heading text-title text-foreground">{backedUp ? msg("Add your passport") : msg("Protect your wallet")}</Text>
        <Text className="text-body text-muted-foreground">{backedUp ? scanNote :
          msg("Write down your 24 words so you can open this wallet on another phone. Next, add your passport.")}</Text>
        <Button size="lg" busy={loading} label={label} onPress={() => onContinue?.()} />
      </View>
      <Sheet open={open} centered onDismiss={dismissed}
        onClose={() => why ? show('example') : close()}
        icon={<View className="w-full items-center gap-2">
          <View style={{ width: height < 720 || fontScale > 1.25 ? 112 : 156 }}>
            <Illustration scene={why ? 'key' : 'cards'} compact />
          </View>
          {!why && !backedUp && <Pressable accessibilityRole="button" accessibilityLabel={msg("Why save these words?")}
            onPress={() => show('why')} className="absolute right-0 top-0 size-11 items-center justify-center rounded-full active:bg-secondary">
            <Info size={22} className="text-bolt" />
          </Pressable>}
          {!why && <Text className="text-caption font-semibold uppercase tracking-widest text-bolt">{progress}</Text>}
        </View>}
        title={why ? msg("Why save these words?") : backedUp ? msg("Ready to add your passport?") : msg("An example passport")}
        body={why ? backupInfo.body : backedUp
          ? msg("Scan your passport to replace Clara’s example with your own card. {scanNote}", { scanNote: String(scanNote) })
          : msg("Clara’s card shows where yours will go. First, save your 24 recovery words so you can open your wallet on a new phone.")}>
        {why ? <Button size="lg" variant="secondary" label={msg("Back")} onPress={() => show('example')} /> : <>
          <Button size="lg" label={label} onPress={() => {
            pending.current = { step, live: session() };
            show(null);
          }} />
          <TextButton tone="quiet" label={msg("Not now")} onPress={close} />
        </>}
      </Sheet>
    </>
  );
}
