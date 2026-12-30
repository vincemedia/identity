import { msg } from '../i18n/format';
import { useState } from 'react';
import { Pressable, Text } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Fingerprint } from '@/components/icons';
import { Sheet } from '@/components/Sheet';
import { Button, TextButton } from '@/components/ui';
import { haptic } from '@/platform/haptics';

const HOLD_MS = 900;

/** Press and hold: a bar fills while held; letting go early resets it. */
export function HoldToReveal({ onDone, busy }: { onDone: () => void; busy: boolean }) {
  const [confirm, setConfirm] = useState(false);
  const fill = useSharedValue(0);

  const style = useAnimatedStyle(() => ({ width: `${fill.value * 100}%` }));
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={msg("Hold to show your words")}
        accessibilityHint={msg("Double tap to confirm, then unlock your phone.")}
        // Short taps, keyboards and assistive activation can confirm without holding.
        onPress={() => setConfirm(true)}
        accessibilityActions={[{ name: 'activate', label: msg("Show words") }]}
        onAccessibilityAction={() => setConfirm(true)}
        disabled={busy}
        delayLongPress={HOLD_MS}
        onPressIn={() => {
          void haptic.tap();
          fill.value = withTiming(1, { duration: HOLD_MS });
        }}
        onPressOut={() => {
          cancelAnimation(fill);
          fill.value = withTiming(0, { duration: 180 });
        }}
        onLongPress={onDone}
        className="min-h-14 flex-row items-center justify-center gap-2 overflow-hidden rounded-full bg-bolt px-4 py-3"
      >
        <Animated.View style={[{ position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: 'white', opacity: 0.27 }, style]} />
        <Fingerprint className="text-white" size={18} />
        <Text textBreakStrategy="balanced" className="shrink text-center text-body font-semibold text-white">{busy ? msg("Checking it’s you…") : msg("Hold to show your words")}</Text>
      </Pressable>
      {confirm && <Sheet open centered title={msg("Ready to show your words?")} body={msg("Make sure no one can see your screen.")}
        onClose={() => setConfirm(false)}>
        <Button size="lg" label={msg("Unlock to show words")} onPress={() => { setConfirm(false); onDone(); }} />
        <TextButton tone="quiet" label={msg("Cancel")} onPress={() => setConfirm(false)} />
      </Sheet>}
    </>
  );
}
